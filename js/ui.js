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

    /* 统计条不只是数字：点一下就只看这个平台，再点一次取消 */
    function renderPlatformStats() {
        const stats = window.App.globalStats.platforms;
        const active = window.App.state.platform;
        platformStats.innerHTML = window.PLATFORMS
            .filter(p => stats[p.key] > 0)
            .sort((a, b) => stats[b.key] - stats[a.key])
            .map(p => `<button type="button" class="stat-item${active === p.key ? ' is-active' : ''}"
                data-platform="${p.key}" aria-pressed="${active === p.key}"
                title="${active === p.key ? '取消筛选' : '只看'}${p.label}（${stats[p.key]} 件）">
                <img src="${p.icon}" alt="" loading="lazy" onerror="this.remove()">
                <span class="stat-name">${p.label}</span>
                <span class="stat-num">${stats[p.key]}</span>
            </button>`).join('');
    }

    function renderRecStats() {
        const r = window.App.globalStats.recs;
        const active = window.App.state.rec;
        const badge = (key, label, n) => n > 0
            ? `<button type="button" class="rec-badge${active === key ? ' is-active' : ''}"
                data-rec="${key}" aria-pressed="${active === key}"
                title="${active === key ? '取消筛选' : '只看'}${label}（${n} 件）">${label} <b>${n}</b></button>`
            : '';
        recStats.innerHTML = badge('up', 'UP主推荐', r.up) + badge('fan', '粉丝分享/反馈', r.fan);
    }

    function renderTopTabs() {
        if (!mainTabs.querySelector('button')) {
            mainTabs.innerHTML = `<button data-tab="main">线上分享</button><button data-tab="special">特别补充</button>`;
        }
        mainTabs.querySelectorAll('button').forEach(btn =>
            btn.classList.toggle('active', btn.dataset.tab === window.App.state.tab));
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

    /* 期数条能塞多少塞多少——桌面一行放得下整组 10 期就不折叠，也不出「展开」；
       只有真的放不下（比如「全部期数」121 期）才折，折到几项按实测宽度回推，
       不设固定上限，所以宽屏多露、窄屏自动少露 */
    function renderNav() {
        const state = window.App.state;
        const scrollWrap = mainNav.parentElement;

        if (state.tab !== 'main') {
            if (navWrapper) navWrapper.style.display = 'none';
            mainNav.innerHTML = '';
            mainNav.classList.remove('is-open');
            if (scrollWrap) scrollWrap.classList.remove('is-open');
            return;
        }
        if (navWrapper) navWrapper.style.display = 'flex';

        const tabEpisodes = window.App.getTabEpisodes();
        const tabItems = tabEpisodes.flatMap(ep => ep.items);
        const chips = [];
        const add = (val, label, count, active, title) =>
            chips.push({ val, label, count, active, title: title || label });

        if (state.mode === 'episode') {
            const eps = [...window.App.getGroupEpisodes()].reverse(); // 新的在前
            const total = eps.reduce((s, e) => s + e.items.length, 0);
            add('all', state.group === 'all' ? '全部期数' : '本组全部', total, state.episode === 'all');
            eps.forEach(ep => {
                add(ep.episode, window.shortEpisode(ep.episode), ep.items.length, state.episode === ep.episode, ep.episode);
            });
        } else {
            const items = state.episode === 'all' ? tabItems : (tabEpisodes.find(e => e.episode === state.episode)?.items || []);
            add('all', '全部分类', items.length, state.category === 'all');
            window.App.allCategories.forEach(cat => {
                const n = items.filter(i => i.category === cat).length;
                if (n > 0) add(cat, cat, n, state.category === cat);
            });
        }

        const chipHTML = (c) =>
            `<button class="${c.active ? 'active' : ''}" data-val="${c.val}" title="${c.title}">${c.label} <span class="nav-count">(${c.count})</span></button>`;
        const unit = state.mode === 'episode' ? ' 期' : ' 个分类';
        const moreHTML = (open) =>
            `<button type="button" class="nav-more" data-nav-more="${open ? 'close' : 'open'}" aria-expanded="${open}"
                title="${open ? '收起到最近几期' : `铺开全部 ${chips.length - 1}${unit}`}">${open ? '收起' : `展开 ${chips.length - 1}${unit}`}<span class="nav-caret" aria-hidden="true"></span></button>`;

        /* 先全量铺一遍量总宽：一行放得下就这样，连按钮都不出现 */
        mainNav.innerHTML = chips.map(chipHTML).join('');
        const gap = parseFloat(getComputedStyle(mainNav).columnGap) || 5;
        const avail = mainNav.clientWidth;
        const widths = [...mainNav.children].map(el => el.offsetWidth);
        const total = widths.reduce((s, w) => s + w, 0) + gap * Math.max(0, widths.length - 1);

        if (total <= avail) {
            mainNav.classList.remove('is-open');
            if (scrollWrap) scrollWrap.classList.remove('is-open');
            state.navOpen = false;
            return;
        }

        // 用户手动展开过：全铺 + 收起按钮
        if (state.navOpen) {
            mainNav.innerHTML = chips.map(chipHTML).join('') + moreHTML(true);
            mainNav.classList.add('is-open');
            if (scrollWrap) scrollWrap.classList.add('is-open');
            return;
        }

        /* 放不下：留出「展开」按钮的宽度，回推这一行还能塞几项，
           这样按钮永远和期数同一行，不会单独掉到下一栏 */
        mainNav.insertAdjacentHTML('beforeend', moreHTML(false));
        const btnW = mainNav.lastElementChild.offsetWidth;
        let used = btnW + gap, fit = 0;
        for (const w of widths) {
            if (used + w > avail) break;
            used += w + gap; fit++;
        }
        let shown = chips.slice(0, Math.max(1, fit));
        // 正在筛的那一期不能被折掉：换成「全部 + 它」，宁可少露几期也要让它可见
        const cur = chips.find(c => c.active);
        if (cur && !shown.includes(cur)) shown = [chips[0], cur];
        mainNav.innerHTML = shown.map(chipHTML).join('') + moreHTML(false);
        mainNav.classList.remove('is-open');
        if (scrollWrap) scrollWrap.classList.remove('is-open');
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
                if (state.platform !== 'all' && (window.platformOf(item.platform)?.key || '') !== state.platform) return;
                if (state.rec !== 'all' && window.App.recBucket(item) !== state.rec) return;
                const matchCat = state.keyword || state.category === 'all' || item.category === state.category;
                    // 状态词也能搜：输入「下架」「封杀」「缺货」直接筛出对应卡片，封杀原因同样可搜
                    const st = window.goodsStatus(item);
                    const matchSearch = !state.keyword
                        || window.fuzzyMatch(item.name, state.keyword)
                        || window.fuzzyMatch(item.brand, state.keyword)
                        || window.fuzzyMatch(item.comment, state.keyword)
                        || window.fuzzyMatch(item.category, state.keyword)
                        || window.fuzzyMatch(item.platform, state.keyword)
                        || window.fuzzyMatch(st ? `${st.label} ${st.note || ''}` : '', state.keyword);
                if (matchCat && matchSearch) matched.push({ ...item, episodeTag: ep.episode });
            });
        });

        renderVideoLink();
        const totalPages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
        state.page = Math.min(Math.max(1, state.page), totalPages);
        renderResultMeta(matched.length, totalPages);

        if (!matched.length) {
            // 空态不是终点：把最常翻的几个分类直接摆出来，一键就能进
            const cats = window.App.hotCategories
                .map(c => `<button type="button" class="es-cat" data-cat="${window.escapeHTML(c)}">${window.escapeHTML(c)}</button>`)
                .join('');
            // 如果是平台/来源把它筛空的，得明说，并给一条放宽的路
            const narrowed = state.platform !== 'all' || state.rec !== 'all';
            const widen = narrowed
                ? `<button type="button" class="es-widen" data-widen="1">当前只看「${state.platform !== 'all' ? state.platform : (state.rec === 'up' ? 'UP主推荐' : '粉丝分享')}」，换成全部再搜一次</button>`
                : '';
            cardGrid.innerHTML = `<div class="empty-state">
                <p>没有找到${state.keyword ? `「${window.escapeHTML(state.keyword)}」相关的` : ''}好物</p>
                <p class="es-sub">${narrowed ? '这个筛选条件下确实没有，换个关键词或放宽条件' : '换个关键词，或从常翻的分类里挑一个'}</p>
                ${widen}
                <div class="es-cats">${cats}</div>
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
        const status = isSpecial ? null : window.goodsStatus(item);
        const blocked = status?.code === 'blocked';
        const hasImg = item.image && window.isSafeUrl(item.image);
        const title = window.splitTitle(item.name);
        
        /* 封杀的东西不再给出口：链接、复制、反馈全收掉，整卡也点不动 */
        const safeUrl = blocked ? '' : (window.isSafeUrl(item.url) ? item.url : (window.isSafeUrl(item.videoUrl) ? item.videoUrl : ''));
        // 店铺没了和单品没了是两件事：前者要换店，后者要换链接。链接文案跟着改口
        // 缺货只是暂时，不必压暗整卡，免得看着像已经废了
        const dim = !!status && status.code !== 'out';
        const linkLabel = item.url
            ? (status?.code === 'shop' ? '看是否恢复' : status ? '看是否有货' : '去看看')
            : (item.videoUrl ? '看视频' : '暂无链接');
        const linkIcon = item.url ? window.icons.link : (item.videoUrl ? window.icons.bili : window.icons.link);
        /* 微信里点外链基本跳不动，主按钮直接改成「复制链接」，省得点了没反应 */
        const linkHTML = blocked
            ? `<span class="card-link blocked-link" title="已封杀：${window.escapeHTML(status.note)}">${window.icons.ban}不再推荐</span>`
            : !safeUrl
            ? `<span class="card-link disabled">暂无链接</span>`
            : window.IN_WECHAT
                ? `<button type="button" class="card-link copy-link" data-copy="${window.escapeHTML(safeUrl)}"
                    data-copy-label="链接，请在浏览器中打开" title="微信里跳不动，复制后用浏览器打开" aria-label="复制购买链接">${window.icons.copy}复制链接</button>`
                : `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="card-link">${linkIcon}${linkLabel}</a>`;
        const blockBrand = (item.brand && item.brand !== '暂无描述') ? item.brand : '';
        const blockBtn = (isSpecial || blocked) ? '' : `<button type="button" class="block-btn" data-block-brand="${window.escapeHTML(blockBrand)}"
            data-block-name="${window.escapeHTML(item.name || '')}" title="封杀这件产品"
            aria-label="封杀这件产品">${window.icons.ban}</button>`;

        const media = isSpecial ? { tone: 'vague', cap: item.category, sub: '见视频', short: item.category } : window.mediaNote(item);
        const episodeTag = (state.episode === 'all' || state.keyword) ? `<button class="tag episode btn-episode" data-episode="${item.episodeTag}" title="切换到 ${item.episodeTag}">${window.shortEpisode(item.episodeTag)}</button>` : '';
        const priceHTML = isSpecial ? `<div class="card-price is-na">见链接</div>` : price.isNa ? `<div class="card-price is-na">${price.text}</div>` : `<div class="card-price"><span class="cur">${price.cur}</span>${price.num}${price.suffix ? `<span class="from">${price.suffix}</span>` : ''}</div>`;
        const priceNote = !isSpecial && price.note && price.note !== '无指定产品' ? price.note : '';
        const hasBrand = item.brand && item.brand !== '暂无描述';
        const brandCopy = window.escapeHTML(item.brand || '');
        const platform = isSpecial ? item.category : (window.getPlatformText(item.platform) || '平台未标注');
        // 1688 = 工厂直供。跟平台名并排放在底栏：手机上无图卡会把整块图位隐藏，放角标里会跟着消失
        const sourceTag = !isSpecial && window.platformOf(item.platform)?.key === '1688'
            ? `<span class="src-tag" title="1688 源头工厂直供">${window.icons.factory}<span>源头工厂</span></span>` : '';

        return `
            <article class="card${hasImg ? '' : ' no-media'}${dim ? ' is-gone' : ''}${blocked ? ' is-blocked' : ''}${safeUrl ? ' is-clickable' : ''}"
                ${safeUrl ? `data-href="${window.escapeHTML(safeUrl)}"` : ''}>
                ${status ? `<div class="card-status status-${status.code}"><b>${status.label}</b><span class="cs-note">${status.note}</span></div>` : ''}
                <div class="card-media">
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
                        <span class="card-meta"><span class="card-platform">${platform}</span>${sourceTag}</span>
                        <span class="card-actions">
                            ${safeUrl && !window.IN_WECHAT ? `<button type="button" class="copy-btn" data-copy="${window.escapeHTML(safeUrl)}"
                                data-copy-label="链接，去浏览器打开" title="复制购买链接" aria-label="复制购买链接">${window.icons.copy}</button>` : ''}
                            ${safeUrl ? `<button type="button" class="report-btn" data-report-url="${window.escapeHTML(safeUrl)}"
                                data-report-name="${window.escapeHTML(item.name)}" data-report-ep="${window.escapeHTML(item.episodeTag || '')}"
                                title="链接打不开？点一下记下来" aria-label="反馈链接失效">${window.icons.flag}</button>` : ''}
                            ${blockBtn}
                            ${linkHTML}
                        </span>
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

        // 平台/来源这类隐形筛选，必须在结果条上留下可撤掉的凭据
        const filters = [
            state.platform !== 'all' ? ['platform', state.platform] : null,
            state.rec !== 'all' ? ['rec', state.rec === 'up' ? 'UP主推荐' : '粉丝分享'] : null
        ].filter(Boolean);
        const chips = filters.length
            ? `<span class="rm-filters">${filters.map(([key, label]) =>
                `<button type="button" class="rm-chip" data-clear="${key}" title="取消这个筛选">${label}<span aria-hidden="true">×</span></button>`
              ).join('')}</span>`
            : '';

        resultMeta.innerHTML = `
            <div class="rm-count">共 <b>${total}</b> 件 <span class="rm-sep">·</span> <span class="rm-mode">${modeLabel} / ${scope}</span>${chips}</div>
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
        renderPlatformStats();
        renderRecStats();
        renderNav();
        renderCards();
    }

    let lastFocused = null;
    /* 弹窗内可聚焦元素；Tab 焦点陷阱也用这一份，别在别处再抄一遍选择器 */
    function focusables(root) {
        return [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
            .filter(el => !el.disabled && el.offsetParent !== null);
    }
    function lockScroll() {
        // 按 DOM 查，新增弹窗不用再回来改这一行
        document.body.classList.toggle('modal-open',
            !!document.querySelector('.modal-overlay.show, .image-preview-modal.show'));
    }
    function showModal(el) {
        lastFocused = document.activeElement;
        el.classList.add('show');
        lockScroll();
        setTimeout(() => focusables(el)[0]?.focus(), 30);
    }
    function hideModal(el) {
        el.classList.remove('show');
        lockScroll();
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

    /* ==========================================================
       链接反馈：静态站没有后端，报错先落在本机，页脚能翻出来一次性复制给站长
       ========================================================== */
    const REPORT_KEY = 'badLinkReports';
    const reportModal = $('reportModal');
    const reportBody = $('reportBody');
    const reportCount = $('reportCount');

    function readReports() {
        try {
            const list = JSON.parse(localStorage.getItem(REPORT_KEY));
            return Array.isArray(list) ? list : [];
        } catch (e) { return []; }
    }

    function writeReports(list) {
        try { localStorage.setItem(REPORT_KEY, JSON.stringify(list)); } catch (e) { }
        renderReportEntry();
    }

    function reportsText(list) {
        return list.map(r => `${r.ep ? r.ep + '｜' : ''}${r.name}｜${r.url}`).join('\n');
    }

    /* 页脚那个入口要一直显示条数，不然用户记完就找不到了 */
    function renderReportEntry() {
        if (!reportCount) return;
        const n = readReports().length;
        reportCount.textContent = n ? ` (${n})` : '';
    }

    function renderReportList() {
        if (!reportBody) return;
        const list = readReports();
        if (!list.length) {
            reportBody.innerHTML = `<p class="report-empty">还没有反馈。遇到打不开的链接，点卡片底部的旗子图标就会记在这里（只存在你这台设备上）。</p>`;
            return;
        }
        reportBody.innerHTML = `<div class="report-list">${list.map((r, i) => `
            <div class="report-row">
                <div class="report-main">
                    <span class="report-ep">${window.escapeHTML(r.ep || '未标期数')}</span>
                    <span class="report-name">${window.escapeHTML(r.name)}</span>
                    <span class="report-url">${window.escapeHTML(r.url)}</span>
                </div>
                <button type="button" class="report-del" data-report-del="${i}" title="删掉这条">×</button>
            </div>`).join('')}</div>`;
    }

    function addReport(btn) {
        const url = btn.dataset.reportUrl;
        if (!url) return;
        const list = readReports().filter(r => r.url !== url);
        const item = { ep: btn.dataset.reportEp || '', name: btn.dataset.reportName || '', url, at: Date.now() };
        list.unshift(item);
        writeReports(list.slice(0, 60));
        btn.classList.add('is-done');
        clearTimeout(btn._tt);
        btn._tt = setTimeout(() => btn.classList.remove('is-done'), 1600);
        window.copyText(`${item.ep}｜${item.name}｜${item.url}`)
            .then(() => showToast('已记下并复制，可在页脚「链接反馈」里查看'))
            .catch(() => showToast('已记下，可在页脚「链接反馈」里查看'));
    }

    function openReports() {
        renderReportList();
        showModal(reportModal);
    }

    /* ==========================================================
       封杀名单：卡片上的禁止图标带出品牌/物品，站长只补一句原因。
       落的条目先进本机，导出成代码贴进 js/blocklist.js 才对所有访客生效
       ========================================================== */
    const blockModal = $('blockModal');
    const blockBody = $('blockBody');
    const blockForm = $('blockForm');
    const blockBrandInput = $('blockBrand');
    const blockNameInput = $('blockName');
    const blockReasonInput = $('blockReason');
    const blockCount = $('blockCount');

    function renderBlockEntry() {
        if (!blockCount) return;
        const n = window.blocks.count;
        blockCount.textContent = n ? ` (${n})` : '';
    }

    function renderBlockList() {
        if (!blockBody) return;
        const list = window.blocks.all;
        if (!list.length) {
            blockBody.innerHTML = `<p class="report-empty">名单还是空的。填上面三项加一条，或点卡片右下角的禁止图标，品牌和物品名会自动带过来。</p>`;
            return;
        }
        blockBody.innerHTML = `<div class="report-list">${list.map((b, i) => `
            <div class="report-row block-row">
                <div class="report-main">
                    <span class="report-name">${window.escapeHTML([b.brand, b.name].filter(Boolean).join(' · ') || '未填名称')}</span>
                    <span class="report-url block-reason">${window.escapeHTML(b.reason || '未填原因')}</span>
                </div>
                ${b.src === 'file'
                    ? `<span class="block-src" title="这条写在 js/blocklist.js 里，改文件才能删">文件</span>`
                    : `<button type="button" class="report-del" data-block-del="${i}" title="移出名单">×</button>`}
            </div>`).join('')}</div>`;
    }

    function openBlock(prefill = {}) {
        if (blockBrandInput) blockBrandInput.value = prefill.brand || '';
        if (blockNameInput) blockNameInput.value = prefill.name || '';
        if (blockReasonInput) blockReasonInput.value = '';
        renderBlockList();
        renderBlockEntry();
        showModal(blockModal);
        // 从卡片进来时名称已经填好了，光标直接落到原因上
        setTimeout(() => (prefill.name || prefill.brand ? blockReasonInput : blockBrandInput)?.focus(), 60);
    }

    function submitBlock() {
        const r = window.blocks.add(
            blockBrandInput?.value || '',
            blockNameInput?.value || '',
            blockReasonInput?.value || ''
        );
        showToast(r.msg);
        if (!r.ok) return false;
        if (blockBrandInput) blockBrandInput.value = '';
        if (blockNameInput) blockNameInput.value = '';
        if (blockReasonInput) blockReasonInput.value = '';
        renderBlockList();
        renderBlockEntry();
        // 名单长了就滚到新增的那条，别让人以为没加上
        blockBody?.firstElementChild?.scrollIntoView({ block: 'nearest' });
        refreshAll();          // 封条、链接、搜索结果立即跟着变
        return true;
    }

    function removeBlock(index) {
        const r = window.blocks.remove(index);
        showToast(r.msg);
        renderBlockList();
        renderBlockEntry();
        refreshAll();
    }

    function blockCode() {
        return window.blocks.toCode();
    }

    return {
        refreshAll, renderPlatformStats, renderRecStats, renderTopTabs, renderGroupNav, renderFixedBtn, renderNav, renderCards,
        showModal, hideModal, openPreview, closePreview, showToast, focusables,
        addReport, openReports, renderReportList, readReports, writeReports, reportsText, renderReportEntry,
        openBlock, submitBlock, removeBlock, blockCode, renderBlockList, renderBlockEntry,
        modal, imgPreviewModal, reportModal, blockModal
    };
})();