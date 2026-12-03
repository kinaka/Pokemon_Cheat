#!/usr/bin/env node
/**
 * 上游同步检查器
 * ------------------------------------------------------------------
 * 原站 peketools.top/cheater/ 更新后，用它判断「哪些文件变了、要不要跟进」。
 * 只做检测和下载，绝不直接覆盖本地文件 —— 本项目有 3 个文件是改造过的
 * （index.html / css/app.css / js/i18n.js），必须人工合并。
 *
 *   node tools/sync.mjs              检查（默认）
 *   node tools/sync.mjs --fetch      把变化的文件下载到 _incoming/<构建号>/
 *   node tools/sync.mjs --fetch --all  全量下载一份快照
 *   node tools/sync.mjs --accept     人工合并完成后，刷新清单里的哈希
 *
 * 退出码：0 = 无变化，1 = 有变化（可直接用于计划任务判断）
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import https from 'node:https';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const MANIFEST = path.join(HERE, 'sync-manifest.json');

const argv = process.argv.slice(2);
const has = f => argv.includes(f);
const opt = (name, fallback) => {
    const i = argv.indexOf(name);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const BASE = opt('--base', 'https://peketools.top/cheater/').replace(/\/?$/, '/');
const MODE = has('--fetch') ? 'fetch' : has('--accept') ? 'accept' : 'check';
const ALL = has('--all');

/* ---------- 工具 ---------- */

const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const short = h => h.slice(0, 12);
const kb = n => (n / 1024).toFixed(1) + ' KB';

function loadManifest() {
    if (!fs.existsSync(MANIFEST)) return { site: BASE, buildStamp: null, files: [] };
    return JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
}

function saveManifest(m) {
    fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + '\n', 'utf8');
}

function get(url, redirects = 0) {
    return new Promise((resolve, reject) => {
        if (redirects > 5) return reject(new Error('重定向过多'));
        const lib = url.startsWith('https:') ? https : http;
        const req = lib.get(url, {
            headers: {
                'User-Agent': 'gba-cheater-offline-sync/1.0',
                'Accept-Encoding': 'identity',
                'Cache-Control': 'no-cache'
            },
            timeout: 30000
        }, res => {
            if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
                res.resume();
                return resolve(get(new URL(res.headers.location, url).href, redirects + 1));
            }
            if (res.statusCode !== 200) {
                res.resume();
                return resolve({ status: res.statusCode, body: Buffer.alloc(0) });
            }
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => resolve({ status: 200, body: Buffer.concat(chunks) }));
        });
        req.on('timeout', () => req.destroy(new Error('请求超时')));
        req.on('error', reject);
    });
}

/** 从首页里提取脚本与样式表路径（去掉 ?v= 查询串） */
function parseAssets(html) {
    const out = new Set();
    for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) out.add(m[1].split('?')[0]);
    for (const m of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)) out.add(m[1].split('?')[0]);
    return [...out];
}

/* ---------- 主流程 ---------- */

const manifest = loadManifest();
const byPath = new Map(manifest.files.map(f => [f.path, f]));

async function readIndex() {
    const res = await get(BASE);
    if (res.status !== 200) throw new Error(`首页返回 HTTP ${res.status}`);
    const html = res.body.toString('utf8');
    const stamp = (html.match(/\?v=?(\d{10})/) || [])[1] || null;
    return { html, stamp };
}

function table(rows) {
    const w1 = Math.max(6, ...rows.map(r => r[0].length));
    const w2 = Math.max(6, ...rows.map(r => (r[1] || '').length));
    for (const r of rows) {
        console.log('  ' + r[0].padEnd(w1) + '  ' + (r[1] || '').padEnd(w2) + '  ' + r.slice(2).filter(Boolean).join('  '));
    }
}

