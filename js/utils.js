// ==========================================
// 🌟 工具库 (Utils)
// ==========================================
window.icons = {
    bili: `<svg class="bili-icon" viewBox="0 0 24 24"><path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .356-.124.658-.373.907l-1.166 1.12zM5.333 7.24a1.98 1.98 0 0 0-1.436.587c-.382.382-.587.854-.587 1.436v7.36c0 .582.205 1.054.587 1.436.382.382.854.587 1.436.587h13.334a1.98 1.98 0 0 0 1.436-.587c.382-.382.587-.854.587-1.436v-7.36c0-.582-.205-1.054-.587-1.436a1.98 1.98 0 0 0-1.436-.587H5.333zM8 11.2a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zm8 0a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z"/></svg>`,
    arrow: `<svg viewBox="0 0 24 24"><path d="M16 17.01V10h-2v7.01h-3L15 21l4-3.99h-3zM9 3L5 6.99h3V14h2V6.99h3L9 3z"/></svg>`,
    link: `<svg viewBox="0 0 24 24"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>`,
    camera: `<svg viewBox="0 0 24 24"><path d="M4 4h3l2-2h6l2 2h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm8 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 18H8V7h11v16z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>`
};

/* 按行 + 竖线把原始数据切成"章节 + 条目"，两种数据源共用同一套切法 */
function parseLines(rawText, isEpisodeRow, toEpisode, toItem) {
    if (!rawText) return [];
    const db = [];
    let cur = null;
    rawText.replace(/\u3000/g, ' ').split('\n').forEach(line => {
        const s = line.trim();
        if (!s) return;
        const parts = s.split('|').map(x => x.trim());
        if (isEpisodeRow(parts)) {
            cur = toEpisode(parts);
            db.push(cur);
        } else if (cur) {
            cur.items.push(toItem(parts));
        }
    });
    return db;
}

window.parseGoodsData = (raw) => parseLines(
    raw,
    // 期数行：第一列以「第…期」开头，且整行最多两列。商品行 9 列，名字里含「期」也不会误判
    (p) => p.length <= 2 && /^第.*期/.test(p[0]),
    (p) => ({ episode: p[0], videoLink: p[1] && p[1].includes('http') ? p[1] : '', items: [] }),
    ([name, brand, category, rec, platform, url, image, price, comment]) => ({
        name: name || '未命名好物', brand: brand || '暂无描述', category: category || '未分类',
        rec: rec || 'UP主推荐', platform: platform || '', url: url || '', image: image || '',
        price: price || '价格待定', comment: comment || '暂无评论', videoUrl: ''
    })
);

window.parseSpecialData = (raw) => parseLines(
    raw,
    // 特别补充章节行只有一列；商品行固定四列。不再用「含特别/补充」判断，避免商品名误判
    (p) => p.length === 1,
    (p) => ({ episode: p[0], videoLink: '', items: [] }),
    ([name, brand, videoUrl, url]) => ({
        name: name || '未命名好物', brand: brand || '', videoUrl: videoUrl || '', url: url || '',
        category: '特别推荐', rec: 'UP主推荐', platform: '', image: '', price: '待定', comment: ''
    })
);

window.getPlatformText = (p) => ['未提及', '未提及平台', '无', ''].includes(p) ? '' : p;

window.formatPrice = (p) => p !== '价格待定' ? `¥ ${p}` : p;

/* href / src 只放行 http(s)、协议相对地址和站内相对路径，防止 javascript: 被执行 */
window.isSafeUrl = (url) => {
    const u = (url || '').trim();
    if (!u) return false;
    if (/^(https?:)?\/\//i.test(u)) return true;
    return !/^[a-z][\w+.-]*:/i.test(u); // 无协议前缀的相对路径
};

/* 价格拆解：纯数字 / 区间 / 多规格长文本，统一成 { num, cur, suffix, note, isNa } */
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

/* 推荐人归一：19 种写法 → 4 个状态，原文放 title 备查 */
const REC_RULES = [
    { test: /避雷|劝退|不推荐/, label: '避雷', tone: 'warn' },
    { test: /下架|缺货|无货/, label: '已下架', tone: 'gone' },
    { test: /视频评论|评论区/, label: '评论区', tone: 'fan' },
    { test: /粉丝|反馈|分享|自产/, label: '粉丝分享', tone: 'fan' },
    { test: /up|主推/, label: 'UP主推荐', tone: 'up' }
];
window.normalizeRec = (rec) => {
    const raw = (rec || '').trim();
    const hit = REC_RULES.find(r => r.test.test(raw.toLowerCase()));
    return hit ? { label: hit.label, tone: hit.tone, raw } : { label: raw || '未标注', tone: 'fan', raw };
};

window.hasComment = (c) => {
    const s = (c || '').trim();
    return s !== '' && s !== '暂无评论' && s !== '无';
};

/* 
 * 图位说明：电脑端保持原有区分，手机端统一为「未指定单品」。
 */
window.mediaNote = (item) => {
    const url = (item.url || '').trim();
    const price = window.parsePrice(item.price);
    const isMobile = window.innerWidth <= 640;

    if (isMobile) {
        // 手机端逻辑：有链接带上“有链接”提示
        if (url) {
            return { tone: 'vague', cap: '未指定具体单品', sub: '', short: '未指定单品(有链接)' };
        }
        return { tone: 'vague', cap: '未指定具体单品', sub: '', short: '未指定单品' };
    } else {
        // 电脑端逻辑：保持原本的“商品图未收录”和“未指定单品”区分
        const brand = (item.brand || '').trim();
        const named = brand !== '' && brand !== '暂无描述';
        const sub = named ? 'UP 只给到品牌方向' : 'UP 只给到品类方向';

        if (url && price.isNa) return { tone: 'vague', cap: '未指定具体单品', sub, short: '未指定单品' };
        if (url) return { tone: 'miss', cap: '商品图未收录', sub: '有链接，可进店核对', short: '图未收录' };
        if (!price.isNa) return { tone: 'miss', cap: '商品图未收录', sub: '未附购买链接', short: '图未收录' };
        return { tone: 'vague', cap: '未指定具体单品', sub, short: '未指定单品' };
    }
};

/* 图片 404：不是"没收录"，是"收录的图挂了"，说法分开 */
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

/* 名字尾部括注：抽「主名 + 尾注 + 性价比信号」，不让长括注撑破标题 */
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

/* 期数简写：第一百一十二期 → 112期，完整写法留在 title 里 */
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
window.shortEpisode = (name) => {
    const s = (name || '').trim();
    const m = s.match(/^第(.+?)期(.*)$/);
    if (!m) return s;
    const n = cnToNumber(m[1]);
    return n === null || Number.isNaN(n) ? s : `${n}期${m[2]}`;
};

window.escapeHTML = (str) => String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/* 复制：iOS 先走 Clipboard API，其它平台先走 execCommand；两套都失败才算失败 */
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

/* 高亮：先转义原文与关键词再构造正则，防止数据里的 HTML 被当成标签 */
window.highlightText = (text, keyword) => {
    const safe = window.escapeHTML(text);
    if (!keyword) return safe;
    const kw = window.escapeHTML(keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!kw) return safe;
    return safe.replace(new RegExp(`(${kw})`, 'gi'), '<span class="highlight">$1</span>');
};

// 智能中文模糊搜索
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