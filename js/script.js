document.addEventListener('DOMContentLoaded', () => {
    // ==========================================
    // 1. 数据初始化
    // ==========================================
    const database = [
        ...window.parseGoodsData(window.goodsData || ''),
        ...window.parseSpecialData(window.specialData || '')
    ];
    // 新的一期排前面：只算一次，避免每次 render 都 reverse
    const reversedDb = [...database].reverse();

    const globalStats = { categories: new Set(), platforms: {}, recs: { 'UP主推荐': 0, '粉丝分享/反馈': 0 } };
    database.forEach(ep => ep.items.forEach(item => {
        if (item.category) globalStats.categories.add(item.category);

        const tone = window.normalizeRec(item.rec).tone;
        const raw = (item.rec || '').toLowerCase();
        const isUpOrigin = raw.includes('up') || raw.includes('主推');
        if (tone === 'up' || (tone === 'gone' && isUpOrigin)) globalStats.recs['UP主推荐']++;
        else if (tone === 'fan' || tone === 'warn' || tone === 'gone') globalStats.recs['粉丝分享/反馈']++;

        let p = item.platform;
        if (p && !['无', '未提及', '未提及平台'].includes(p)) {
            if (p.includes('拼多多') || p.includes('PDD')) p = '拼多多';
            else if (p.includes('淘宝') || p.includes('天猫')) p = '淘宝/天猫';
            else if (p.includes('1688') || p.includes('阿里巴巴')) p = '1688';
            else if (p.includes('抖音')) p = '抖音';
            else if (p.includes('小红书')) p = '小红书';
            else return;
            globalStats.platforms[p] = (globalStats.platforms[p] || 0) + 1;
        }
    }));

    const allCategories = [...globalStats.categories].sort((a, b) => a.localeCompare(b, 'zh-CN'));
    const allMainEpisodes = database.filter(ep => ep.episode.includes('期'));

    // 每 10 期一组
    const episodeGroups = [];
    for (let i = 0; i < allMainEpisodes.length; i += 10) {
        const end = Math.min(i + 10, allMainEpisodes.length);
        const s = window.shortEpisode(allMainEpisodes[i].episode.replace(/\(.*?\)/g, ''));
        const e = window.shortEpisode(allMainEpisodes[end - 1].episode.replace(/\(.*?\)/g, ''));
        episodeGroups.push({ label: s === e ? s : `${s} - ${e}`, startIndex: i, endIndex: end - 1 });
    }

    // ==========================================
    // 2. 状态
    // ==========================================
    const state = {
        tab: 'main',            // 'main' | 'special'
        mode: 'episode',        // 'episode' | 'category'
        episode: 'all',
        category: 'all',
        group: 'all',
        keyword: '',
        page: 1
    };
    const PAGE_SIZE = 24;
    const isMainEpisode = (name) => name.includes('期');

    // ==========================================
    // 3. DOM
    // ==========================================
    const $ = (id) => document.getElementById(id);
    const mainTabs = $('mainTabs'), groupNavArea = $('groupNavArea'), fixedNavArea = $('fixedNavArea');
    const mainNav = $('mainNav'), cardGrid = $('cardGrid'), videoLinkArea = $('videoLinkArea');
    const searchInput = $('searchInput'), clearSearchBtn = $('clearSearchBtn');
    const paginationContainer = $('pagination'), platformStats = $('platformStats'), recStats = $('recStats');
    const resultMeta = $('resultMeta');
    const modal = $('disclaimerModal'), imgPreviewModal = $('imagePreviewModal'), previewImg = $('previewImg');
    const backToTopBtn = $('backToTop');

    // ==========================================
    // 4. 工具
    // ==========================================
    const storage = {
        get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
        set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } }
    };

    function getGroupEpisodes() {
        if (state.group === 'all') return allMainEpisodes;
        const g = episodeGroups[parseInt(state.group, 10)];
        return g ? allMainEpisodes.slice(g.startIndex, g.endIndex + 1) : allMainEpisodes;
    }
    const getTabEpisodes = () => database.filter(ep =>
        state.tab === 'main' ? isMainEpisode(ep.episode) : !isMainEpisode(ep.episode)
    );

    // 全量重渲染：大部分操作只是改 state 再调一次
    function refreshAll() {
        renderTopTabs();
        renderGroupNav();
        renderFixedBtn();
        renderNav();
        renderCards();
    }

    function resetFilters({ keepTab = false } = {}) {
        if (!keepTab) state.tab = 'main';
        Object.assign(state, { mode: 'episode', episode: 'all', category: 'all', group: 'all', keyword: '', page: 1 });
        searchInput.value = '';
        clearSearchBtn.classList.remove('show');
    }

    // ==========================================
    // 5. URL 状态同步
    // ==========================================
    function readUrlState() {
        let params;
        try { params = new URLSearchParams(location.search); } catch (e) { return; }

        if (params.has('tab')) state.tab = params.get('tab') === 'special' ? 'special' : 'main';
        if (params.has('mode')) state.mode = params.get('mode') === 'category' ? 'category' : 'episode';
        if (params.has('ep')) state.episode = params.get('ep') || 'all';
        if (params.has('cat')) state.category = params.get('cat') || 'all';
        if (params.has('group')) state.group = params.get('group') || 'all';
        const p = parseInt(params.get('page'), 10);
        if (p > 0) state.page = p;
        if (params.has('q')) {
            state.keyword = params.get('q') || '';
            searchInput.value = state.keyword;
            clearSearchBtn.classList.toggle('show', state.keyword.length > 0);
            if (state.keyword) { state.episode = 'all'; state.category = 'all'; }
        }
        // 指定具体期数时推断它所在分组，保证导航与列表一致
        if (state.episode !== 'all' && state.tab === 'main') {
            for (let i = 0; i < episodeGroups.length; i++) {
                const g = episodeGroups[i];
                if (allMainEpisodes.slice(g.startIndex, g.endIndex + 1).some(ep => ep.episode === state.episode)) {
                    state.group = i.toString();
                    break;
                }
            }
        }
    }

    let urlTimer;
    function syncUrl() {
        clearTimeout(urlTimer);
        urlTimer = setTimeout(() => {
            try {
                const p = new URLSearchParams();
                if (state.tab !== 'main') p.set('tab', state.tab);
                if (state.mode !== 'episode') p.set('mode', state.mode);
                if (state.episode !== 'all') p.set('ep', state.episode);
                if (state.category !== 'all') p.set('cat', state.category);
                if (state.group !== 'all') p.set('group', state.group);
                if (state.page > 1) p.set('page', String(state.page));
                if (state.keyword) p.set('q', state.keyword);
                const qs = p.toString();
                history.replaceState(null, '', qs ? `${location.pathname}?${qs}` : location.pathname);
            } catch (e) { /* file:// 忽略 */ }
        }, 120);
    }

    // ==========================================
    // 6. 渲染：统计栏 / Tab / 下拉 / 模式按钮 / 导航
    // ==========================================
    function renderPlatformStats() {
        const icons = {
            '拼多多': 'images/icons/pinduoduo.png', '淘宝/天猫': 'images/icons/taobao.png',
            '1688': 'images/icons/1688.png', '抖音': 'images/icons/douyin.png', '小红书': 'images/icons/xiaohongshu.png'
        };
        const labels = { '拼多多': '拼多多', '淘宝/天猫': '淘宝', '1688': '1688', '抖音': '抖音', '小红书': '小红书' };
        const sorted = Object.keys(globalStats.platforms).sort((a, b) => globalStats.platforms[b] - globalStats.platforms[a]);
        platformStats.innerHTML = sorted.filter(p => icons[p]).map(p =>
            `<div class="stat-item" title="${p}：${globalStats.platforms[p]} 件">
                <img src="${icons[p]}" alt="" loading="lazy" onerror="this.remove()">
                <span class="stat-name">${labels[p]}</span>
                <span class="stat-num">${globalStats.platforms[p]}</span>
            </div>`
        ).join('');
    }

    function renderRecStats() {
        const r = globalStats.recs;
        recStats.innerHTML =
            (r['UP主推荐'] > 0 ? `<div class="rec-badge">UP主推荐 <b>${r['UP主推荐']}</b></div>` : '') +
            (r['粉丝分享/反馈'] > 0 ? `<div class="rec-badge">粉丝分享/反馈 <b>${r['粉丝分享/反馈']}</b></div>` : '');
    }

    function renderTopTabs() {
        mainTabs.innerHTML = `
            <button class="${state.tab === 'main' ? 'active' : ''}" data-tab="main">正片期数</button>
            <button class="${state.tab === 'special' ? 'active' : ''}" data-tab="special">特别补充</button>`;
    }

    function renderGroupNav() {
        if (state.tab !== 'main' || state.mode !== 'episode' || episodeGroups.length <= 1) {
            groupNavArea.style.display = 'none';
            groupNavArea.innerHTML = '';
            return;
        }
        groupNavArea.style.display = 'flex';
        const opts = episodeGroups.map((g, i) =>
            `<option value="${i}" ${state.group === String(i) ? 'selected' : ''}>${g.label}</option>`
        ).reverse().join('');
        groupNavArea.innerHTML = `
            <div class="group-nav-wrapper">
                <select id="groupSelect" class="group-select">
                    <option value="all" ${state.group === 'all' ? 'selected' : ''}>全部期数</option>
                    ${opts}
                </select>
            </div>`;
        $('groupSelect').addEventListener('change', (e) => {
            // 换组后原来选中的期数可能不在新组里，统一回到「本组全部」，并且必须重绘卡片
            Object.assign(state, { group: e.target.value, episode: 'all', category: 'all', page: 1 });
            renderNav();
            renderCards();
        });
    }

    function renderFixedBtn() {
        const label = state.mode === 'episode' ? '按期数' : '按分类';
        const next = state.mode === 'episode' ? '按分类' : '按期数';
        fixedNavArea.innerHTML =
            `<button id="toggleModeBtn" class="mode-toggle" title="切换到${next}浏览" aria-label="当前${label}浏览，点击切换到${next}">${window.icons.arrow}<span>${label}</span></button>`;
    }

    function renderNav() {
        const tabEpisodes = getTabEpisodes();
        const tabItems = tabEpisodes.flatMap(ep => ep.items);
        const chip = (val, label, count, active, title) =>
            `<button class="btn-base ${active ? 'active' : ''}" data-val="${val}" title="${title || label}">${label} <span class="nav-count">(${count})</span></button>`;

        let html = '';
        if (state.mode === 'episode') {
            if (state.tab === 'main') {
                const eps = [...getGroupEpisodes()].reverse();
                const total = eps.reduce((s, e) => s + e.items.length, 0);
                html += chip('all', state.group === 'all' ? '全部期数' : '本组全部', total, state.episode === 'all');
                eps.forEach(ep => {
                    html += chip(ep.episode, window.shortEpisode(ep.episode), ep.items.length, state.episode === ep.episode, ep.episode);
                });
            } else {
                const total = tabEpisodes.reduce((s, e) => s + e.items.length, 0);
                html += chip('all', '全部', total, state.episode === 'all');
                if (tabEpisodes.length > 1) tabEpisodes.forEach(ep => {
                    html += chip(ep.episode, window.shortEpisode(ep.episode), ep.items.length, state.episode === ep.episode, ep.episode);
                });
            }
        } else {
            const items = state.episode === 'all' ? tabItems : (tabEpisodes.find(e => e.episode === state.episode)?.items || []);
            html += chip('all', '全部分类', items.length, state.category === 'all');
            allCategories.forEach(cat => {
                const n = items.filter(i => i.category === cat).length;
                if (n > 0) html += chip(cat, cat, n, state.category === cat);
            });
        }
        mainNav.innerHTML = html;
    }

    // ==========================================
    // 7. 渲染：卡片
    // ==========================================
    function renderCards() {
        const matched = [];
        const source = (state.tab === 'special' && !state.keyword) ? database : reversedDb;
        const groupSet = (state.tab === 'main' && state.episode === 'all' && state.group !== 'all')
            ? new Set(getGroupEpisodes().map(e => e.episode)) : null;

        source.forEach(ep => {
            if (!state.keyword) {
                if (state.tab === 'main' && !isMainEpisode(ep.episode)) return;
                if (state.tab === 'special' && isMainEpisode(ep.episode)) return;
                if (state.episode !== 'all' && ep.episode !== state.episode) return;
                if (groupSet && !groupSet.has(ep.episode)) return;
            }
            ep.items.forEach(item => {
                const matchCat = state.keyword || state.category === 'all' || item.category === state.category;
                // 搜索扩到分类与平台：搜「收纳」「拼多多」也能命中
                const matchSearch = !state.keyword
                    || window.fuzzyMatch(item.name, state.keyword)
                    || window.fuzzyMatch(item.brand, state.keyword)
                    || window.fuzzyMatch(item.comment, state.keyword)
                    || window.fuzzyMatch(item.category, state.keyword)
                    || window.fuzzyMatch(item.platform, state.keyword);
                if (matchCat && matchSearch) matched.push({ ...item, episodeTag: ep.episode });
            });
        });

        renderVideoLink();
        const totalPages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
        state.page = Math.min(Math.max(1, state.page), totalPages);
        renderResultMeta(matched.length, totalPages);

        if (!matched.length) {
            cardGrid.innerHTML = `<div class="empty-state">
                <p>没有找到相关好物，换个关键词试试</p>
                <button class="es-reset" data-reset="1">清空搜索与筛选</button>
            </div>`;
            paginationContainer.innerHTML = '';
            syncUrl();
            return;
        }

        const start = (state.page - 1) * PAGE_SIZE;
        const pageItems = matched.slice(start, start + PAGE_SIZE);
        const isSpecialList = state.tab === 'special' && !state.keyword;
        cardGrid.innerHTML = isSpecialList ? renderSpecialList(pageItems, start) : pageItems.map(renderCard).join('');
        renderPagination(totalPages);
        syncUrl();
    }

    function renderVideoLink() {
        if (state.episode === 'all' || state.keyword) {
            if (state.tab === 'main' || state.keyword) {
                videoLinkArea.innerHTML =
                    `<span class="note">视频传送门</span> B站博主 <a href="https://space.bilibili.com/1787334500" target="_blank" rel="noopener">${window.icons.bili} 逛拼多多的品检员</a> <span class="note note-last">《好物整理合集》</span>`;
            } else {
                videoLinkArea.innerHTML =
                    `<span class="note">推荐列表</span> <span class="em">特别补充</span> <span class="note">（UP主单独列出）</span>`;
            }
            return;
        }
        const ep = database.find(x => x.episode === state.episode);
        if (ep?.videoLink && window.isSafeUrl(ep.videoLink)) {
            videoLinkArea.innerHTML =
                `<span class="note">视频传送门</span> <a href="${ep.videoLink}" target="_blank" rel="noopener">${window.icons.bili} <span>${window.shortEpisode(state.episode)} 视频传送门</span></a>`;
        } else {
            videoLinkArea.innerHTML =
                `<span class="note">推荐列表</span> <span class="em">${window.escapeHTML(state.episode)}</span> <span class="note">（无对应视频）</span>`;
        }
    }

    function renderSpecialList(items, startIndex) {
        let html = '<div class="special-list-wrapper">';
        items.forEach((item, idx) => {
            const serial = String(startIndex + idx + 1).padStart(2, '0');
            const desc = item.brand ? `<div class="special-desc">${window.highlightText(item.brand, state.keyword)}</div>` : '';
            const hasVideo = item.videoUrl && window.isSafeUrl(item.videoUrl);
            const hasUrl = item.url && window.isSafeUrl(item.url);
            let btns = '<div class="special-btn-group">';
            if (hasVideo) btns += `<a href="${item.videoUrl}" target="_blank" rel="noopener noreferrer" class="special-link-btn video-btn">${window.icons.bili} 看视频</a>`;
            if (hasUrl) btns += `<a href="${item.url}" target="_blank" rel="noopener noreferrer" class="special-link-btn">${window.icons.link} 前往购买</a>`;
            if (!hasVideo && !hasUrl) btns += '<span class="special-no-link">暂无相关链接</span>';
            btns += '</div>';
            html += `<div class="special-item">
                <span class="special-idx" aria-hidden="true">${serial}</span>
                <div class="special-item-info">
                    <div class="special-title">${window.highlightText(item.name, state.keyword)}</div>
                    ${desc}
                </div>
                ${btns}
            </div>`;
        });
        return html + '</div>';
    }

    function renderCard(item) {
        const isSpecial = item.category === '特别推荐';
        const price = window.parsePrice(item.price);
        const rec = window.normalizeRec(item.rec);
        const hasImg = item.image && window.isSafeUrl(item.image);
        const title = window.splitTitle(item.name);
        const safeUrl = window.isSafeUrl(item.url) ? item.url : '';

        // 特别补充条目在搜索里走卡片时，别套用「未指定单品」，单独给说明
        const media = isSpecial
            ? { tone: 'vague', cap: 'UP主特别补充', sub: '见视频或购买链接', short: '特别补充' }
            : window.mediaNote(item);

        const linkHTML = safeUrl
            ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="card-link">${window.icons.link}去看看</a>`
            : `<span class="card-link disabled">暂无链接</span>`;

        const episodeTag = (state.episode === 'all' || state.keyword)
            ? `<button class="tag episode btn-episode" data-episode="${item.episodeTag}" title="切换到 ${item.episodeTag}">${window.shortEpisode(item.episodeTag)}</button>`
            : '';

        const priceHTML = isSpecial
            ? `<div class="card-price is-na">见链接</div>`
            : price.isNa
                ? `<div class="card-price is-na">${price.text}</div>`
                : `<div class="card-price"><span class="cur">${price.cur}</span>${price.num}${price.suffix ? `<span class="from">${price.suffix}</span>` : ''}</div>`;

        const priceNote = !isSpecial && price.note && price.note !== '无指定产品' ? price.note : '';
        const hasBrand = item.brand && item.brand !== '暂无描述';
        const brandCopy = window.escapeHTML(item.brand || '');

        const platformHTML = isSpecial
            ? `<span class="card-platform">UP主特别补充</span>`
            : (window.getPlatformText(item.platform)
                ? `<span class="card-platform">${window.getPlatformText(item.platform)}</span>`
                : `<span class="card-platform">平台未标注</span>`);

        return `
            <article class="card${hasImg ? '' : ' no-media'}">
                <div class="card-media">
                    ${item.platform && item.platform.includes('1688') ? '<div class="source-badge">源头厂家</div>' : ''}
                    <div class="img-placeholder">
                        <span class="ph-icon ph-icon--${media.tone}" aria-hidden="true"></span>
                        <span class="ph-cap">${media.cap}</span>
                        <span class="ph-sub">${media.sub}</span>
                    </div>
                    ${hasImg ? `<img src="${item.image}" alt="${window.escapeHTML(item.name)}" loading="lazy" decoding="async" class="preview-trigger" tabindex="0" role="button" aria-label="查看大图" onerror="window.onImgError(this)">` : ''}
                </div>
                <div class="card-content">
                    <div class="card-tags">
                        <span class="tag category">${window.escapeHTML(item.category)}</span>
                        ${episodeTag}
                        <span class="tag rec rec-${rec.tone}" title="${window.escapeHTML(rec.raw)}">${rec.label}</span>
                        ${title.value ? `<span class="tag value value-${title.value.tone}">${title.value.label}</span>` : ''}
                        <span class="tag media-note media-${media.tone}" title="${window.escapeHTML(media.cap)}：${window.escapeHTML(media.sub)}">${media.short}</span>
                    </div>
                    <div class="card-title-row">
                        <h3 class="card-title">${window.highlightText(title.title, state.keyword)}${title.note ? `<span class="title-note">${window.escapeHTML(title.note)}</span>` : ''}</h3>
                        ${priceHTML}
                    </div>
                    ${priceNote ? `<div class="card-price-note">${priceNote}</div>` : ''}
                    ${hasBrand ? `<div class="card-desc"><span class="desc-body">${isSpecial ? '' : '品牌 '}<span class="brand-text">${window.highlightText(item.brand, state.keyword)}</span></span><button type="button" class="copy-btn" data-copy="${brandCopy}" aria-label="复制品牌名" title="复制品牌名：${brandCopy}">${window.icons.copy}</button></div>` : ''}
                    ${window.hasComment(item.comment) ? `<div class="card-comment"><span class="cmt-label">视频评论</span>${window.highlightText(item.comment, state.keyword)}</div>` : ''}
                    <div class="card-footer">
                        ${platformHTML}
                        ${linkHTML}
                    </div>
                </div>
            </article>`;
    }

    function renderResultMeta(total, totalPages) {
        const scope = state.keyword ? '全站'
            : state.episode !== 'all' ? window.shortEpisode(state.episode)
            : state.category !== 'all' ? state.category
            : state.tab === 'main' ? (state.group !== 'all' ? '本组' : '全部期数')
            : '特别补充';
        const modeLabel = state.keyword ? `搜索「${state.keyword}」`
            : state.tab === 'special' ? '补充清单'
            : state.mode === 'episode' ? '按期数' : '按分类';

        resultMeta.innerHTML = `
            <div class="rm-count">共 <b>${total}</b> 件 <span class="rm-sep">·</span> <span class="rm-mode">${modeLabel} / ${scope}</span></div>
            <div class="rm-page">${totalPages > 1 ? `第 <b>${state.page}</b> / ${totalPages} 页` : ''}</div>`;
    }

    function renderPagination(totalPages) {
        if (totalPages <= 1) { paginationContainer.innerHTML = ''; return; }
        let html = `<button class="page-btn" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''} aria-label="上一页"><span class="pg-ar">‹</span><span class="pg-txt">上一页</span></button>`;
        let startPage = Math.max(1, state.page - 2);
        let endPage = Math.min(totalPages, state.page + 2);
        if (startPage > 1) {
            html += `<button class="page-btn" data-page="1">1</button>`;
            if (startPage > 2) html += '<span class="page-ellipsis">...</span>';
        }
        for (let i = startPage; i <= endPage; i++) {
            html += `<button class="page-btn ${i === state.page ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) html += '<span class="page-ellipsis">...</span>';
            html += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
        }
        html += `<button class="page-btn" data-page="${state.page + 1}" ${state.page === totalPages ? 'disabled' : ''} aria-label="下一页"><span class="pg-txt">下一页</span><span class="pg-ar">›</span></button>`;
        paginationContainer.innerHTML = html;
    }

    // ==========================================
    // 8. 弹窗（含焦点陷阱）
    // ==========================================
    let lastFocused = null;

    function focusables(root) {
        return [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
            .filter(el => !el.disabled && el.offsetParent !== null);
    }

    function showModal(el) {
        lastFocused = document.activeElement;
        el.classList.add('show');
        setTimeout(() => focusables(el)[0]?.focus(), 30);
    }

    function hideModal(el) {
        el.classList.remove('show');
        try { lastFocused?.focus(); } catch (e) { /* 忽略 */ }
        lastFocused = null;
    }

    function openPreview(src) {
        previewImg.src = src;
        showModal(imgPreviewModal);
    }

    function closePreview() {
        hideModal(imgPreviewModal);
        setTimeout(() => { previewImg.src = ''; }, 300);
    }

    // ==========================================
    // 9. 事件
    // ==========================================
    mainTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || btn.classList.contains('active')) return;
        state.tab = btn.dataset.tab;
        resetFilters({ keepTab: true });
        refreshAll();
        mainNav.scrollTo({ left: 0, behavior: 'smooth' });
    });

    fixedNavArea.addEventListener('click', (e) => {
        if (e.target.closest('#toggleModeBtn')) {
            state.mode = state.mode === 'episode' ? 'category' : 'episode';
            Object.assign(state, { episode: 'all', category: 'all', page: 1 });
            refreshAll();
            mainNav.scrollTo({ left: 0, behavior: 'smooth' });
        }
    });

    // 导航拖动：距离阈值避免松手误触 chip
    let isDown = false, startX = 0, scrollLeft = 0, dragMoved = false, suppressClick = false;
    mainNav.addEventListener('mousedown', (e) => {
        isDown = true; dragMoved = false; suppressClick = false;
        mainNav.style.cursor = 'grabbing';
        startX = e.pageX - mainNav.offsetLeft;
        scrollLeft = mainNav.scrollLeft;
    });
    mainNav.addEventListener('mouseleave', () => { isDown = false; mainNav.style.cursor = 'grab'; });
    mainNav.addEventListener('mouseup', () => {
        isDown = false; mainNav.style.cursor = 'grab';
        suppressClick = dragMoved; dragMoved = false;
    });
    mainNav.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        const dx = e.pageX - mainNav.offsetLeft - startX;
        if (Math.abs(dx) > 6) dragMoved = true;
        if (dragMoved) { e.preventDefault(); mainNav.scrollLeft = scrollLeft - dx * 2; }
    });
    mainNav.addEventListener('click', (e) => {
        if (suppressClick) { suppressClick = false; return; }
        const btn = e.target.closest('button[data-val]');
        if (!btn) return;
        const val = btn.dataset.val;
        if (state.mode === 'episode') { state.episode = val; state.category = 'all'; }
        else { state.category = val; state.episode = 'all'; }
        state.page = 1;
        renderNav();
        renderCards();
    });

    cardGrid.addEventListener('click', (e) => {
        if (e.target.closest('.es-reset')) {
            resetFilters();
            refreshAll();
            return;
        }
        const epBtn = e.target.closest('.btn-episode');
        if (epBtn) {
            const targetEp = epBtn.dataset.episode;
            const isMain = isMainEpisode(targetEp);
            state.tab = isMain ? 'main' : 'special';
            Object.assign(state, { mode: 'episode', episode: targetEp, category: 'all', keyword: '', page: 1, group: 'all' });
            searchInput.value = '';
            clearSearchBtn.classList.remove('show');
            if (isMain) {
                for (let i = 0; i < episodeGroups.length; i++) {
                    const g = episodeGroups[i];
                    if (allMainEpisodes.slice(g.startIndex, g.endIndex + 1).some(ep => ep.episode === targetEp)) {
                        state.group = i.toString();
                        break;
                    }
                }
            }
            refreshAll();
            setTimeout(() => {
                const active = mainNav.querySelector('.active');
                if (active) mainNav.scrollTo({ left: active.offsetLeft - mainNav.clientWidth / 2 + active.clientWidth / 2, behavior: 'smooth' });
            }, 50);
            return;
        }
        const img = e.target.closest('img.preview-trigger');
        if (img) openPreview(img.src);
    });

    cardGrid.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const img = e.target.closest('img.preview-trigger');
        if (!img) return;
        e.preventDefault();
        openPreview(img.src);
    });

    // 复制回执
    let toastTimer;
    function showToast(msg) {
        let el = document.getElementById('appToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'appToast';
            el.className = 'toast';
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
    }
    cardGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.copy-btn');
        if (!btn) return;
        e.preventDefault();
        const text = btn.dataset.copy || '';
        if (!text) return;
        window.copyText(text).then(() => {
            btn.classList.add('is-done');
            btn.innerHTML = window.icons.check;
            clearTimeout(btn._tt);
            btn._tt = setTimeout(() => { btn.classList.remove('is-done'); btn.innerHTML = window.icons.copy; }, 1500);
            showToast(`已复制：${text.length > 14 ? text.slice(0, 14) + '…' : text}`);
        }).catch(() => showToast('复制失败，可长按品牌名手动选择'));
    });

    paginationContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.page-btn');
        if (!btn || btn.disabled || btn.classList.contains('active')) return;
        const p = parseInt(btn.dataset.page, 10);
        if (isNaN(p)) return;
        state.page = p;
        renderCards();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    let searchTimer;
    searchInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        clearSearchBtn.classList.toggle('show', val.length > 0);
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            state.keyword = val;
            if (val && (state.episode !== 'all' || state.category !== 'all')) {
                state.episode = 'all'; state.category = 'all';
                renderNav();
            }
            state.page = 1;
            renderCards();
        }, 300);
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearSearchBtn.classList.remove('show');
        state.keyword = '';
        state.page = 1;
        renderCards();
        searchInput.focus();
    });

    $('closePreviewBtn').addEventListener('click', closePreview);
    imgPreviewModal.addEventListener('click', (e) => { if (e.target === imgPreviewModal) closePreview(); });

    window.addEventListener('scroll', () => backToTopBtn.classList.toggle('show', window.scrollY > 300));
    const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    backToTopBtn.addEventListener('click', toTop);
    backToTopBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toTop(); }
    });

    const closeModal = () => hideModal(modal);
    if (storage.get('hasReadDisclaimer') !== 'true') setTimeout(() => showModal(modal), 300);
    $('openDisclaimerBtn').addEventListener('click', () => showModal(modal));
    $('closeModalBtn').addEventListener('click', closeModal);
    $('confirmModalBtn').addEventListener('click', () => {
        hideModal(modal);
        storage.set('hasReadDisclaimer', 'true');
    });
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    $('footDisclaimerBtn')?.addEventListener('click', () => showModal(modal));

    // 弹窗打开时锁住背景滚动
    const syncLock = () => document.body.classList.toggle('modal-open',
        modal.classList.contains('show') || imgPreviewModal.classList.contains('show'));
    [modal, imgPreviewModal].forEach(el =>
        new MutationObserver(syncLock).observe(el, { attributes: true, attributeFilter: ['class'] }));

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (imgPreviewModal.classList.contains('show')) closePreview();
            else if (modal.classList.contains('show')) closeModal();
            return;
        }
        if (e.key === 'Tab') {
            const open = [modal, imgPreviewModal].find(m => m.classList.contains('show'));
            if (!open) return;
            const f = focusables(open);
            if (!f.length) return;
            const first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });

    // 页脚：总量与期数
    const footCount = $('footCount');
    if (footCount) {
        const items = allMainEpisodes.reduce((s, ep) => s + ep.items.length, 0);
        footCount.textContent = `共 ${items} 件 · ${allMainEpisodes.length} 期`;
    }

    // ==========================================
    // 10. 启动
    // ==========================================
    readUrlState();
    renderPlatformStats();
    renderRecStats();
    refreshAll();
});