async function main() {
    console.log(`上游：${BASE}`);
    const { html, stamp } = await readIndex();
    const oldStamp = manifest.buildStamp;
    console.log(`构建号：${stamp || '未识别'}${oldStamp ? `（快照 ${oldStamp}）` : ''}`);

    // 首页资源清单 + 清单里已登记的数据文件
    const discovered = parseAssets(html);
    const tracked = new Set([...manifest.files.map(f => f.path), ...discovered]);

    const results = [];
    for (const p of [...tracked].sort()) {
        const known = byPath.get(p);
        const policy = known?.policy || 'unknown';
        let res;
        try {
            res = await get(BASE + p);
        } catch (e) {
            results.push({ path: p, policy, status: 'error', note: e.message });
            continue;
        }
        if (res.status !== 200) {
            results.push({ path: p, policy, status: known ? 'gone' : 'skip', note: `HTTP ${res.status}` });
            continue;
        }
        const up = { sha256: sha(res.body), bytes: res.body.length };
        if (!known) {
            results.push({ path: p, policy: 'unknown', status: 'new', upstream: up });
            continue;
        }
        const changed = known.upstream.sha256 !== up.sha256;
        results.push({
            path: p,
            policy,
            status: changed ? 'changed' : 'same',
            upstream: up,
            prev: known.upstream,
            body: res.body
        });
    }

    const changed = results.filter(r => r.status === 'changed' || r.status === 'new');
    const broken = results.filter(r => r.status === 'gone' || r.status === 'error');
    const stampChanged = !!stamp && stamp !== oldStamp;

    console.log('\n文件比对：');
    table(results.map(r => {
        const mark = { same: '·', changed: '改', new: '新', gone: '缺', error: '错', skip: '—' }[r.status];
        const size = r.upstream ? kb(r.upstream.bytes) : '';
        const delta = r.status === 'changed' && r.prev.bytes > 0
            ? `${kb(r.prev.bytes)} → ${kb(r.upstream.bytes)}`
            : '';
        const policy = r.policy === 'fork' ? '[改造·需人工合并]' : '';
        return [r.path, mark, size, delta, policy, r.note || ''];
    }));

    if (MODE === 'accept') {
        const next = {
            site: BASE,
            buildStamp: stamp || oldStamp,
            builtAt: manifest.builtAt || null,
            checkedAt: new Date().toISOString().slice(0, 10),
            files: results
                .filter(r => r.status !== 'error' && r.status !== 'skip')
                .map(r => {
                    const localPath = path.join(ROOT, r.path);
                    const local = fs.existsSync(localPath)
                        ? { sha256: sha(fs.readFileSync(localPath)), bytes: fs.statSync(localPath).size }
                        : null;
                    return {
                        path: r.path,
                        policy: r.policy === 'unknown' ? 'vendor' : r.policy,
                        upstream: r.upstream,
                        local
                    };
                })
        };
        saveManifest(next);
        console.log(`\n清单已刷新：${path.relative(ROOT, MANIFEST)}（${next.files.length} 项）`);
        return 0;
    }

    if (MODE === 'fetch') {
        const stampDir = path.join(ROOT, '_incoming', stamp || 'unknown');
        const picked = ALL ? results.filter(r => r.body) : changed.filter(r => r.body);
        if (!picked.length) {
            console.log('\n没有需要下载的文件。');
            return 0;
        }
        const lines = [`# 上游快照 ${stamp || 'unknown'}`, '', `来源：${BASE}`, `时间：${new Date().toISOString()}`, ''];
        for (const r of picked) {
            const dest = path.join(stampDir, r.path);
            fs.mkdirSync(path.dirname(dest), { recursive: true });
            fs.writeFileSync(dest, r.body);
            const tag = r.policy === 'fork' ? '（改造文件，需人工合并）' : '';
            lines.push(`- \`${r.path}\` ${kb(r.upstream.bytes)} ${tag}`);
            console.log(`  已下载 ${r.path} → ${path.relative(ROOT, dest)}`);
        }
        fs.writeFileSync(path.join(stampDir, 'report.md'), lines.join('\n') + '\n', 'utf8');
        console.log(`\n共 ${picked.length} 个文件，报告：${path.relative(ROOT, path.join(stampDir, 'report.md'))}`);
        console.log('改造文件请手工比对后再落盘，不要直接覆盖。');
        return 0;
    }

    // check
    if (!stampChanged && !changed.length && !broken.length) {
        console.log('\n结论：与快照一致，无需同步。');
        return 0;
    }
    if (stampChanged) console.log(`\n注意：构建号已变化 ${oldStamp} → ${stamp}`);
    if (changed.length) console.log(`\n有 ${changed.length} 个文件需要跟进：${changed.map(r => r.path).join('、')}`);
    if (broken.length) console.log(`\n有 ${broken.length} 个文件异常：${broken.map(r => r.path).join('、')}`);
    console.log('\n下一步：node tools/sync.mjs --fetch');
    return 1;
}

main().then(code => process.exit(code)).catch(err => {
    console.error('同步检查失败：', err.message);
    process.exit(2);
});
