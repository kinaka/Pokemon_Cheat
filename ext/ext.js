/*
 * 扩展层 · 离线改造插件
 * ---------------------------------------------------------------
 * 在原始补丁机之上增加四件事：
 *   1. 载荷替换   —— 用自己编译的 ARM 代码整体替换内置修改器
 *   2. 载荷字节补丁 —— 原地改内置修改器里的常量/文字，不改变长度
 *   3. 生成后补丁 —— 对最终 ROM 追加字节修改
 *   4. 导出工具   —— 把载荷 .bin 与符号表 .json 拿出来做逆向
 *
 * 所有配置集中在 ext/config.json，不改动原站任何逻辑。
 */
(function () {
    'use strict';

    const api = window.CheaterV2;
    const DATA = window.CHEATER_V2_DATA;
    if (!api || !DATA) return;

    // 卡片文案全部走 js/i18n.js，语言切换时由 cheater:languagechange 重绘
    const t = (key, values) => api.i18n.t(key, values);

    const VERSION = '1.2';
    const state = {
        config: { overrides: {}, payloadPatches: [], postPatches: [], watermark: {} },
        loaded: false,
        // config.json 是异步读的：读完之前不能报「读不到」，否则首屏会闪一条假错误
        loadTried: false,
        last: null,
        hits: [],
        itemName: '',
        itemDesc: ''
    };

    /* ---------- 字节工具 ---------- */

    function b64ToBytes(b64) {
        const raw = atob(b64);
        const out = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
        return out;
    }

    function bytesToB64(bytes) {
        let text = '';
        const step = 0x8000;
        for (let i = 0; i < bytes.length; i += step) {
            text += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
        }
        return btoa(text);
    }

    function hexToBytes(hex) {
        const clean = String(hex).replace(/[^0-9a-fA-F]/g, '');
        if (!clean.length || clean.length % 2 !== 0) {
            throw new Error(t('ext.err.hexOdd', { hex }));
        }
        const out = new Uint8Array(clean.length / 2);
        for (let i = 0; i < out.length; i++) {
            out[i] = parseInt(clean.substr(i * 2, 2), 16);
        }
        return out;
    }

    function parseOffset(value) {
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        const text = String(value).trim().replace(/^0x/i, '');
        const parsed = parseInt(text, 16);
        if (!Number.isFinite(parsed)) throw new Error(t('ext.err.offsetParse', { value }));
        return parsed;
    }

    function matchScope(entry, project, locale) {
        if (!entry.project || entry.project === '*' || entry.project === project) {
            if (!entry.locale || entry.locale === '*' || entry.locale === locale) return true;
        }
        return false;
    }

    /* ---------- 文字编码（宝可梦 Gen3 字库） ---------- */

    const ITEM_ENTRY_SIZE = 0x2c;
    const ITEM_NAME_SLOT = 14;
    const ITEM_DESC_PTR = 0x14;
    let reverseTable = null;

    function getReverseTable() {
        // 字库是载入 ROM 后才填进去的，空表绝对不能缓存 —— 一旦缓存，
        // 后面 encodePokeText 会一直认为所有字都缺失。
        if (reverseTable && reverseTable.size) return reverseTable;
        const table = DATA.textCharacters || {};
        const map = new Map();
        for (const key of Object.keys(table)) {
            const code = Number(key);
            if (!Number.isFinite(code) || code <= 0 || code > 0xffff) continue;
            if (code === 0xff) continue;
            const ch = table[key];
            if (!ch || map.has(ch)) continue;
            map.set(ch, code);
        }
        reverseTable = map.size ? map : null;
        return map;
    }

    function encodePokeText(text) {
        const map = getReverseTable();
        const out = [];
        const missing = [];
        for (const ch of String(text)) {
            const code = map.get(ch);
            if (code === undefined) {
                missing.push(ch);
                continue;
            }
            if (code > 0xff) out.push((code >> 8) & 0xff, code & 0xff);
            else out.push(code);
        }
        return { bytes: new Uint8Array(out), missing };
    }

    function describeName(text) {
        const { bytes, missing } = encodePokeText(text);
        const used = bytes.length + 1;
        return {
            bytes: bytes.length,
            used,
            slot: ITEM_NAME_SLOT,
            fits: used <= ITEM_NAME_SLOT,
            missing
        };
    }

    /* 名称槽 14 字节，末位留给 FF，正文只剩 13 字节。
     * 汉字 2 字节、ASCII 1 字节，所以「6 个汉字」和「13 个字母」是同一个上限的
     * 两个极端，混排只能按字节算 —— 按字符数算必然有一个方向是错的。 */
    const NAME_BODY_LIMIT = ITEM_NAME_SLOT - 1;

    function charCost(ch, map) {
        // 字库没载入时按码位估：ASCII 1 字节，其余按双字节，宁可少收几个字
        if (!map) return ch.codePointAt(0) > 0xff ? 2 : 1;
        const code = map.get(ch);
        // 字库里确实没有这个字，也按双字节算，让长度先卡住
        if (code === undefined) return 2;
        return code > 0xff ? 2 : 1;
    }

    function costMap() {
        return charsetReady() ? getReverseTable() : null;
    }

    function textCost(text) {
        const map = costMap();
        let total = 0;
        for (const ch of String(text)) total += charCost(ch, map);
        return total;
    }

    // 截到不超过上限的最长前缀，不切断代理对
    function clampName(text) {
        const map = costMap();
        let used = 0;
        let out = '';
        for (const ch of String(text)) {
            const cost = charCost(ch, map);
            if (used + cost > NAME_BODY_LIMIT) break;
            used += cost;
            out += ch;
        }
        return out;
    }


    /* 命中记录存成 { key, values, prefix } 而不是拼好的字符串：
     * 已经产生的记录也要能在切换语言后重新翻译。 */
    function note(key, values, prefix) {
        state.hits.push({ key, values: values || null, prefix: prefix || null });
    }

    function hitText(hit) {
        if (typeof hit === 'string') return hit;
        return (hit.prefix ? t(hit.prefix) : '') + t(hit.key, hit.values);
    }

    /* 写进「处理信息」面板的日志是纯字符串，由原站渲染，只能生成时按当前语言取词 */
    function extLog(logs, key, values) {
        logs.push(t('ext.log.prefix') + t(key, values));
    }

    /* ---------- 作者水印 ----------
     *
     * 页眉两串文字不是明文：载荷里有一段复制函数，会逐字节 XOR 0xAB 后再交给
     * 文本打印机，并对源串算 CRC-16。校验不过就跳回载荷入口（0x08F20038），
     * 所以改字节必须同时把 beq 改成无条件跳转。
     *
     *   署名串：\c 01 0F [F9 15] 悠 然 FF      （F9 15 是左侧那个小圆点图标）
     *   版本串：\c 01 0F  b e t a _ 0 . 5 2 FF
     */

    const WM_KEY = 0xab;
    const WM_AUTHOR = [0xa4, 0xdf, 0xa0, 0x90];     // 悠然 ^ 0xAB
    const WM_VERSION = [0x7d, 0x72, 0x43, 0x7e];    // beta ^ 0xAB
    const WM_CRC_GUARD = [0x98, 0x42, 0x03, 0xd0];  // cmp r0,r3 / beq +3
    const WM_END = 0xff ^ WM_KEY;                   // 0x54
    const WM_SPACE = 0x00 ^ WM_KEY;                 // 0xAB
    const WM_NAME_MAX = 4;                          // 2 个汉字

    function findBytes(bytes, sig, from) {
        const start = from || 0;
        outer:
        for (let i = start; i + sig.length <= bytes.length; i++) {
            for (let j = 0; j < sig.length; j++) {
                if (bytes[i + j] !== sig[j]) continue outer;
            }
            return i;
        }
        return -1;
    }

    // 串首固定是 \c(0xFC) + 0x01，往前探 6 字节即可命中，兼容各项目不同的颜色码长度
    function watermarkStart(bytes, sigAt) {
        for (let k = 6; k >= 1; k--) {
            const at = sigAt - k;
            if (at < 0) continue;
            if (bytes[at] === (0xfc ^ WM_KEY) && bytes[at + 1] === (0x01 ^ WM_KEY)) return at;
        }
        return -1;
    }

    function releaseCrcGuard(bytes) {
        let count = 0;
        let at = 0;
        while ((at = findBytes(bytes, WM_CRC_GUARD, at)) >= 0) {
            bytes[at + 3] = 0xe0;   // beq -> b，跳过"校验失败跳回入口"
            count++;
            at += 4;
        }
        return count;
    }

    function applyWatermark(bytes) {
        const cfg = state.config.watermark || {};
        const authorText = String(cfg.authorText || '').trim();
        const removeAuthor = cfg.removeAuthor === true;
        const removeVersion = cfg.removeVersion === true;
        if (!authorText && !removeAuthor && !removeVersion) return false;

        let changed = false;

        if (authorText || removeAuthor) {
            const sig = findBytes(bytes, WM_AUTHOR);
            if (sig < 0) {
                note('ext.wm.noAuthor');
            } else if (authorText) {
                const { bytes: encoded, missing } = encodePokeText(authorText);
                if (missing.length) {
                    note('ext.wm.authorMissing', { chars: missing.join('') });
                } else if (encoded.length > WM_NAME_MAX) {
                    note('ext.wm.authorTooLong', { bytes: encoded.length });
                } else {
                    const start = watermarkStart(bytes, sig);
                    if (start < 0) {
                        note('ext.wm.authorNoStart');
                    } else {
                        bytes.set(encoded, sig);
                        bytes[sig + encoded.length] = WM_END;
                        for (let i = sig + encoded.length + 1; i < sig + WM_NAME_MAX; i++) {
                            bytes[i] = WM_SPACE;
                        }
                        changed = true;
                        note('ext.wm.authorSet', { name: authorText });
                    }
                }
            } else {
                const start = watermarkStart(bytes, sig);
                if (start < 0) {
                    note('ext.wm.authorNoStart');
                } else {
                    bytes[start] = WM_END;
                    changed = true;
                    note('ext.wm.authorRemoved');
                }
            }
        }

        if (removeVersion) {
            const sig = findBytes(bytes, WM_VERSION);
            if (sig < 0) {
                note('ext.wm.noVersion');
            } else {
                const start = watermarkStart(bytes, sig);
                if (start < 0) {
                    note('ext.wm.versionNoStart');
                } else {
                    bytes[start] = WM_END;
                    changed = true;
                    note('ext.wm.versionRemoved');
                }
            }
        }

        if (changed) {
            const guards = releaseCrcGuard(bytes);
            if (guards) note('ext.wm.guards', { count: guards });
        }
        return changed;
    }

    /* ---------- 配置载入 ---------- */

    async function loadConfig() {
        try {
            const response = await fetch('ext/config.json', { cache: 'no-store' });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const parsed = await response.json();
            state.config = Object.assign(
                { overrides: {}, payloadPatches: [], postPatches: [], watermark: {} }, parsed
            );
            state.loaded = true;
        } catch (error) {
            state.loaded = false;
            state.config = { overrides: {}, payloadPatches: [], postPatches: [], watermark: {} };
            state.configError = error.message;
        }
        state.loadTried = true;
        syncWatermarkUi();
        render();
    }

    function syncWatermarkUi() {
        if (!panel) return;
        const cfg = state.config.watermark || {};
        const author = panel.querySelector('#ext-wm-author');
        const version = panel.querySelector('#ext-wm-version');
        const name = panel.querySelector('#ext-wm-name');
        // 配置里写了自定义名字，就等价于「自定义署名」是开着的
        if (author) author.checked = cfg.removeAuthor === true || !!String(cfg.authorText || '').trim();
        if (version) version.checked = cfg.removeVersion === true;
        if (name) name.value = cfg.authorText || '';
    }

    /* ---------- 载荷处理 ---------- */

    async function applyPayload(project, locale) {
        const group = DATA.projects && DATA.projects[project];
        const data = group && group[locale];
        if (!data || !data.binary) return;

        if (!data.__pristine) data.__pristine = data.binary;

        let bytes = b64ToBytes(data.__pristine);
        const before = bytes.length;
        let touched = false;

        const overridePath = state.config.overrides && state.config.overrides[project + '/' + locale];
        if (overridePath) {
            try {
                const response = await fetch(overridePath, { cache: 'no-store' });
                if (!response.ok) throw new Error('HTTP ' + response.status);
                const buffer = await response.arrayBuffer();
                if (!buffer.byteLength) throw new Error(t('ext.err.emptyFile'));
                bytes = new Uint8Array(buffer);
                touched = true;
                note('ext.payload.overrideOk', { path: overridePath, bytes: bytes.length });
            } catch (error) {
                note('ext.payload.overrideFail', { path: overridePath, error: error.message });
            }
        }

        for (const patch of state.config.payloadPatches || []) {
            if (!matchScope(patch, project, locale)) continue;
            try {
                const at = parseOffset(patch.offset);
                const chunk = hexToBytes(patch.bytes);
                if (at < 0 || at + chunk.length > bytes.length) {
                    throw new Error(t('ext.err.outOfRange', { offset: at.toString(16) }));
                }
                bytes.set(chunk, at);
                touched = true;
                note(
                    patch.note ? 'ext.payload.patchOkNote' : 'ext.payload.patchOk',
                    patch.note
                        ? { offset: at.toString(16), bytes: chunk.length, note: patch.note }
                        : { offset: at.toString(16), bytes: chunk.length }
                );
            } catch (error) {
                note('ext.payload.patchSkip', { error: error.message });
            }
        }

        if (applyWatermark(bytes)) touched = true;

        if (touched) {
            data.binary = bytesToB64(bytes);
            note(
                before !== bytes.length ? 'ext.payload.lengthChanged' : 'ext.payload.length',
                { from: before, to: bytes.length }
            );
        }
    }

    const originalLoadProjectData = api.loadProjectData.bind(api);
    api.loadProjectData = async function (project, locale) {
        await originalLoadProjectData(project, locale);
        state.last = { project, locale };
        state.hits = [];
        await applyPayload(project, locale);
        render();
    };

    /* ---------- 道具改名 ---------- */

    function applyItemName(result, patcher, options) {
        const name = (state.itemName || '').trim();
        if (!name || !result || !result.bytes) return result;
        const logs = result.logs = result.logs || [];

        if (!options || options.mode !== 'item') {
            extLog(logs, 'ext.log.nameModeOff');
            return result;
        }
        const mapping = patcher && patcher.mapping;
        if (!mapping) return result;

        let tre3 = false;
        try {
            tre3 = mapping.getEntry('TRE_3X_LAYOUT') === 1;
        } catch (error) {
            tre3 = false;
        }
        if (tre3) {
            extLog(logs, 'ext.log.nameTre3');
            return result;
        }

        const { bytes, missing } = encodePokeText(name);
        if (missing.length) {
            extLog(logs, 'ext.log.nameMissing', { chars: missing.join('') });
        }
        if (bytes.length + 1 > ITEM_NAME_SLOT) {
            extLog(logs, 'ext.log.nameTooLong', { need: bytes.length + 1, slot: ITEM_NAME_SLOT });
            return result;
        }

        try {
            const table = mapping.get('gItems');
            const id = Number(options.replaceItemId);
            if (!Number.isInteger(id) || id <= 0) throw new Error(t('ext.err.badItemId'));
            const at = table + ITEM_ENTRY_SIZE * id;
            const slot = new Uint8Array(ITEM_NAME_SLOT).fill(0xff);
            slot.set(bytes);
            result.buffer.writeBytes(at, slot);
            extLog(logs, 'ext.log.nameDone', { id, name, used: bytes.length + 1, slot: ITEM_NAME_SLOT });
            note('ext.hit.itemName', { name });
            render();
        } catch (error) {
            extLog(logs, 'ext.log.nameFail', { error: error.message });
        }
        return result;
    }

    /* ---------- 道具介绍 ---------- */

    function applyItemDesc(result, patcher, options) {
        const text = (state.itemDesc || '').trim();
        if (!text || !result || !result.bytes) return result;
        const logs = result.logs = result.logs || [];

        if (!options || options.mode !== 'item') {
            extLog(logs, 'ext.log.descModeOff');
            return result;
        }
        const mapping = patcher && patcher.mapping;
        if (!mapping) return result;

        let tre3 = false;
        try {
            tre3 = mapping.getEntry('TRE_3X_LAYOUT') === 1;
        } catch (error) {
            tre3 = false;
        }
        if (tre3) {
            extLog(logs, 'ext.log.descTre3');
            return result;
        }

        const { bytes: encoded, missing } = encodePokeText(text);
        if (missing.length) {
            extLog(logs, 'ext.log.nameMissing', { chars: missing.join('') });
        }
        if (!encoded.length) {
            extLog(logs, 'ext.log.descEmpty');
            return result;
        }

        try {
            const table = mapping.get('gItems');
            const id = Number(options.replaceItemId);
            if (!Number.isInteger(id) || id <= 0) throw new Error(t('ext.err.badItemId'));
            const at = table + ITEM_ENTRY_SIZE * id;
            const rom = result.buffer;

            const pointer = rom.readPointer(at + ITEM_DESC_PTR);
            if (!pointer || pointer <= 0) throw new Error(t('ext.err.noDescPointer'));
            const descAt = pointer >>> 0;

            let capacity = 0;
            while (capacity < 0x400 && rom.readU8(descAt + capacity) !== 0xff) capacity++;

            if (encoded.length <= capacity) {
                const slot = new Uint8Array(capacity + 1).fill(0xff);
                slot.set(encoded);
                rom.writeBytes(descAt, slot);
                extLog(logs, 'ext.log.descInPlace', { id, used: encoded.length + 1, capacity: capacity + 1 });
                note('ext.hit.descInPlace', { text });
            } else {
                const need = encoded.length + 1;
                // 只在载荷之后找空区：载荷本身就被放在一段连续 FF 里，
                // 紧跟着它是最安全的；从 0 开始找容易命中别处的 FF 填充。
                let payloadLen = 0;
                try {
                    payloadLen = api.base64ToBytes(patcher.projectData.binary).length;
                } catch (error) {
                    payloadLen = 0;
                }
                const start = (Number(result.spaceOffset) || 0) + payloadLen + 0x80;
                const space = start > 0x80 ? rom.findFree(need, start) : -1;
                if (!space || space < start) {
                    throw new Error(t('ext.err.descNoSpace', {
                        capacity: capacity + 1,
                        need,
                        chars: Math.floor(capacity / 2)
                    }));
                }
                const slot = new Uint8Array(need).fill(0xff);
                slot.set(encoded);
                rom.writeBytes(space, slot);
                rom.writePointer(at + ITEM_DESC_PTR, space);
                extLog(logs, 'ext.log.descMoved', { id, offset: space.toString(16), bytes: need });
                note('ext.hit.descMoved', { text, bytes: need });
            }
            render();
        } catch (error) {
            extLog(logs, 'ext.log.descFail', { error: error.message });
        }
        return result;
    }

    /* ---------- 生成后补丁 ---------- */

    function applyPostPatches(result, version) {
        if (!result || !result.bytes) return result;
        const project = version && (version.assetProject || version.project);
        const locale = state.last ? state.last.locale : 'zh';
        const bytes = result.bytes;
        const applied = [];

        for (const patch of state.config.postPatches || []) {
            if (!matchScope(patch, project, locale)) continue;
            try {
                if (patch.search) {
                    const needle = hexToBytes(patch.search);
                    const replacement = hexToBytes(patch.replace || patch.bytes || '');
                    let from = 0;
                    let count = 0;
                    while (from <= bytes.length - needle.length) {
                        let found = -1;
                        for (let i = from; i <= bytes.length - needle.length; i++) {
                            let hit = true;
                            for (let j = 0; j < needle.length; j++) {
                                if (bytes[i + j] !== needle[j]) { hit = false; break; }
                            }
                            if (hit) { found = i; break; }
                        }
                        if (found < 0) break;
                        bytes.set(replacement.subarray(0, Math.min(replacement.length, bytes.length - found)), found);
                        count++;
                        from = found + Math.max(needle.length, 1);
                    }
                    applied.push({
                        key: patch.note ? 'ext.post.searchNote' : 'ext.post.search',
                        values: patch.note ? { count, note: patch.note } : { count }
                    });
                } else {
                    const at = parseOffset(patch.offset);
                    const chunk = hexToBytes(patch.bytes);
                    if (at + chunk.length > bytes.length) throw new Error(t('ext.err.outOfRangeShort'));
                    bytes.set(chunk, at);
                    applied.push({
                        key: patch.note ? 'ext.post.writeNote' : 'ext.post.write',
                        values: patch.note
                            ? { offset: at.toString(16), bytes: chunk.length, note: patch.note }
                            : { offset: at.toString(16), bytes: chunk.length }
                    });
                }
            } catch (error) {
                applied.push({ key: 'ext.post.skip', values: { error: error.message } });
            }
        }

        if (applied.length) {
            result.logs = (result.logs || []).concat(
                applied.map(hit => t('ext.log.prefix') + t(hit.key, hit.values))
            );
            state.hits = state.hits.concat(
                applied.map(hit => ({ key: hit.key, values: hit.values, prefix: 'ext.log.hitPrefix' }))
            );
            render();
        }
        return result;
    }

    const Patcher = api.CheaterPatcher;
    if (Patcher && Patcher.prototype) {
        const originalAsync = Patcher.prototype.buildAsync;
        Patcher.prototype.buildAsync = async function (options, onProgress) {
            const result = await originalAsync.call(this, options, onProgress);
            applyItemName(result, this, options);
            applyItemDesc(result, this, options);
            return applyPostPatches(result, this.version);
        };
        const originalSync = Patcher.prototype.build;
        Patcher.prototype.build = function (options) {
            const result = originalSync.call(this, options);
            applyItemName(result, this, options);
            applyItemDesc(result, this, options);
            return applyPostPatches(result, this.version);
        };
    }

    /* ---------- 导出 ---------- */

    function currentEntry() {
        if (!state.last) return null;
        const group = DATA.projects && DATA.projects[state.last.project];
        const data = group && group[state.last.locale];
        return data ? { data, ...state.last } : null;
    }

    function exportPayload() {
        const entry = currentEntry();
        if (!entry) return alert(t('ext.alertLoadPayload'));
        const bytes = b64ToBytes(entry.data.__pristine || entry.data.binary);
        api.downloadBytes(bytes, `${entry.project}-${entry.locale}-cheater.bin`);
    }

    function exportInfo() {
        const entry = currentEntry();
        if (!entry) return alert(t('ext.alertLoadSymbols'));
        const rows = Object.entries(entry.data.info || {}).map(([name, value]) => ({
            name,
            reference: '0x' + ((value.reference >>> 0) || 0).toString(16).padStart(8, '0'),
            slots: (value.offsets || []).length,
            offsets: (value.offsets || []).map(o => '0x' + o.toString(16))
        }));
        const payload = {
            project: entry.project,
            locale: entry.locale,
            payloadBytes: b64ToBytes(entry.data.__pristine || entry.data.binary).length,
            symbolCount: rows.length,
            pointerSlots: rows.reduce((sum, row) => sum + row.slots, 0),
            symbols: rows
        };
        const text = JSON.stringify(payload, null, 2);
        api.downloadBytes(new TextEncoder().encode(text), `${entry.project}-${entry.locale}-symbols.json`);
    }

    function exportConfig() {
        const entry = currentEntry();
        const project = entry ? entry.project : 'EMERALD';
        const locale = entry ? entry.locale : 'zh';
        const template = {
            _note: t('ext.template.doc'),
            overrides: { [`${project}/${locale}`]: '' },
            payloadPatches: [
                { project, locale, offset: '0x0000', bytes: '0000', note: t('ext.template.patchNote') }
            ],
            postPatches: [
                { project: '*', search: '1e ff 2f e1', replace: '1e ff 2f e1', note: t('ext.template.postNote') }
            ]
        };
        api.downloadBytes(
            new TextEncoder().encode(JSON.stringify(template, null, 2)),
            'config-template.json'
        );
    }

    /* ---------- 界面 ---------- */

    let panel;
    let warnBar = null;

    function render() {
        if (!panel) return;
        const status = panel.querySelector('[data-ext="status"]');
        const hits = panel.querySelector('[data-ext="hits"]');

        // 只在确实有内容时出现：配置读取失败，或启用了补丁 / 水印
        const bits = [];
        let prefix = t('ext.statusPrefix');
        if (!state.loaded && state.loadTried) {
            bits.push(state.configError
                ? t('ext.statusConfigMissingReason', { error: state.configError })
                : t('ext.statusConfigMissing'));
            prefix = '';
        }
        const patchCount = (state.config.payloadPatches || []).length;
        const postCount = (state.config.postPatches || []).length;
        const overrideCount = Object.keys(state.config.overrides || {}).filter(k => state.config.overrides[k]).length;
        if (overrideCount) bits.push(t('ext.statusOverrides', { count: overrideCount }));
        if (patchCount) bits.push(t('ext.statusPayloadPatches', { count: patchCount }));
        if (postCount) bits.push(t('ext.statusPostPatches', { count: postCount }));

        const wm = state.config.watermark || {};
        if (wm.authorText) bits.push(t('ext.statusAuthor', { name: wm.authorText }));
        else if (wm.removeAuthor) bits.push(t('ext.statusRemoveAuthor'));
        if (wm.removeVersion) bits.push(t('ext.statusRemoveVersion'));

        status.textContent = prefix + bits.join(' · ');
        status.hidden = bits.length === 0;

        hits.textContent = state.hits.length ? state.hits.map(hitText).join('\n') : t('ext.hitsEmpty');

        updateExtState();
    }

    function romReady() {
        const editor = document.getElementById('editor');
        return !!editor && !editor.classList.contains('is-disabled');
    }

    function modeIsItem() {
        const select = document.getElementById('mode');
        return !!select && select.value === 'item';
    }

    // 自定义设置只有在「已载入 ROM」且「启动方式 = 替换道具」时才可用，
    // 其余情况与未载入 ROM 时的补丁设置保持同一种禁用外观。
    function updateExtState() {
        if (!panel) return;
        const ready = romReady();
        const enabled = ready && modeIsItem();
        panel.classList.toggle('is-disabled', !enabled);
        panel.setAttribute('aria-disabled', enabled ? 'false' : 'true');

        const hint = panel.querySelector('[data-ext="hint"]');
        if (!hint) return;
        if (enabled) {
            hint.hidden = true;
            hint.textContent = '';
            return;
        }
        hint.hidden = !ready;
        hint.textContent = ready ? t('ext.hintMenuMode') : '';
    }

    function buildPanel() {
        const shell = document.querySelector('.page-shell');
        if (!shell) return;
        const card = document.createElement('section');
        card.className = 'card ext-card is-disabled';
        card.setAttribute('aria-disabled', 'true');
        card.innerHTML = [
            '<div class="section-heading">',
            '  <h2 data-i18n="ext.title">自定义设置</h2>',
            '</div>',
            '<p class="ext-hint" data-ext="hint" hidden></p>',
            '<p class="ext-status" data-ext="status" hidden></p>',
            '<div class="ext-form">',
            '  <div class="ext-panel ext-fields">',
            '    <div class="ext-row">',
            '      <label for="ext-item-name" data-i18n="ext.itemName">自定义道具名称</label>',
            '      <input id="ext-item-name" type="text" maxlength="13" placeholder="留空则沿用原名称，最多 6 个汉字或 13 个字母" data-i18n-placeholder="ext.itemNamePlaceholder" spellcheck="false">',
            '      <small data-ext="nameHint" hidden></small>',
            '    </div>',
            '    <div class="ext-row">',
            '      <label for="ext-item-desc" data-i18n="ext.itemDesc">自定义道具介绍</label>',
            '      <input id="ext-item-desc" type="text" maxlength="120" placeholder="留空沿用原介绍 · 超长写入空区并改指针" data-i18n-placeholder="ext.itemDescPlaceholder" spellcheck="false">',
            '      <small data-ext="descHint" hidden></small>',
            '    </div>',
            '  </div>',
            '  <div class="ext-bottom">',
            '    <div class="ext-panel ext-wm">',
            '      <label class="ext-check"><input type="checkbox" id="ext-wm-author"><span data-i18n="ext.wmAuthor">自定义署名</span></label>',
            '      <input id="ext-wm-name" type="text" maxlength="2" placeholder="最多 2 个汉字，留空则无署名" data-i18n-placeholder="ext.wmNamePlaceholder" spellcheck="false">',
            '      <label class="ext-check"><input type="checkbox" id="ext-wm-version"><span data-i18n="ext.wmVersion">移除右上角版本号</span></label>',
            '    </div>',
            '    <div class="ext-panel ext-tools">',
            '      <button type="button" class="ext-btn" data-ext="payload" data-i18n="ext.exportPayload">导出载荷 .bin</button>',
            '      <button type="button" class="ext-btn" data-ext="info" data-i18n="ext.exportInfo">导出符号表 .json</button>',
            '      <button type="button" class="ext-btn" data-ext="template" data-i18n="ext.exportTemplate">导出配置模板</button>',
            '      <button type="button" class="ext-btn ext-btn-ghost" data-ext="reload" data-i18n="ext.reloadConfig">重载 config.json</button>',
            '    </div>',
            '  </div>',
            '</div>',
            '<details class="ext-details">',
            '  <summary data-i18n="ext.details">本次应用的扩展修改</summary>',
            '  <pre class="ext-hits" data-ext="hits">本次尚未应用任何扩展修改。</pre>',
            '</details>'
        ].join('\n');

        // 骨架里写的是中文原文，英文环境要立刻盖掉
        api.i18n.apply(card);

        // 第二行左列：与「处理信息」并排
        const grid = document.getElementById('custom-grid');
        const logCard = grid && grid.querySelector('.log-card');
        if (grid && logCard) grid.insertBefore(card, logCard);
        else if (grid) grid.appendChild(card);
        else shell.appendChild(card);

        card.querySelector('[data-ext="payload"]').addEventListener('click', exportPayload);
        card.querySelector('[data-ext="info"]').addEventListener('click', exportInfo);
        card.querySelector('[data-ext="template"]').addEventListener('click', exportConfig);
        card.querySelector('[data-ext="reload"]').addEventListener('click', async () => {
            await loadConfig();
            // 光重读配置不够，已载入的 ROM 需要重新套一遍载荷补丁与水印
            await refreshPayload();
        });

        const input = card.querySelector('#ext-item-name');

        // 逐字输入时当场拦掉，不留「先写进去再标红」的中间态。
        // 输入法组字期间（isComposing）不能拦，否则候选词无法上屏，交给下面的 input 兜底。
        input.addEventListener('beforeinput', (e) => {
            if (e.isComposing || !e.data || !e.inputType) return;
            if (e.inputType.indexOf('insert') !== 0) return;
            if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') return;
            const start = input.selectionStart == null ? input.value.length : input.selectionStart;
            const end = input.selectionEnd == null ? start : input.selectionEnd;
            const next = input.value.slice(0, start) + e.data + input.value.slice(end);
            if (textCost(next) > NAME_BODY_LIMIT) e.preventDefault();
        });

        input.addEventListener('input', () => {
            // 粘贴、拖放、输入法上屏都绕过 beforeinput，这里统一截断
            const clamped = clampName(input.value);
            if (clamped !== input.value) {
                const caret = input.selectionStart == null ? clamped.length : input.selectionStart;
                input.value = clamped;
                const pos = Math.min(caret, clamped.length);
                input.setSelectionRange(pos, pos);
            }
            state.itemName = input.value;
            updateNameHint();
        });

        const descInput = card.querySelector('#ext-item-desc');
        descInput.addEventListener('input', () => {
            state.itemDesc = descInput.value;
            updateDescHint();
        });

        const wmAuthor = card.querySelector('#ext-wm-author');
        const wmVersion = card.querySelector('#ext-wm-version');
        const wmName = card.querySelector('#ext-wm-name');
        const syncWatermark = () => {
            state.config.watermark = {
                removeAuthor: wmAuthor.checked,
                removeVersion: wmVersion.checked,
                // 不勾「自定义署名」就当作没填，否则取消勾选后旧名字还会继续生效
                authorText: wmAuthor.checked ? wmName.value.trim() : ''
            };
        };
        wmAuthor.addEventListener('change', () => { syncWatermark(); refreshPayload(); });
        wmVersion.addEventListener('change', () => { syncWatermark(); refreshPayload(); });

        // 不要挂 change：从名称框点到复选框时会先触发 blur→change，
        // 刷新一次就会让状态行冒出来、整块内容下移，鼠标松开时已经点偏了。
        let wmTimer = 0;
        wmName.addEventListener('input', () => {
            // 直接在框里打字，视为要启用自定义署名
            if (wmName.value.trim() && !wmAuthor.checked) wmAuthor.checked = true;
            syncWatermark();
            clearTimeout(wmTimer);
            wmTimer = setTimeout(refreshPayload, 350);
        });

        const modeSelect = document.getElementById('mode');
        if (modeSelect) modeSelect.addEventListener('change', updateExtState);

        // ROM 载入 / 清空时 #editor 的 class 会变，跟着刷新启用状态
        const editor = document.getElementById('editor');
        if (editor && window.MutationObserver) {
            new MutationObserver(updateExtState)
                .observe(editor, { attributes: true, attributeFilter: ['class'] });
        }

        panel = card;
        updateNameHint();
        updateDescHint();
        updateExtState();
        render();
    }

    async function refreshPayload() {
        if (!state.last) { render(); return; }
        state.hits = [];
        await applyPayload(state.last.project, state.last.locale);
        render();
    }

    function charsetReady() {
        const table = DATA.textCharacters;
        return !!table && Object.keys(table).length > 0;
    }

    function updateNameHint() {
        if (!panel) return;
        const hint = panel.querySelector('[data-ext="nameHint"]');
        const input = panel.querySelector('#ext-item-name');
        if (!hint) return;
        const text = state.itemName || '';
        // 平时不占位：长度在输入时已经卡死，规则写在占位文案里。
        // 只有字库缺字这种「写了也白写」的情况才提示。
        if (text && charsetReady()) {
            const info = describeName(text);
            if (info.missing.length) {
                hint.hidden = false;
                hint.textContent = t('ext.missingChars', { chars: info.missing.join('') });
                hint.className = 'is-bad';
                if (input) input.classList.add('is-bad');
                return;
            }
        }
        hint.hidden = true;
        hint.textContent = '';
        hint.className = '';
        if (input) input.classList.remove('is-bad');
    }

    function updateDescHint() {
        if (!panel) return;
        const hint = panel.querySelector('[data-ext="descHint"]');
        const input = panel.querySelector('#ext-item-desc');
        if (!hint) return;
        const text = (state.itemDesc || '').trim();
        // 同上：说明文字已经进了占位符，这里只负责报缺字
        if (text && charsetReady()) {
            const { missing } = encodePokeText(text);
            if (missing.length) {
                hint.hidden = false;
                hint.textContent = t('ext.missingCharsSkipped', { chars: missing.join('') });
                hint.className = 'is-bad';
                if (input) input.classList.add('is-bad');
                return;
            }
        }
        hint.hidden = true;
        hint.textContent = '';
        hint.className = '';
        if (input) input.classList.remove('is-bad');
    }

    function warnFileProtocol() {
        if (location.protocol !== 'file:') return;
        warnBar = document.createElement('div');
        warnBar.className = 'ext-warn';
        warnBar.textContent = t('ext.warnFileProtocol');
        document.body.insertBefore(warnBar, document.body.firstChild);
    }

    /* 语言切换时 i18n 的 apply(document) 已经刷过带 data-i18n 的元素，
     * 这里补上运行期生成、没有属性可依赖的那几处。 */
    function onLanguageChange() {
        if (warnBar) warnBar.textContent = t('ext.warnFileProtocol');
        updateNameHint();
        updateDescHint();
        updateExtState();
        render();
    }

    document.addEventListener('cheater:languagechange', onLanguageChange);

    window.CheaterExt = {
        version: VERSION,
        state,
        reload: loadConfig,
        exportPayload,
        exportInfo,
        applyPayload,
        applyPostPatches,
        applyItemName,
        applyItemDesc,
        applyWatermark,
        encodePokeText,
        describeName,
        b64ToBytes,
        bytesToB64,
        hexToBytes
    };

    warnFileProtocol();
    buildPanel();
    loadConfig();
})();
