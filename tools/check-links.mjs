#!/usr/bin/env node
/**
 * 死链巡检：把 data.js / special_data.js 里的购买链接跑一遍，输出要修的那批。
 *
 *   node tools/check-links.mjs                 # 全量检查
 *   node tools/check-links.mjs --limit 50      # 先跑前 50 条试水
 *   node tools/check-links.mjs --concurrency 8 # 并发数（默认 6，别开太大，会被平台限流）
 *
 * 结果写在 tools/link-report.csv（UTF-8 BOM，Excel 直接开）。
 * 说明：拼多多/淘宝对脚本请求常见 403 或返回验证页，这类记成 blocked，
 *       不等于链接死了，需要人工点开确认；dead / error 才是优先处理的。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (name, def) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? Number(args[i + 1]) : def;
};
const LIMIT = arg('limit', Infinity);
const CONCURRENCY = Math.max(1, arg('concurrency', 6));
const TIMEOUT = arg('timeout', 12000);

/* 数据就是模板字符串，按行扒；行首是「第X期|视频链接」时记下当前期 */
function collect(file, isEpisodeRow) {
    const raw = readFileSync(join(ROOT, file), 'utf8');
    const body = raw.slice(raw.indexOf('`') + 1, raw.lastIndexOf('`'));
    const out = [];
    let ep = '';
    body.split('\n').forEach(line => {
        const s = line.trim();
        if (!s) return;
        const parts = s.split('|').map(x => x.trim());
        if (isEpisodeRow(parts)) { ep = parts[0]; return; }
        const urls = s.match(/https?:\/\/[^\s|"'<>）)，,]+/g) || [];
        urls.forEach(url => out.push({
            url: url.replace(/[.。]$/, ''),
            ep,
            name: parts[0] || '',
            file
        }));
    });
    return out;
}

const all = [
    ...collect('js/data.js', p => p.length <= 2 && /^第.*期/.test(p[0])),
    ...collect('js/special_data.js', p => p.length <= 2 && /特别/.test(p[0]))
];
const seen = new Set();
const targets = all.filter(x => (seen.has(x.url) ? false : seen.add(x.url)));
const list = targets.slice(0, LIMIT);

console.log(`待查 ${list.length} 条（文件内共 ${all.length} 条，去重后 ${targets.length} 条）\n`);

async function check(url) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT);
    const opts = {
        redirect: 'follow',
        signal: ctl.signal,
        headers: {
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36',
            'accept': 'text/html,application/xhtml+xml'
        }
    };
    let status = 0, note = '';
    try {
        let res = await fetch(url, { ...opts, method: 'HEAD' });
        // 不少站点不认 HEAD，退一步只取首字节
        if (res.status === 405 || res.status === 403 || res.status === 501) {
            res = await fetch(url, { ...opts, method: 'GET', headers: { ...opts.headers, range: 'bytes=0-1024' } });
            note = 'GET';
        }
        status = res.status;
        if (res.redirected) note = (note ? note + ' ' : '') + 'followed';
        ctl.abort();
    } catch (e) {
        note = e.name === 'AbortError' ? 'timeout' : 'net';
    } finally {
        clearTimeout(timer);
    }
    const kind = status === 0 ? 'error'
        : status < 400 ? 'ok'
        : status === 403 || status === 429 ? 'blocked'
        : status === 404 || status === 410 ? 'dead'
        : status >= 500 ? 'error' : 'blocked';
    return { kind, status, note };
}

const results = [];
let cursor = 0;
async function worker() {
    while (cursor < list.length) {
        const i = cursor++;
        const item = list[i];
        const r = await check(item.url);
        results[i] = { ...item, ...r };
        process.stdout.write(r.kind === 'ok' ? '.' : r.kind === 'dead' ? 'x' : '?');
    }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log('\n');

const order = ['dead', 'error', 'blocked', 'ok'];
const count = {};
results.forEach(r => { count[r.kind] = (count[r.kind] || 0) + 1; });
order.forEach(k => console.log(`${k.padEnd(8)} ${String(count[k] || 0).padStart(4)}${k === 'blocked' ? '   ← 平台反爬，需人工点开确认' : ''}`));

const csv = ['状态,HTTP,期数,商品,链接,备注']
    .concat(results.map(r => [r.kind, r.status || '', r.ep, r.name, r.url, r.note]
        .map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')))
    .join('\n');
writeFileSync(join(ROOT, 'tools/link-report.csv'), '\uFEFF' + csv, 'utf8');
console.log(`\n明细已写入 tools/link-report.csv`);

const todo = results.filter(r => r.kind === 'dead' || r.kind === 'error');
if (todo.length) {
    console.log(`\n优先处理（${todo.length} 条）：`);
    todo.slice(0, 20).forEach(r => console.log(`  ${r.ep}｜${r.name}｜${r.status || r.note}｜${r.url}`));
    if (todo.length > 20) console.log(`  ……其余见 CSV`);
}
