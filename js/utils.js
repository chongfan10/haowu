// ==========================================
// 🌟 工具库 (Utils)
// ==========================================
window.icons = {
    bili: `<svg class="bili-icon" viewBox="0 0 24 24"><path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .356-.124.658-.373.907l-1.166 1.12zM5.333 7.24a1.98 1.98 0 0 0-1.436.587c-.382.382-.587.854-.587 1.436v7.36c0 .582.205 1.054.587 1.436.382.382.854.587 1.436.587h13.334a1.98 1.98 0 0 0 1.436-.587c.382-.382.587-.854.587-1.436v-7.36c0-.582-.205-1.054-.587-1.436a1.98 1.98 0 0 0-1.436-.587H5.333zM8 11.2a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zm8 0a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z"/></svg>`,
    arrow: `<svg viewBox="0 0 24 24"><path d="M16 17.01V10h-2v7.01h-3L15 21l4-3.99h-3zM9 3L5 6.99h3V14h2V6.99h3L9 3z"/></svg>`,
    link: `<svg viewBox="0 0 24 24"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 18H8V7h11v16z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>`,
    factory: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 21V11l5 3v-3l5 3V5h4v6l4-2.4V21H3z"/></svg>`,
    flag: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.4 6 14 4H5v17h2v-7h5.6l.4 2h7V6z"/></svg>`,
    ban: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4 12a8 8 0 0 1 12.9-6.3L5.7 16.9A7.96 7.96 0 0 1 4 12zm8 8a7.96 7.96 0 0 1-4.9-1.7L18.3 7.1A8 8 0 0 1 12 20z"/></svg>`
};

/* 微信内置浏览器会拦掉拼多多/淘宝的外链，点「去看看」基本等于白点：
   这时候直接把主按钮换成「复制链接」，让用户自己粘到浏览器里打开 */
window.IN_WECHAT = /MicroMessenger/i.test(navigator.userAgent);

/* 数据体检：手改数据最容易少一根竖线，列数不对就记一笔，解析照旧不中断 */
window.dataIssues = [];
function parseLines(rawText, isEpisodeRow, toEpisode, toItem, cols) {
    if (!rawText) return [];
    const db = [];
    let cur = null;
    rawText.replace(/\u3000/g, ' ').split('\n').forEach((line, i) => {
        const s = line.trim();
        if (!s) return;
        const parts = s.split('|').map(x => x.trim());
        if (isEpisodeRow(parts)) {
            const epName = parts[0];
            // 【修复】检查是否已存在同名期数，若存在则合并，防止数据重复导致错乱
            let existing = db.find(e => e.episode === epName);
            if (existing) {
                cur = existing;
            } else {
                cur = toEpisode(parts);
                db.push(cur);
            }
        } else {
            if (!cur) window.dataIssues.push({ line: i + 1, want: cols, got: parts.length, text: s.slice(0, 30), orphan: true });
            else if (cols && parts.length !== cols) window.dataIssues.push({ line: i + 1, want: cols, got: parts.length, text: s.slice(0, 30) });
            if (cur) cur.items.push(toItem(parts, cur));
        }
    });
    return db;
}

window.parseGoodsData = (raw) => parseLines(
    raw,
    (p) => p.length <= 2 && /^第.*期/.test(p[0]),
    (p) => ({ episode: p[0], videoLink: p[1] && p[1].includes('http') ? p[1] : '', items: [] }),
    ([name, brand, category, rec, platform, url, image, price, comment]) => ({
        name: name || '未命名好物', brand: brand || '暂无描述', category: category || '未分类',
        rec: rec || 'UP主推荐', platform: platform || '', url: url || '', image: image || '',
        price: price || '价格待定', comment: comment || '暂无评论', videoUrl: ''
    }),
    9
);

window.parseSpecialData = (raw, defaultCategory = '特别推荐') => parseLines(
    raw,
    (p) => p.length <= 2 && /补充|特别|分享/.test(p[0]),
    (p) => ({ episode: p[0], videoLink: p[1] && p[1].includes('http') ? p[1] : '', items: [] }),
    ([name, brand, videoUrl, url], ep) => ({
        name: name || '未命名好物', brand: brand || '', 
        videoUrl: videoUrl || (ep && ep.videoLink) || '', 
        url: url || '', category: defaultCategory, rec: 'UP主推荐', platform: '', image: '', price: '待定', comment: ''
    }),
    4
);

