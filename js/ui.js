// ==========================================
// 视图渲染与弹窗控制
// ==========================================
window.UI = (function () {
    const $ = (id) => document.getElementById(id);
    const mainTabs = $('mainTabs'), groupNavArea = $('groupNavArea'), fixedNavArea = $('fixedNavArea');
    const mainNav = $('mainNav'), cardGrid = $('cardGrid'), videoLinkArea = $('videoLinkArea');
    const paginationContainer = $('pagination'), platformStats = $('platformStats'), recStats = $('recStats');
    const resultMeta = $('resultMeta');
    const modal = $('disclaimerModal'), imgPreviewModal = $('imagePreviewModal'), previewImg = $('previewImg');
    const navWrapper = document.querySelector('.nav-wrapper');

    const PAGE_SIZE = 24;

    function renderPlatformStats() {
        const icons = {
            '拼多多': 'images/icons/pinduoduo.png', '淘宝/天猫': 'images/icons/taobao.png',
            '1688': 'images/icons/1688.png', '抖音': 'images/icons/douyin.png', '小红书': 'images/icons/xiaohongshu.png'
        };
        const labels = { '拼多多': '拼多多', '淘宝/天猫': '淘宝', '1688': '1688', '抖音': '抖音', '小红书': '小红书' };
        const sorted = Object.keys(window.App.globalStats.platforms).sort((a, b) => window.App.globalStats.platforms[b] - window.App.globalStats.platforms[a]);
        platformStats.innerHTML = sorted.filter(p => icons[p]).map(p =>
            `<div class="stat-item" title="${p}：${window.App.globalStats.platforms[p]} 件">
                <img src="${icons[p]}" alt="" loading="lazy" onerror="this.remove()">
                <span class="stat-name">${labels[p]}</span>
                <span class="stat-num">${window.App.globalStats.platforms[p]}</span>
            </div>`
        ).join('');
    }

    function renderRecStats() {
        const r = window.App.globalStats.recs;
        recStats.innerHTML =
            (r['UP主推荐'] > 0 ? `<div class="rec-badge">UP主推荐 <b>${r['UP主推荐']}</b></div>` : '') +
            (r['粉丝分享/反馈'] > 0 ? `<div class="rec-badge">粉丝分享/反馈 <b>${r['粉丝分享/反馈']}</b></div>` : '');
    }

    function renderTopTabs() {
        const btns = mainTabs.querySelectorAll('button');
        if (btns.length === 2) {
            btns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.tab === window.App.state.tab);
            });
        } else {
            mainTabs.innerHTML = `
                <button data-tab="main">线上分享</button>
                <button data-tab="special">特别补充</button>`;
            renderTopTabs();
        }
    }

    function renderGroupNav() {
        const { tab, mode, group } = window.App.state;
        if (tab !== 'main' || mode !== 'episode' || window.App.episodeGroups.length <= 1) {
            groupNavArea.style.display = 'none';
            groupNavArea.innerHTML = '';
            return;
        }
        groupNavArea.style.display = 'flex';
        const opts = window.App.episodeGroups.map((g, i) =>
            `<option value="${i}" ${group === String(i) ? 'selected' : ''}>${g.label}</option>`
        ).reverse().join('');
        groupNavArea.innerHTML = `
            <div class="group-nav-wrapper">
                <select id="groupSelect" class="group-select">
                    <option value="all" ${group === 'all' ? 'selected' : ''}>全部期数</option>
                    ${opts}
                </select>
            </div>`;
    }

    function renderFixedBtn() {
        if (window.App.state.tab !== 'main') {
            fixedNavArea.innerHTML = '';
            return;
        }
        const label = window.App.state.mode === 'episode' ? '按期数' : '按分类';
        const next = window.App.state.mode === 'episode' ? '按分类' : '按期数';
        fixedNavArea.innerHTML =
            `<button id="toggleModeBtn" class="mode-toggle" title="切换到${next}浏览" aria-label="当前${label}浏览，点击切换到${next}">${window.icons.arrow}<span>${label}</span></button>`;
    }

    function renderNav() {
        const state = window.App.state;
        
        if (state.tab !== 'main') {
            if (navWrapper) navWrapper.style.display = 'none';
            mainNav.innerHTML = '';
            return;
        }
        if (navWrapper) navWrapper.style.display = 'flex';

        const tabEpisodes = window.App.getTabEpisodes();
        const tabItems = tabEpisodes.flatMap(ep => ep.items);
        const chip = (val, label, count, active, title) =>
            `<button class="btn-base ${active ? 'active' : ''}" data-val="${val}" title="${title || label}">${label} <span class="nav-count">(${count})</span></button>`;

        let html = '';
        if (state.mode === 'episode') {
            const eps = [...window.App.getGroupEpisodes()].reverse(); // 新的在前
            const total = eps.reduce((s, e) => s + e.items.length, 0);
            html += chip('all', state.group === 'all' ? '全部期数' : '本组全部', total, state.episode === 'all');
            eps.forEach(ep => {
                html += chip(ep.episode, window.shortEpisode(ep.episode), ep.items.length, state.episode === ep.episode, ep.episode);
            });
        } else {
            const items = state.episode === 'all' ? tabItems : (tabEpisodes.find(e => e.episode === state.episode)?.items || []);
            html += chip('all', '全部分类', items.length, state.category === 'all');
            window.App.allCategories.forEach(cat => {
                const n = items.filter(i => i.category === cat).length;
                if (n > 0) html += chip(cat, cat, n, state.category === cat);
            });
        }
        mainNav.innerHTML = html;
    }

    function renderCards() {
        const state = window.App.state;
        let matched = [];
        
        // 线上分享始终用倒序列表（最新的期数在前）
        const source = (state.tab !== 'main' && !state.keyword) ? window.App.database : window.App.reversedDb;
        const groupSet = (state.tab === 'main' && state.episode === 'all' && state.group !== 'all')
            ? new Set(window.App.getGroupEpisodes().map(e => e.episode)) : null;

        source.forEach(ep => {
            if (!state.keyword) {
                if (state.tab === 'main' && ep.type !== 'main') return;
                if (state.tab === 'special' && ep.type !== 'special') return;
                if (state.episode !== 'all' && ep.episode !== state.episode) return;
                if (groupSet && !groupSet.has(ep.episode)) return;
            }
            ep.items.forEach(item => {
                const matchCat = state.keyword || state.category === 'all' || item.category === state.category;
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
            window.App.syncUrl();
            return;
        }

        const start = (state.page - 1) * PAGE_SIZE;
        const pageItems = matched.slice(start, start + PAGE_SIZE);
        const isSpecialList = state.tab === 'special' && !state.keyword;
        cardGrid.innerHTML = isSpecialList ? renderSpecialList(pageItems, start) : pageItems.map(renderCard).join('');
        renderPagination(totalPages);
        window.App.syncUrl();
    }

    function renderVideoLink() {
        const state = window.App.state;
        if (state.episode === 'all' || state.keyword) {
            if (state.tab === 'main' || state.keyword) {
                videoLinkArea.innerHTML = `<span class="note">视频传送门</span> B站博主 <a href="https://space.bilibili.com/1787334500" target="_blank" rel="noopener">${window.icons.bili} 逛拼多多的品检员</a> <span class="note note-last">《好物整理合集》</span>`;
            } else {
                videoLinkArea.innerHTML = `<span class="note">推荐列表</span> <span class="em">特别补充</span> <span class="note">（UP主单独列出）</span>`;
            }
            return;
        }
        const ep = window.App.database.find(x => x.episode === state.episode);
        if (ep?.videoLink && window.isSafeUrl(ep.videoLink)) {
            videoLinkArea.innerHTML = `<span class="note">视频传送门</span> <a href="${ep.videoLink}" target="_blank" rel="noopener">${window.icons.bili} <span>${window.shortEpisode(state.episode)} 视频传送门</span></a>`;
        } else {
            videoLinkArea.innerHTML = `<span class="note">推荐列表</span> <span class="em">${window.escapeHTML(state.episode)}</span> <span class="note">（无对应视频）</span>`;
        }
    }

    function renderSpecialList(items, startIndex) {
        let html = '<div class="special-list-wrapper">';
        items.forEach((item, idx) => {
            const serial = String(startIndex + idx + 1).padStart(2, '0');
            const desc = item.brand ? `<div class="special-desc">${window.highlightText(item.brand, window.App.state.keyword)}</div>` : '';
            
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
                    <div class="special-title">${window.highlightText(item.name, window.App.state.keyword)}</div>
                    ${desc}
                </div>
                ${btns}
            </div>`;
        });
        return html + '</div>';
    }

    function renderCard(item) {
        const state = window.App.state;
        const isSpecial = item.category === '特别推荐';
        const price = window.parsePrice(item.price);
        const rec = window.normalizeRec(item.rec);
        const hasImg = item.image && window.isSafeUrl(item.image);
        const title = window.splitTitle(item.name);
        
        const safeUrl = window.isSafeUrl(item.url) ? item.url : (window.isSafeUrl(item.videoUrl) ? item.videoUrl : '');
        const linkLabel = item.url ? '去看看' : (item.videoUrl ? '看视频' : '暂无链接');
        const linkIcon = item.url ? window.icons.link : (item.videoUrl ? window.icons.bili : window.icons.link);
        const linkHTML = safeUrl 
            ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="card-link">${linkIcon}${linkLabel}</a>` 
            : `<span class="card-link disabled">暂无链接</span>`;

        const media = isSpecial ? { tone: 'vague', cap: item.category, sub: '见视频', short: item.category } : window.mediaNote(item);
        const episodeTag = (state.episode === 'all' || state.keyword) ? `<button class="tag episode btn-episode" data-episode="${item.episodeTag}" title="切换到 ${item.episodeTag}">${window.shortEpisode(item.episodeTag)}</button>` : '';
        const priceHTML = isSpecial ? `<div class="card-price is-na">见链接</div>` : price.isNa ? `<div class="card-price is-na">${price.text}</div>` : `<div class="card-price"><span class="cur">${price.cur}</span>${price.num}${price.suffix ? `<span class="from">${price.suffix}</span>` : ''}</div>`;
        const priceNote = !isSpecial && price.note && price.note !== '无指定产品' ? price.note : '';
        const hasBrand = item.brand && item.brand !== '暂无描述';
        const brandCopy = window.escapeHTML(item.brand || '');
        const platformHTML = isSpecial ? `<span class="card-platform">${item.category}</span>` : (window.getPlatformText(item.platform) ? `<span class="card-platform">${window.getPlatformText(item.platform)}</span>` : `<span class="card-platform">平台未标注</span>`);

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
        const state = window.App.state;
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
        const state = window.App.state;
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

    function refreshAll() {
        renderTopTabs();
        renderGroupNav();
        renderFixedBtn();
        renderNav();
        renderCards();
    }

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
        try { lastFocused?.focus(); } catch (e) { }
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

    return {
        refreshAll, renderPlatformStats, renderRecStats, renderTopTabs, renderGroupNav, renderFixedBtn, renderNav, renderCards,
        showModal, hideModal, openPreview, closePreview, showToast,
        modal, imgPreviewModal
    };
})();