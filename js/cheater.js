(function (global) {
    'use strict';

    const api = global.CheaterV2;
    const generated = global.CHEATER_V2_DATA;
    const t = (key, values) => api.i18n.t(key, values);
    if (!api || !generated) throw new Error(t('error.assetsMissing'));

    const CUSTOM_INFO_NAMES = new Set([
        'Size', 'RomSpace', 'gNameLengthConfig', 'gQuantityLimit',
        'gDataSizeConfig', 'exit_text', 'main_func', 'Chuan',
        'CfruGetAbilityName',
        'ItemUseOutOfBattle_Cheater'
    ]);

    const PROJECT_ITEM_COUNTS = Object.freeze({ EMERALD: 0x178, FIRE_RED: 0x176, RUBY: 0x15c });
    const ITEM_ENTRY_SIZE = 0x2c;
    const ITEM_NAME_SIZE = 14;
    const TRE3_ITEM_NAME_SIZE = 20;

    function isTre3Layout(mapping) {
        return optionalMappingInteger(mapping, 'TRE_3X_LAYOUT', 0, 0, 1) === 1;
    }
    const SCRIPT_ITEM_DATA = new Uint8Array([
        0x10, 0xb5, 0x04, 0x1c, 0x78, 0x46, 0x0f, 0x30, 0x0a, 0x49, 0x08, 0x60, 0x20, 0x1c, 0x0a, 0x49,
        0x00, 0xf0, 0x0c, 0xf8, 0x10, 0xbd, 0x10, 0xb5, 0x04, 0x1c, 0x09, 0x48, 0x04, 0x49, 0x00, 0xf0, 0x05, 0xf8,
        0x20, 0x1c, 0x05, 0x49, 0x00, 0xf0, 0x01, 0xf8, 0x10, 0xbd, 0x08, 0x47, 0xc0, 0x46, 0xf9, 0x8e, 0x09, 0x08,
        0xf4, 0xa0, 0x03, 0x02, 0xdd, 0xd0, 0x0f, 0x08, 0x9d, 0x90, 0x0a, 0x08, 0x00, 0x00, 0xe0, 0x08
    ]);

    class MappingResolver {
        constructor(rom, version, mappings) {
            this.rom = rom;
            this.version = version;
            this.mappings = api.createRomMappings(rom, version, mappings);
        }

        getEntry(name) {
            return api.getMapping(this.version.id, name, this.mappings);
        }

        set(name, value) {
            this.mappings[this.version.id][name] = value;
        }

        get(name) {
            const entry = this.getEntry(name);
            if (typeof entry === 'number') return entry >>> 0;
            if (entry && Array.isArray(entry.multi)) return this.rom.resolveMultiPointer(entry.multi);
            throw new Error(t('error.mapping', { name }));
        }

        readMappedPointer(pointerName) {
            const directName = pointerName.endsWith('Ptr') ? pointerName.slice(0, -3) : '';
            if (directName && this.getEntry(directName) != null) return this.get(directName);
            const pointerSlot = this.get(pointerName);
            const value = this.rom.readPointer(pointerSlot);
            if (value <= 0) throw new Error(t('error.pointer', { name: pointerName }));
            return value;
        }
    }

    class CheaterPatcher {
        constructor(originalBytes, version, requestedLocale) {
            if (originalBytes instanceof api.RomBuffer) {
                this.original = originalBytes;
                this.originalBytes = originalBytes.data;
            } else {
                this.originalBytes = originalBytes.slice();
                this.original = new api.RomBuffer(this.originalBytes, true);
            }
            this.version = version;
            this.locale = requestedLocale === 'en' ? 'en' : 'zh';
            this.assetProject = version.assetProject || version.project;
            const projectData = generated.projects[this.assetProject];
            this.projectData = projectData && projectData[this.locale];
            if (!this.projectData) throw new Error(t('error.projectData', { project: this.assetProject }));
            this.mapping = new MappingResolver(this.original, version, this.projectData.mappings);
        }

        readInitialSettings(decodeText = decodePokeText) {
            const tre3Layout = isTre3Layout(this.mapping);
            const itemTable = tre3Layout
                ? this.mapping.readMappedPointer('gItemsPtr') : this.mapping.get('gItems');
            const itemCount = tre3Layout
                ? optionalMappingInteger(this.mapping, 'ITEM_TABLE_COUNT', null, 1, 0x10000)
                : PROJECT_ITEM_COUNTS[this.version.project];
            if (itemCount == null)
                throw new Error(t('error.mapping', { name: 'ITEM_TABLE_COUNT' }));
            const items = [];
            for (let id = 1; id < itemCount; id++) {
                const offset = itemTable + id * ITEM_ENTRY_SIZE;
                let nameOffset = offset;
                const nameSize = tre3Layout ? TRE3_ITEM_NAME_SIZE : ITEM_NAME_SIZE;
                if (tre3Layout) {
                    if (!this.original.checkRange(offset, ITEM_ENTRY_SIZE))
                        break;
                    nameOffset = this.original.readPointer(offset + 0x14);
                    if (nameOffset <= 0)
                        continue; // Unused item slots are zero-filled.
                }
                if (!this.original.checkRange(nameOffset, nameSize))
                    break;
                const name = decodeText(this.original.data.subarray(nameOffset, nameOffset + nameSize));
                items.push({ id, name });
            }

            let pcItemsOffset = null;
            let storedPcItemId = null;
            let pcItemId = null;
            let pcItemCount = null;
            if (!this.version.rebuild) {
                pcItemsOffset = this.getNewGamePcItemsOffset(this.original);
                storedPcItemId = this.original.readU16(pcItemsOffset);
                pcItemId = storedPcItemId > items.length ? 0x0d : storedPcItemId;
                pcItemCount = this.original.readU16(pcItemsOffset + 2);
            }
            const replaceItemId = optionalMappingInteger(
                this.mapping,
                'NEW_GAME_ITEM',
                pcItemId || 1,
                1,
                items.length ? items[items.length - 1].id : 1
            );
            return {
                items,
                replaceItemId,
                pcItemId,
                pcItemCount,
                itemTable,
                pcItemsOffset,
                storedPcItemId,
                pcItemIdCorrected: storedPcItemId != null && pcItemId !== storedPcItemId
            };
        }

        getRequiredSize(itemMode) {
            return api.base64ToBytes(this.projectData.binary).length
                + api.getCheaterPointerOverrides(this.version, this.projectData.info).length * 4
                + (itemMode && !this.version.rebuild ? SCRIPT_ITEM_DATA.length : 0);
        }

        supportsMenuMode() {
            return !this.version.rebuild || optionalMappingInteger(this.mapping, 'StartMenuExitCallbackPtr', 0, 0, 0x1ffffff) > 0;
        }

        build(options) {
            const steps = this.buildSteps(options);
            let step;
            do { step = steps.next(); } while (!step.done);
            return step.value;
        }

        async buildAsync(options, onProgress = () => {}) {
            const steps = this.buildSteps(options);
            for (let step = steps.next();; step = steps.next()) {
                if (step.done) return step.value;
                await onProgress(step.value);
                await new Promise(resolve => setTimeout(resolve, 0));
            }
        }

        *buildSteps(options) {
            const logs = [];
            const report = (key, values) => {
                const message = t(key, values);
                logs.push(message);
                return message;
            };
            yield report('log.preparingRom');
            const rom = this.original.clone();
            const mapping = new MappingResolver(rom, this.version, this.projectData.mappings);
            const itemMode = options.mode === 'item';
            if (!itemMode && this.version.rebuild && optionalMappingInteger(mapping,'StartMenuExitCallbackPtr',0,0,0xffffffff) === 0) {
                yield report('log.menuSkipped');
                return {
                    bytes: rom.data,
                    buffer: rom,
                    logs,
                    spaceOffset: null,
                    version: this.version,
                    unchanged: true
                };
            }
            const originalCheaterBytes = api.base64ToBytes(this.projectData.binary);
            const pointerOverrides = api.getCheaterPointerOverrides(this.version, this.projectData.info);
            const cheaterBytes = new Uint8Array(originalCheaterBytes.length + pointerOverrides.length * 4);
            cheaterBytes.set(originalCheaterBytes);
            const requiredSize = this.getRequiredSize(itemMode);
            yield report('log.findingSpace');
            const spaceOffset = Number.isInteger(options.spaceOffset)
                ? options.spaceOffset
                : rom.findFree(requiredSize, 0);

            if (spaceOffset <= 0) throw new Error(t('error.noFreeSpace'));
            if (!rom.checkRange(spaceOffset, requiredSize)) {
                throw new Error(t('error.spaceCapacity', {
                    offset: api.toHex(spaceOffset), size: api.toHex(requiredSize)
                }));
            }
            yield report('log.gameVersion', { version: api.versionName(this.version), id: this.version.id });
            yield report('log.cheaterSize', { size: api.toHex(cheaterBytes.length) });
            yield report('log.spaceOffset', { offset: api.toHex(spaceOffset, 6) });
            yield report('log.preparingPatch');

            this.writePointerOverrides(
                rom, cheaterBytes, mapping, spaceOffset, originalCheaterBytes.length, pointerOverrides
            );
            this.createCheaterBytes(mapping, cheaterBytes);
            this.relocateRomSpace(cheaterBytes, spaceOffset);
            this.writeQuantityConfig(cheaterBytes, options);
            this.writeCfruAbilityName(cheaterBytes, mapping);
            this.writeNameLengthConfig(cheaterBytes, mapping);
            this.writeDataSizeConfig(cheaterBytes, mapping);
            yield report('log.installingHooks');
            this.installThroughWallHook(rom, cheaterBytes, mapping, spaceOffset);

            const previousLogCount = logs.length;
            if (itemMode) {
                this.installItemMode(rom, cheaterBytes, mapping, spaceOffset, options, logs);
            }
            else {
                this.installMenuMode(rom, cheaterBytes, mapping, spaceOffset, logs);
            }
            for (const message of logs.slice(previousLogCount)) yield message;

            yield report('log.applyingConfig');
            if (typeof this.version.applyAppend === 'function') this.version.applyAppend(rom);
            rom.writeBytes(spaceOffset, cheaterBytes);
            yield report('log.written');
            return { bytes: rom.data, buffer: rom, logs, spaceOffset, version: this.version };
        }

        writePointerOverrides(rom, cheaterBytes, mapping, spaceOffset, binarySize, pointerOverrides) {
            const bin = new api.RomBuffer(cheaterBytes);
            for (let index = 0; index < pointerOverrides.length; index++) {
                const { name, target } = pointerOverrides[index];
                const offset = binarySize + index * 4;
                rom.requireRange(target, 4, name);
                bin.writePointer(offset, target);
                mapping.set(name, spaceOffset + offset);
            }
        }

        createCheaterBytes(mapping, bytes) {
            const bin = new api.RomBuffer(bytes);
            for (const [name, info] of Object.entries(this.projectData.info)) {
                if (CUSTOM_INFO_NAMES.has(name)) continue;
                // Older rebuilt info files mistook scalar configuration values
                // for addresses. Keep those binary bytes intact.
                if (info.reference > 0 && info.reference < 0x02000000) continue;
                // 旧 App 内置资源会将缺失菜单地址的零值记录为引用。
                if (info.reference === 0 && (name === 'gText_MenuExitPtr' || name === 'StartMenuExitCallbackPtr'))
                continue;
                const target = mapping.get(name);
                for (const offset of info.offsets) {
                    const source = bin.readU32(offset);
                    const difference = (source - (info.reference >>> 0)) | 0;
                    bin.writePointer(offset, (target + difference) >>> 0);
                }
            }
            return bytes;
        }

        relocateRomSpace(cheaterBytes, spaceOffset) {
            const info = requireInfo(this.projectData, 'RomSpace');
            const bin = new api.RomBuffer(cheaterBytes);
            for (const offset of info.offsets) {
                const difference = (bin.readU32(offset) - 0x08f20000) | 0;
                bin.writePointer(offset, (spaceOffset + difference) >>> 0);
            }
        }

        writeQuantityConfig(cheaterBytes, options) {
            const offset = firstInfoOffset(this.projectData, 'gQuantityLimit');
            const bin = new api.RomBuffer(cheaterBytes);
            bin.writeU32(offset, boundedInteger(options.monCount, 0, 0xffff, t('label.monCount')));
            bin.writeU32(offset + 4, boundedInteger(options.moveCount, 0, 0xffff, t('label.moveCount')));
            bin.writeU32(offset + 8, boundedInteger(options.itemCount, 0, 0xffff, t('label.itemCount')));
        }

        writeCfruAbilityName(cheaterBytes, mapping) {
            if (this.version.project !== 'FIRE_RED') return;
            const nameOffset = api.detectCfruAbilityName(this.original, mapping);
            if (!nameOffset) return;
            const info = requireInfo(this.projectData, 'CfruGetAbilityName');
            const bin = new api.RomBuffer(cheaterBytes);
            for (const offset of info.offsets) bin.writePointer(offset, nameOffset + 1);
        }

        writeNameLengthConfig(cheaterBytes, mapping) {
            const offset = firstInfoOffset(this.projectData, 'gNameLengthConfig');
            const tre3Layout = isTre3Layout(mapping);
            const moveNameLength = tre3Layout
                ? 29 : detectEntryLength(this.original, mapping.readMappedPointer('gMoveNamesPtr'), 13);
            const abilityNameLength = this.version.rebuild
                ? boundedInteger(mapping.get('ABILITY_NAME_LENGTH'), 1, 0xfe, 'ABILITY_NAME_LENGTH') + 1
                : detectEntryLength(this.original,mapping.readMappedPointer('gAbilityNamesPtr'),13);
            const bin = new api.RomBuffer(cheaterBytes);
            bin.writeU8(offset, tre3Layout ? 13 : 11);
            bin.writeU8(offset + 1, moveNameLength);
            bin.writeU8(offset + 2, tre3Layout ? TRE3_ITEM_NAME_SIZE : ITEM_NAME_SIZE);
            bin.writeU8(offset + 3, abilityNameLength);
        }

        writeDataSizeConfig(cheaterBytes, mapping) {
            if (!this.version.rebuild) return;
            const offset = firstInfoOffset(this.projectData, 'gDataSizeConfig');
            const tre3Layout = isTre3Layout(mapping);
            const monDataSize = optionalMappingInteger(mapping, 'MON_DATA_SIZE', tre3Layout ? null : 0x64, 1, 0xff);
            if (monDataSize == null) throw new Error(t('error.mapping', { name: 'MON_DATA_SIZE' }));
            const bin = new api.RomBuffer(cheaterBytes);
            bin.writeU8(offset, monDataSize);
            if (tre3Layout) {
                bin.writeU8(offset + 1, 0xa8);
                bin.writeU8(offset + 2, 0x3c);
                bin.writeU8(offset + 3, 0);
            }
        }

        installThroughWallHook(rom, cheaterBytes, mapping, spaceOffset) {
            const tre3Layout = isTre3Layout(mapping);
            const hookOffset = optionalMappingInteger(
                mapping,
                'THROUGH_WALL_HOOK_OFFSET',
                tre3Layout ? 0x10 : 0x0b,
                0,
                0xffffffff
            );
            const hook = (mapping.get('PlayerNotOnBikeMoving') + hookOffset) >>> 0;
            const chuanOffset = firstInfoOffset(this.projectData, 'Chuan');
            if (tre3Layout) {
                // Aligned Thumb literal jump replaces BL / CMP / BNE together.
                if (hookOffset !== 0x10 || (hook & 3) !== 0) {
                    throw new Error(t('error.mapping', { name: 'THROUGH_WALL_HOOK_OFFSET' }));
                }
                rom.writeBytes(hook, new Uint8Array([0x00, 0x4b, 0x18, 0x47]));
                rom.writePointer(hook + 4, spaceOffset + chuanOffset + 1);
                return;
            }
            rom.writeBytes(hook, new Uint8Array([0x1c, 0x00, 0x49, 0x08, 0x47]));
            rom.writePointer(hook + 5, spaceOffset + chuanOffset + 1);
        }

        installMenuMode(rom, cheaterBytes, mapping, spaceOffset, logs) {
            if (this.version.rebuild) {
                const exitTextPointer = optionalMappingInteger(mapping,'gText_MenuExitPtr',0,0,0xffffffff);
                const exitCallbackPointer = optionalMappingInteger(mapping,'StartMenuExitCallbackPtr',0,0,0xffffffff);
                const exitCallback = rom.readPointer(exitCallbackPointer);
                if (exitCallback <= 0) throw new Error(t('error.exitCallback'));

                if (exitTextPointer > 0) {
                    rom.writePointer(
                        exitTextPointer,
                        spaceOffset + firstInfoOffset(this.projectData, 'exit_text')
                    );
                }
                const replaced = rom.replacePointers(exitCallback, spaceOffset + 1);
                logs.push(t('log.menuInstalled', { count: replaced }));
                return;
            }

            const pointerSlot = mapping.get('sStartMenuItemsPtr');
            const startMenuItems = rom.readPointer(pointerSlot);
            if (startMenuItems <= 0) throw new Error(t('error.startMenu'));

            const fireRed = this.version.project === 'FIRE_RED';
            const exitTextPointer = startMenuItems + (fireRed ? 0x30 : 0x38);
            const exitCallbackPointer = startMenuItems + (fireRed ? 0x34 : 0x3c);
            const exitCallback = rom.readPointer(exitCallbackPointer);
            if (exitCallback <= 0) throw new Error(t('error.exitCallback'));

            const exitText = spaceOffset + firstInfoOffset(this.projectData, 'exit_text');
            rom.writePointer(exitTextPointer, exitText);
            // CFRU adds left/right Exit entries with separate text pointers.
            // Walk contiguous MenuAction records, stopping at the end of the table.
            for (let entry = startMenuItems; rom.checkRange(entry, 8); entry += 8) {
                const text = rom.readPointer(entry);
                const callback = rom.readPointer(entry + 4);
                if (text <= 0 || callback <= 0 || (rom.readU32(entry + 4) & 1) === 0) break;
                if (callback === exitCallback) rom.writePointer(entry, exitText);
            }
            const replaced = rom.replacePointers(exitCallback, spaceOffset + 1);
            logs.push(t('log.menuInstalled', { count: replaced }));
        }

        installItemMode(rom, cheaterBytes, mapping, spaceOffset, options, logs) {
            const replaceItemId = boundedInteger(options.replaceItemId, 1, 0xffff, t('label.replaceItem'));
            const tre3Layout = isTre3Layout(mapping);
            const itemTable = tre3Layout ? mapping.readMappedPointer('gItemsPtr') : mapping.get('gItems');
            if (tre3Layout) {
                const itemCount = optionalMappingInteger(mapping, 'ITEM_TABLE_COUNT', null, 1, 0x10000);
                if (itemCount == null || replaceItemId >= itemCount)
                    throw new Error(t('error.mapping', { name: 'ITEM_TABLE_COUNT' }));
            }
            const itemOffset = itemTable + ITEM_ENTRY_SIZE * replaceItemId;
            rom.requireRange(itemOffset, ITEM_ENTRY_SIZE, t('label.replaceItem'));
            if (tre3Layout && rom.readPointer(itemOffset + 0x14) <= 0)
                throw new Error(t('error.pointer', { name: 'item.name' }));

            let cheaterFuncOffset;
            if (this.version.rebuild) {
                cheaterFuncOffset = spaceOffset
                    + firstInfoOffset(this.projectData, 'ItemUseOutOfBattle_Cheater');
            }
            else {
                const wrapper = SCRIPT_ITEM_DATA.slice();
                const wrapperRom = new api.RomBuffer(wrapper);

                wrapperRom.writeU32(0x30, (api.offsetToPointer(mapping.get('ScriptContext_SetupScript')) | 1) >>> 0);
                wrapperRom.writeU32(0x34, mapping.get('sItemUseOnFieldCB'));
                wrapperRom.writeU32(0x38, (api.offsetToPointer(mapping.get('SetUpItemUseOnFieldCallback')) | 1) >>> 0);
                wrapperRom.writeU32(0x3c, (api.offsetToPointer(mapping.get('DestroyTask')) | 1) >>> 0);
                // 复用菜单脚本的 fadescreen 1 起点；+0x20 会跳过淡出，直接执行 callasm。
                wrapperRom.writePointer(0x40, spaceOffset + 0x1e);

                cheaterFuncOffset = spaceOffset + cheaterBytes.length;
                rom.writeBytes(cheaterFuncOffset, wrapper);
            }
            rom.writePointer(itemOffset + (tre3Layout ? 0x08 : 0x1c), cheaterFuncOffset + 1);
            rom.writeU8(
                itemOffset + (tre3Layout ? 0x20 : 0x1b),
                optionalMappingInteger(mapping, 'ITEM_USE_FIELD', 2, 0, 0xff)
            );

            if (options.keyItem === true) {
                const pocket = optionalMappingInteger(mapping, 'POCKET_KEY_ITEMS',
                    tre3Layout ? null : (this.version.project === 'FIRE_RED' ? 2 : 5), 0, tre3Layout ? 0x1f : 0xff);
                if (pocket == null) throw new Error(t('error.mapping', { name: 'POCKET_KEY_ITEMS' }));
                if (tre3Layout) {
                    const flags = rom.readU8(itemOffset + 0x1e);
                    rom.writeU8(itemOffset + 0x1e, (flags & 7) | (pocket << 3));
                }
                else rom.writeU8(itemOffset + 0x1a, pocket);
                logs.push(t('log.keyItem', { replaceId: api.toHex(replaceItemId, 3) }));
            }

            if (this.version.rebuild) {
                logs.push(t('log.itemInstalledRebuild', {
                    replaceId: api.toHex(replaceItemId, 3)
                }));
            }
            else {
                const pcItemId = boundedInteger(options.pcItemId, 1, 0xffff, t('label.pcItem'));
                const pcItemCount = boundedInteger(options.pcItemCount, 0, 99, t('label.pcItemCount'));
                const pcItemsOffset = this.getNewGamePcItemsOffset(rom, mapping);
                rom.writeU16(pcItemsOffset, pcItemId);
                rom.writeU16(pcItemsOffset + 2, pcItemCount);
                logs.push(t('log.itemInstalled', {
                    replaceId: api.toHex(replaceItemId, 3),
                    pcId: api.toHex(pcItemId, 3),
                    count: pcItemCount
                }));
            }
        }

        getNewGamePcItemsOffset(rom, mapping) {
            const resolver = mapping || this.mapping;
            const base = resolver.get('NewGameInitPCItems');
            const pointerOffset = base + (this.version.project === 'FIRE_RED' ? 0x50 : this.version.project === 'RUBY' ? 0x58 : 0x60);
            const result = rom.readPointer(pointerOffset);
            if (result <= 0) throw new Error(t('error.pcItems'));
            return result;
        }
    }

    function requireInfo(projectData, name) {
        const info = projectData.info[name];
        if (!info || !Array.isArray(info.offsets) || info.offsets.length === 0) {
            throw new Error(t('error.metadata', { name }));
        }
        return info;
    }

    function firstInfoOffset(projectData, name) { return requireInfo(projectData, name).offsets[0]; }

    function optionalMappingInteger(mapping, name, fallback, min, max) {
        const entry = mapping.getEntry(name);
        if (entry == null) return fallback;
        if (typeof entry !== 'number') throw new Error(t('error.mapping', { name }));
        return boundedInteger(entry, min, max, name);
    }

    function boundedInteger(value, min, max, label) {
        const number = Number(value);
        if (!Number.isInteger(number) || number < min || number > max) {
            throw new Error(t('error.integer', { label, min, max }));
        }
        return number;
    }

    function detectEntryLength(rom, base, fallback) {
        if (!rom.checkRange(base, 12)) return fallback;
        for (let size = 2; size <= 100; size++) {
            let valid = true;
            for (let entry = 0; entry < 6; entry++) {
                const offset = base + size * entry;
                if (!rom.checkRange(offset, size) || rom.readU8(offset) === 0 || rom.readU8(offset) === 0xff) {
                    valid = false;
                    break;
                }
                let terminator = false;
                for (let i = 0; i < size; i++) {
                    if (rom.readU8(offset + i) === 0xff) {
                        terminator = true;
                        break;
                    }
                }
                if (!terminator) {
                    valid = false;
                    break;
                }
            }
            if (valid) return size;
        }
        return fallback;
    }

    function decodePokeText(bytes) {
        let result = '';
        const characters = generated.textCharacters || {};
        for (let index = 0; index < bytes.length; index++) {
            let code = bytes[index];
            if (code === 0xff) break;

            if (code > 0 && code < 0x20 && code !== 0x06 && code !== 0x1b && index + 1 < bytes.length) {
                const combined = (code << 8) | bytes[index + 1];
                if (Object.prototype.hasOwnProperty.call(characters, combined)) {
                    code = combined;
                    index++;
                }
            }

            if (Object.prototype.hasOwnProperty.call(characters, code)) result += characters[code];
            else result += `[${code.toString(16).toUpperCase().padStart(code > 0xff ? 4 : 2, '0')}]`;
        }
        return result.trim();
    }

    api.MappingResolver = MappingResolver;
    api.CheaterPatcher = CheaterPatcher;
    api.decodePokeText = decodePokeText;
})(window);