window.getPlatformText = (p) => ['未提及', '未提及平台', '无', ''].includes(p) ? '' : p;
window.isSafeUrl = (url) => {
    const u = (url || '').trim();
    if (!u) return false;
    if (/^(https?:)?\/\//i.test(u)) return true;
    return !/^[a-z][\w+.-]*:/i.test(u);
};

window.parsePrice = (price) => {
    const raw = (price || '').trim();
    const na = (note) => ({ num: '', cur: '', suffix: '', note: note || '', isNa: true, text: '—' });
    if (!raw || raw === '价格待定' || raw === '待定') return na();
    if (/^\d+(\.\d+)?$/.test(raw)) return { num: raw, cur: '¥', suffix: '', note: '', isNa: false, text: raw };
    const approx = raw.match(/^(\d+(?:\.\d+)?)\s*(左右|上下|以内|内|起|以上|多)$/);
    if (approx) return { num: approx[1], cur: '¥', suffix: approx[2], note: '', isNa: false, text: raw };
    const range = raw.match(/^(\d+(?:\.\d+)?)\s*[-~～至到]\s*(\d+(?:\.\d+)?)$/);
    if (range) return { num: `${range[1]}–${range[2]}`, cur: '¥', suffix: '', note: '', isNa: false, text: raw };
    const nums = raw.match(/\d+(?:\.\d+)?/g);
    if (!nums) return na(raw);
    if (nums.length === 1) {
        const note = raw.replace(/[\d.]+\s*(元|块|rmb|RMB)?/, '').replace(/^[、,，\s]+/, '').trim();
        return { num: nums[0], cur: '¥', suffix: '', isNa: false, note, text: raw };
    }
    const min = Math.min(...nums.map(Number));
    return { num: String(min), cur: '¥', suffix: '起', isNa: false, note: raw, text: raw };
};

/* 推荐来源。下架不在这一组里——它是商品状态，不是来源，见 goodsStatus */
const REC_RULES = [
    { test: /避雷|劝退|不推荐/, label: '避雷', tone: 'warn' },
    { test: /视频评论|评论区/, label: '评论区', tone: 'fan' },
    { test: /粉丝|反馈|分享|自产/, label: '粉丝分享', tone: 'fan' },
    { test: /up|主推/, label: 'UP主推荐', tone: 'up' }
];
window.normalizeRec = (rec) => {
    const raw = (rec || '').trim();
    const hit = REC_RULES.find(r => r.test.test(raw.toLowerCase()));
    return hit ? { label: hit.label, tone: hit.tone, raw } : { label: raw || '未标注', tone: 'fan', raw };
};

/* 商品状态：下架分两种，处理方式完全不同——
   店铺没了要换店找同款，单品没了只要看官方店有没有新链接。
   数据里两种写法混在「推荐人」和「视频评论」两列，所以两列一起看 */
const SHOP_GONE_RE = /店铺(注销|下架|关闭|停业)|网店下架|关店|闭店/;
const PRODUCT_GONE_RE = /下架(?!物品)/;   // 「处理瑕疵、下架物品」说的是店铺性质，不是这件商品
const OUT_OF_STOCK_RE = /缺货|无货|售罄/;

/* ==========================================================
   封杀名单：js/blocklist.js 里写死的条目对每个访客都生效；
   页面上临时加的只落在本机 localStorage。两份合成一份再匹配
   ========================================================== */
window.blocks = (function () {
    const KEY = 'blockedGoods';
    const clean = (b) => ({
        brand: String((b && b.brand) || '').trim(),
        name: String((b && b.name) || '').trim(),
        reason: String((b && b.reason) || '').trim()
    });
    const valid = (b) => !!(b.brand || b.name);
    const keyOf = (b) => `${b.brand}|${b.name}`.toLowerCase();

    const fromFile = (Array.isArray(window.blockedGoods) ? window.blockedGoods : [])
        .map(b => ({ ...clean(b), src: 'file' })).filter(valid);

    function readLocal() {
        try {
            const arr = JSON.parse(localStorage.getItem(KEY) || '[]');
            return (Array.isArray(arr) ? arr : [])
                .map(b => ({ ...clean(b), src: 'local', at: Number(b.at) || 0 })).filter(valid);
        } catch (e) { return []; }
    }

    let local = readLocal();
    let merged = [];
    /* 同品牌同物品算一条，文件里的优先——避免本地重复添加后卡片命中两次 */
    function rebuild() {
        const seen = new Set();
        merged = [...fromFile, ...local].filter(b => {
            const k = keyOf(b);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
        });
    }
    function saveLocal(list) {
        local = list;
        try { localStorage.setItem(KEY, JSON.stringify(list.map(({ brand, name, reason, at }) => ({ brand, name, reason, at })))); } catch (e) { }
        rebuild();
    }
    rebuild();

    function add(brand, name, reason) {
        const b = clean({ brand, name, reason });
        if (!b.brand && !b.name) return { ok: false, msg: '品牌名和物品名至少填一个' };
        const k = keyOf(b);
        if (merged.some(x => keyOf(x) === k)) {
            return { ok: false, msg: merged.some(x => keyOf(x) === k && x.src === 'file') ? '这条已在封杀文件里了' : '这条已经封过了' };
        }
        saveLocal([{ ...b, at: Date.now() }, ...local].slice(0, 200));
        return { ok: true, msg: `已封杀：${[b.brand, b.name].filter(Boolean).join(' · ')}` };
    }

    function remove(index) {
        const target = merged[index];
        if (!target) return { ok: false, msg: '条目不存在' };
        if (target.src === 'file') return { ok: false, msg: '文件里的条目要去 js/blocklist.js 删' };
        saveLocal(local.filter(x => keyOf(x) !== keyOf(target)));
        return { ok: true, msg: '已移出名单' };
    }

    /* 导出成可直接贴回 blocklist.js 的代码：页面上试出来的结果，最后要落到文件里才算数 */
    function toCode() {
        const rows = merged.map(b =>
            `    { brand: ${JSON.stringify(b.brand)}, name: ${JSON.stringify(b.name)}, reason: ${JSON.stringify(b.reason)} }`);
        return `window.blockedGoods = [\n${rows.join(',\n')}${rows.length ? '\n' : ''}];\n`;
    }

    return {
        get all() { return merged; },
        get count() { return merged.length; },
        add, remove, toCode
    };
})();

/* 命中封杀名单就返回 blocked。两个字段都填时要求都命中，只填一个时按一个宽松匹配。
   比较时抹掉空白和括号标点——数据里写「长款羽绒服(北方)」，卡片上显示「长款羽绒服 北方」，
   照哪边抄都能对上 */
window.findBlock = (item) => {
    const list = window.blocks.all;
    if (!list.length) return null;
    const flat = (s) => String(s || '').replace(/[\s()（）[\]【】「」『』·・,，.。:：;；!！?？~～\-—_\/*]/g, '').toLowerCase();
    const hay = flat(`${item.name || ''} ${item.brand || ''}`);
    for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b.brand && !hay.includes(flat(b.brand))) continue;
        if (b.name && !hay.includes(flat(b.name))) continue;
        return {
            code: 'blocked',
            label: '已封杀',
            note: b.reason || '不再推荐',
            brand: b.brand,
            name: b.name
        };
    }
    return null;
};

window.goodsStatus = (item) => {
    const blocked = window.findBlock(item);
    if (blocked) return blocked;
    const text = `${item.rec || ''} ${item.comment || ''}`;
    if (SHOP_GONE_RE.test(text)) return { code: 'shop', label: '店铺已关闭', note: '全店停售，可换店找同款' };
    if (PRODUCT_GONE_RE.test(text)) return { code: 'product', label: '商品已下架', note: '官方店已下架，可能有新款' };
    if (OUT_OF_STOCK_RE.test(text)) return { code: 'out', label: '暂时缺货', note: '等补货，或换同类' };
    return null;
};

window.hasComment = (c) => {
    const s = (c || '').trim();
    return s !== '' && s !== '暂无评论' && s !== '无';
};

/* 平台表：别名匹配、显示名、统计图标只有这一份。加平台 = 加一行
   注意 1688 要排在淘宝前面，否则「阿里巴巴」会被别的正则先吃掉 */
window.PLATFORMS = [
    { key: '拼多多', label: '拼多多', test: /拼多多|\bpdd\b/i, icon: 'images/icons/pinduoduo.png' },
    { key: '淘宝', label: '淘宝', test: /淘宝|天猫|tmall/i, icon: 'images/icons/taobao.png' },
    { key: '1688', label: '1688', test: /1688|阿里巴巴/, icon: 'images/icons/1688.png' },
    { key: '抖音', label: '抖音', test: /抖音/, icon: 'images/icons/douyin.png' },
    { key: '小红书', label: '小红书', test: /小红书/, icon: 'images/icons/xiaohongshu.png' }
];
window.platformOf = (p) => {
    const s = (p || '').trim();
    return s ? (window.PLATFORMS.find(x => x.test.test(s)) || null) : null;
};

/* 图位说明：只看数据、不看屏宽。同一张卡在手机和桌面必须说同一句话，
   否则拉窗口不会重绘，文案就停在上一档 */
window.mediaNote = (item) => {
    const hasLink = !!(item.url || '').trim();
    const hasPrice = !window.parsePrice(item.price).isNa;
    if (hasLink && hasPrice) return { tone: 'miss', cap: '商品图未收录', sub: '有链接，可进店核对', short: '图未收录(有链接)' };
    if (hasLink) return { tone: 'vague', cap: '未指定具体单品', sub: '有链接，可按品牌方向找', short: '未指定单品(有链接)' };
    if (hasPrice) return { tone: 'miss', cap: '商品图未收录', sub: '未附购买链接', short: '图未收录' };
    const brand = (item.brand || '').trim();
    const named = brand !== '' && brand !== '暂无描述';
    return { tone: 'vague', cap: '未指定具体单品', sub: named ? 'UP 只给到品牌方向' : 'UP 只给到品类方向', short: '未指定单品' };
};

window.onImgError = (img) => {
    const card = img.closest('.card');
    if (card) {
        card.classList.add('no-media');
        const cap = card.querySelector('.ph-cap');
        const sub = card.querySelector('.ph-sub');
        const note = card.querySelector('.tag.media-note');
        if (cap) cap.textContent = '图片链接已失效';
        if (sub) sub.textContent = '原图被删除或已迁移';
        if (note) { note.textContent = '图已失效'; note.className = 'tag media-note media-gone'; }
    }
    img.remove();
};

const VALUE_RULES = [
    { re: /价格偏高|价格偏贵|偏贵/, label: '偏贵', tone: 'high' },
    { re: /价格适中|价格适当|适中/, label: '适中', tone: 'mid' },
    { re: /价格实惠|价格优惠|性价比高|捡漏|平价/, label: '划算', tone: 'low' },
    { re: /库存瑕疵|处理库存|瑕疵/, label: '瑕疵', tone: 'warn' }
];
window.splitTitle = (name) => {
    const raw = (name || '').trim();
    const m = raw.match(/^(.*?)[(（]([^)）]+)[)）]\s*$/);
    if (!m) return { title: raw, note: '', value: null };
    const title = m[1].trim() || raw;
    let inner = m[2].trim();
    let value = null;
    for (const r of VALUE_RULES) {
        if (r.re.test(inner)) {
            value = { label: r.label, tone: r.tone };
            inner = inner.replace(r.re, '').replace(/^[\s;；,，、]+|[\s;；,，、]+$/g, '').trim();
            break;
        }
    }
    return { title, note: inner, value };
};

const CN_DIGIT = { '零': 0, '〇': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
function cnToNumber(text) {
    let section = 0, num = 0, seen = false;
    for (const ch of text) {
        if (ch in CN_DIGIT) { num = CN_DIGIT[ch]; seen = true; }
        else if (ch === '十') { section += (num || 1) * 10; num = 0; seen = true; }
        else if (ch === '百') { section += (num || 1) * 100; num = 0; seen = true; }
        else return null;
    }
    return seen ? section + num : null;
}
/* 期号 → 数字。"第十四期" → 14；不是期数行返回 null */
window.episodeNumber = (name) => {
    const m = (name || '').trim().match(/^第(.+?)期/);
    return m ? cnToNumber(m[1]) : null;
};
window.shortEpisode = (name) => {
    const s = (name || '').trim();
    const n = window.episodeNumber(s);
    return n === null || Number.isNaN(n) ? s : s.replace(/^第(.+?)期/, `${n}期`);
};

window.escapeHTML = (str) => String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

window.copyText = (text) => {
    const legacy = () => {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0;font-size:16px';
            document.body.appendChild(ta);
            ta.select();
            ta.setSelectionRange(0, text.length);
            let ok = false;
            try { ok = document.execCommand('copy'); } finally { document.body.removeChild(ta); }
            return ok;
        } catch (e) { return false; }
    };
    const modern = () => {
        if (!navigator.clipboard?.writeText) return Promise.reject(new Error('unsupported'));
        return Promise.race([
            navigator.clipboard.writeText(text),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 1500))
        ]);
    };
    const isIOS = /iP(ad|hone|od)/.test(navigator.userAgent)
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) return modern().catch(() => legacy() ? Promise.resolve() : Promise.reject(new Error('fail')));
    if (legacy()) return Promise.resolve();
    return modern();
};

window.highlightText = (text, keyword) => {
    const safe = window.escapeHTML(text);
    if (!keyword) return safe;
    const kw = window.escapeHTML(keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!kw) return safe;
    return safe.replace(new RegExp(`(${kw})`, 'gi'), '<span class="highlight">$1</span>');
};

window.fuzzyMatch = (text, keyword) => {
    if (!keyword) return true;
    if (!text) return false;
    const t = text.toLowerCase(), k = keyword.toLowerCase();
    if (t.includes(k)) return true;
    const clean = k.replace(/[的地得子装款件套个只把条张块们些类机具]+$/g, '').trim();
    if (clean && t.includes(clean)) return true;
    if (k.includes(' ')) {
        const parts = k.split(/\s+/).filter(Boolean);
        if (parts.length > 1 && parts.every(p => t.includes(p))) return true;
    }
    return false;
};