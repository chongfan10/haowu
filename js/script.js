document.addEventListener('DOMContentLoaded', () => {
    // ==========================================
    // 1. 初始化与数据缓存
    // ==========================================
    const mainData = window.parseGoodsData(window.goodsData || '');
    const specialData = window.parseSpecialData(window.specialData || '');
    const database = [...mainData, ...specialData];
    
    const globalStats = {
        categories: new Set(),
        platforms: {},
        // 🌟 核心修复：完全对齐键名为 'UP主推荐' 和 '粉丝分享/反馈'
        recs: { 'UP主推荐': 0, '粉丝分享/反馈': 0 }
    };

    database.forEach(ep => {
        ep.items.forEach(item => {
            if (item.category) globalStats.categories.add(item.category);
            
            // 🌟 核心修复：只要包含这些关键字，就归入对应统计
            const recStr = (item.rec || '').toLowerCase();
            if (recStr.includes('up') || recStr.includes('主推荐')) {
                globalStats.recs['UP主推荐']++;
            } else if (recStr.includes('粉丝') || recStr.includes('反馈') || recStr.includes('分享') || recStr.includes('自产')) {
                globalStats.recs['粉丝分享/反馈']++;
            }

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
        });
    });

    const allCategories = [...globalStats.categories].sort((a, b) => a.localeCompare(b, 'zh-CN'));
    
    // 获取正片期数
    const allMainEpisodes = database.filter(ep => ep.episode.includes('期'));
    
    // 每 10 期为一组
    const groupSize = 10;
    const episodeGroups = [];
    for (let i = 0; i < allMainEpisodes.length; i += groupSize) {
        const end = Math.min(i + groupSize, allMainEpisodes.length);
        const startEpName = allMainEpisodes[i].episode;
        const endEpName = allMainEpisodes[end - 1].episode;
        
        const cleanStart = startEpName.replace(/\(.*?\)/g, '');
        const cleanEnd = endEpName.replace(/\(.*?\)/g, '');

        episodeGroups.push({
            label: `${cleanStart} - ${cleanEnd}`,
            startIndex: i,
            endIndex: end - 1
        });
    }

    let currentMainTab = 'main'; 
    let currentMode = 'episode', currentEpisode = 'all', currentCategory = 'all', searchKeyword = '';
    let currentPage = 1;
    let currentGroupRange = episodeGroups.length > 0 ? (episodeGroups.length - 1).toString() : 'all'; 

    const itemsPerPage = 24;

    const mainTabs = document.getElementById('mainTabs');
    const groupNavArea = document.getElementById('groupNavArea');
    const fixedNavArea = document.getElementById('fixedNavArea');
    const mainNav = document.getElementById('mainNav');
    const cardGrid = document.getElementById('cardGrid');
    const videoLinkArea = document.getElementById('videoLinkArea');
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const paginationContainer = document.getElementById('pagination');
    const platformStats = document.getElementById('platformStats');
    const recStats = document.getElementById('recStats');

    const isMainEpisode = (episodeName) => episodeName.includes('期');

    // ==========================================
    // 2. 渲染统计栏
    // ==========================================
    function renderPlatformStats() {
        const iconMap = {
            '拼多多': 'images/icons/pinduoduo.png',
            '淘宝/天猫': 'images/icons/taobao.png',
            '1688': 'images/icons/1688.png',
            '抖音': 'images/icons/douyin.png',
            '小红书': 'images/icons/xiaohongshu.png'
        };
        const sorted = Object.keys(globalStats.platforms).sort((a, b) => globalStats.platforms[b] - globalStats.platforms[a]);
        let html = '';
        sorted.forEach(p => {
            if (iconMap[p]) {
                html += `<div class="stat-item" title="${p}：${globalStats.platforms[p]}个"><img src="${iconMap[p]}" alt="${p}" onerror="this.style.display='none'; this.nextElementSibling.style.display='none';"><span class="stat-num">${globalStats.platforms[p]}</span></div>`;
            }
        });
        platformStats.innerHTML = html;
    }

    function renderRecStats() {
        let html = '';
        // 🌟 核心修复：渲染时读取对齐后的键名
        if (globalStats.recs['UP主推荐'] > 0) html += `<div class="rec-badge">UP主推荐 <b>${globalStats.recs['UP主推荐']}</b></div>`;
        if (globalStats.recs['粉丝分享/反馈'] > 0) html += `<div class="rec-badge">粉丝分享/反馈 <b>${globalStats.recs['粉丝分享/反馈']}</b></div>`;
        recStats.innerHTML = html;
    }

    function renderTopTabs() {
        mainTabs.innerHTML = `
            <button class="${currentMainTab === 'main' ? 'active' : ''}" data-tab="main">正片期数</button>
            <button class="${currentMainTab === 'special' ? 'active' : ''}" data-tab="special">特别补充</button>
        `;
    }

    function getTabEpisodes() {
        return database.filter(ep => {
            const isMain = isMainEpisode(ep.episode);
            return currentMainTab === 'main' ? isMain : !isMain;
        });
    }

    // 渲染下拉框
    function renderGroupNav() {
        if (currentMainTab === 'main' && currentMode === 'episode' && episodeGroups.length > 1) {
            groupNavArea.style.display = 'flex';
            
            let optionsHtml = '';
            for (let i = episodeGroups.length - 1; i >= 0; i--) {
                const g = episodeGroups[i];
                optionsHtml += `<option value="${i}" ${currentGroupRange === i.toString() ? 'selected' : ''}>${g.label}</option>`;
            }

            groupNavArea.innerHTML = `
                <div class="group-nav-wrapper">
                    <select id="groupSelect" class="group-select">
                        <option value="all" ${currentGroupRange === 'all' ? 'selected' : ''}>全部期数</option>
                        ${optionsHtml}
                    </select>
                </div>
            `;
            
            const groupSelect = document.getElementById('groupSelect');
            if (groupSelect) {
                groupSelect.addEventListener('change', (e) => {
                    currentGroupRange = e.target.value;
                    renderNav();
                });
            }
        } else {
            groupNavArea.style.display = 'none';
            groupNavArea.innerHTML = '';
        }
    }

    function renderFixedBtn() {
        fixedNavArea.innerHTML = `<button class="btn-base" id="toggleModeBtn" title="切换模式">${window.icons.arrow}</button>`;
    }

    // ==========================================
    // 3. 渲染导航栏
    // ==========================================
    function renderNav() {
        const tabEpisodes = getTabEpisodes();
        const tabItems = tabEpisodes.flatMap(ep => ep.items);
        let html = '';
        
        if (currentMode === 'episode') {
            if (currentMainTab === 'main') {
                let episodesToRender = [];
                if (currentGroupRange !== 'all') {
                    const group = episodeGroups[parseInt(currentGroupRange)];
                    episodesToRender = allMainEpisodes.slice(group.startIndex, group.endIndex + 1);
                } else {
                    episodesToRender = [...allMainEpisodes];
                }
                
                episodesToRender.reverse();

                const totalCount = episodesToRender.reduce((s, e) => s + e.items.length, 0);
                html += `<button class="btn-base ${currentEpisode === 'all' ? 'active' : ''}" data-val="all">本段全部 (${totalCount})</button>`;
                
                episodesToRender.forEach(ep => {
                    html += `<button class="btn-base ${currentEpisode === ep.episode ? 'active' : ''}" data-val="${ep.episode}">${ep.episode} (${ep.items.length})</button>`;
                });
            } else {
                const totalCount = tabEpisodes.reduce((s, e) => s + e.items.length, 0);
                html += `<button class="btn-base ${currentEpisode === 'all' ? 'active' : ''}" data-val="all">全部 (${totalCount})</button>`;
                tabEpisodes.forEach(ep => {
                    html += `<button class="btn-base ${currentEpisode === ep.episode ? 'active' : ''}" data-val="${ep.episode}">${ep.episode} (${ep.items.length})</button>`;
                });
            }
        } else {
            const itemsToCount = currentEpisode === 'all' ? tabItems : (tabEpisodes.find(ep => ep.episode === currentEpisode)?.items || []);
            html += `<button class="btn-base ${currentCategory === 'all' ? 'active' : ''}" data-val="all">全部分类 (${itemsToCount.length})</button>`;
            allCategories.forEach(cat => {
                const count = itemsToCount.filter(i => i.category === cat).length;
                if (count > 0) {
                    html += `<button class="btn-base ${currentCategory === cat ? 'active' : ''}" data-val="${cat}">${cat} (${count})</button>`;
                }
            });
        }
        mainNav.innerHTML = html;
    }

    // ==========================================
    // 4. 渲染卡片
    // ==========================================
    function renderCards() {
        let allMatchedItems = [];
        let activeVideoLink = '';
        const searchSource = searchKeyword !== '' ? [...database].reverse() : database;

        searchSource.forEach(ep => {
            const isMain = isMainEpisode(ep.episode);
            if (searchKeyword === '') {
                if (currentMainTab === 'main' && !isMain) return;
                if (currentMainTab === 'special' && isMain) return;
                if (currentEpisode !== 'all' && ep.episode !== currentEpisode) return;
            }
            ep.items.forEach(item => {
                const matchCat = (searchKeyword !== '' || currentCategory === 'all' || item.category === currentCategory);
                const matchSearch = searchKeyword === '' || 
                    window.fuzzyMatch(item.name, searchKeyword) || 
                    window.fuzzyMatch(item.brand, searchKeyword) || 
                    window.fuzzyMatch(item.comment, searchKeyword);
                if (matchCat && matchSearch) {
                    allMatchedItems.push({ ...item, episodeTag: ep.episode });
                }
            });
        });

        if (currentEpisode === 'all' || searchKeyword !== '') {
            if (currentMainTab === 'main' || searchKeyword !== '') {
                videoLinkArea.innerHTML = `视频传送门：B站博主 <a href="https://space.bilibili.com/14127001" target="_blank">${window.icons.bili} 逛拼多多的品检员</a> 《好物整理合集》`;
            } else {
                videoLinkArea.innerHTML = `推荐列表：<span style="font-weight:bold; color:var(--accent-color);">特别补充</span> （UP主单独列出）`;
            }
        } else {
            const targetEp = database.find(ep => ep.episode === currentEpisode);
            activeVideoLink = targetEp ? targetEp.videoLink : '';
            if (activeVideoLink) {
                videoLinkArea.innerHTML = `视频传送门：<a href="${activeVideoLink}" target="_blank">${window.icons.bili} <span>${currentEpisode} 视频传送门</span></a>`;
            } else {
                videoLinkArea.innerHTML = `推荐列表：<span style="font-weight:bold; color:var(--accent-color);">${currentEpisode}</span> （无对应视频）`;
            }
        }

        if (allMatchedItems.length === 0) {
            cardGrid.innerHTML = `<div class="empty-state">没有找到相关好物，换个词试试吧~</div>`;
            paginationContainer.innerHTML = '';
            return;
        }

        const totalPages = Math.ceil(allMatchedItems.length / itemsPerPage);
        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;
        
        const startIndex = (currentPage - 1) * itemsPerPage;
        const itemsToRender = allMatchedItems.slice(startIndex, startIndex + itemsPerPage);

        if (currentMainTab === 'special' && searchKeyword === '') {
            let listHtml = `<div class="special-list-wrapper">`;
            itemsToRender.forEach(item => {
                const highlightedName = window.highlightText(item.name, searchKeyword);
                const brandHtml = item.brand ? `<span style="font-size:13px; color:var(--sub); font-weight:normal; margin-left:8px;">${item.brand}</span>` : '';
                let btnGroupHtml = `<div class="special-btn-group">`;
                if (item.videoUrl) btnGroupHtml += `<a href="${item.videoUrl}" target="_blank" rel="noopener noreferrer" class="special-link-btn video-btn">${window.icons.bili} 看视频</a>`;
                if (item.url) btnGroupHtml += `<a href="${item.url}" target="_blank" rel="noopener noreferrer" class="special-link-btn">${window.icons.link} 前往购买</a>`;
                if (!item.videoUrl && !item.url) btnGroupHtml += `<span class="special-no-link">暂无相关链接</span>`;
                btnGroupHtml += `</div>`;
                listHtml += `<div class="special-item"><div class="special-item-info"><div class="special-title">${highlightedName}${brandHtml}</div></div>${btnGroupHtml}</div>`;
            });
            listHtml += `</div>`;
            cardGrid.innerHTML = listHtml;
        } else {
            const htmlArray = itemsToRender.map(item => {
                const linkHTML = item.url 
                    ? `<a href="${item.url}" target="_blank" rel="noopener noreferrer" class="card-link">${window.icons.link}去看看</a>` 
                    : `<span class="card-link disabled">暂无链接</span>`;

                const imageHTML = item.image
                    ? `<img src="${item.image}" alt="${item.name}" loading="lazy" class="preview-trigger" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"><div class="img-placeholder" style="display:none;">${window.icons.camera} <span>无具体推荐物品</span></div>`
                    : `<div class="img-placeholder" style="display:flex;">${window.icons.camera} <span>无具体推荐物品</span></div>`;
                
                const is1688 = item.platform && item.platform.includes('1688');
                const sourceBadgeHTML = is1688 ? `<div class="source-badge">源头厂家</div>` : '';

                const episodeTagHTML = (currentEpisode === 'all' || searchKeyword !== '') 
                    ? `<button class="tag episode btn-episode" data-episode="${item.episodeTag}" title="点击切换至 ${item.episodeTag}">${item.episodeTag}</button>` 
                    : '';
                
                const highlightedName = window.highlightText(item.name, searchKeyword);
                const highlightedBrand = window.highlightText(item.brand, searchKeyword);
                const highlightedComment = window.highlightText(item.comment, searchKeyword);

                const platformText = window.getPlatformText(item.platform);
                const platformHtml = platformText 
                    ? `<span class="card-platform">购物平台：${platformText}</span>` 
                    : `<span class="card-platform" style="opacity: 0.6;">暂无平台信息</span>`;

                return `
                    <div class="card">
                        <div class="card-image-wrapper">
                            ${sourceBadgeHTML}
                            ${imageHTML}
                        </div>
                        <div class="card-content">
                            <div class="card-tags">
                                <span class="tag category">${item.category}</span>
                                ${episodeTagHTML}
                                <span class="tag rec">${item.rec}</span>
                            </div>
                            <div class="card-title-row">
                                <div class="card-title">${highlightedName}</div>
                                <div class="card-price">${window.formatPrice(item.price)}</div>
                            </div>
                            <div class="card-desc">品牌：<span class="brand-text">${highlightedBrand}</span></div>
                            <div class="card-comment">视频评论：${highlightedComment}</div>
                            <div class="card-footer">
                                ${platformHtml}
                                ${linkHTML}
                            </div>
                        </div>
                    </div>
                `;
            });
            cardGrid.innerHTML = htmlArray.join('');
        }
        renderPagination(totalPages);
    }

    // ==========================================
    // 5. 分页渲染
    // ==========================================
    function renderPagination(totalPages) {
        if (totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }
        let html = '';
        html += `<button class="page-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>上一页</button>`;

        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, currentPage + 2);

        if (startPage > 1) {
            html += `<button class="page-btn" data-page="1">1</button>`;
            if (startPage > 2) html += `<span class="page-ellipsis">...</span>`;
        }
        for (let i = startPage; i <= endPage; i++) {
            html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) html += `<span class="page-ellipsis">...</span>`;
            html += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
        }
        html += `<button class="page-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}>下一页</button>`;
        paginationContainer.innerHTML = html;
    }

    // ==========================================
    // 6. 事件监听
    // ==========================================
    mainTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || btn.classList.contains('active')) return;
        currentMainTab = btn.getAttribute('data-tab');
        currentMode = 'episode'; currentEpisode = 'all'; currentCategory = 'all'; searchKeyword = '';
        currentPage = 1; searchInput.value = ''; clearSearchBtn.classList.remove('show');
        currentGroupRange = episodeGroups.length > 0 ? (episodeGroups.length - 1).toString() : 'all'; 
        
        renderTopTabs(); 
        renderGroupNav();
        renderFixedBtn(); 
        renderNav(); 
        renderCards();
    });

    fixedNavArea.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (btn && btn.id === 'toggleModeBtn') {
            currentMode = currentMode === 'episode' ? 'category' : 'episode';
            currentEpisode = 'all'; currentCategory = 'all'; currentPage = 1;
            renderGroupNav();
            renderNav(); 
            mainNav.scrollTo({ left: 0, behavior: 'smooth' });
        }
    });

    mainNav.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || !btn.hasAttribute('data-val')) return;
        const val = btn.getAttribute('data-val');
        if (currentMode === 'episode') { currentEpisode = val; currentCategory = 'all'; } 
        else { currentCategory = val; currentEpisode = 'all'; }
        currentPage = 1; renderNav(); renderCards();
    });

    cardGrid.addEventListener('click', (e) => {
        const btnEp = e.target.closest('.btn-episode');
        if (btnEp) {
            const targetEp = btnEp.getAttribute('data-episode');
            if (currentMainTab !== 'main') { currentMainTab = 'main'; renderTopTabs(); }
            if (currentMode !== 'episode') { currentMode = 'episode'; }
            currentEpisode = targetEp; currentCategory = 'all'; searchKeyword = '';
            currentPage = 1; searchInput.value = ''; clearSearchBtn.classList.remove('show');
            
            if (currentMainTab === 'main') {
                for (let i = 0; i < episodeGroups.length; i++) {
                    const group = episodeGroups[i];
                    if (allMainEpisodes.slice(group.startIndex, group.endIndex + 1).some(ep => ep.episode === targetEp)) {
                        currentGroupRange = i.toString();
                        break;
                    }
                }
            }

            renderGroupNav();
            renderFixedBtn(); 
            renderNav(); 
            renderCards();
            setTimeout(() => {
                const activeNavBtn = mainNav.querySelector('.active');
                if (activeNavBtn) {
                    const scrollPos = activeNavBtn.offsetLeft - (mainNav.clientWidth / 2) + (activeNavBtn.clientWidth / 2);
                    mainNav.scrollTo({ left: scrollPos, behavior: 'smooth' });
                }
            }, 50);
            return; 
        }

        if (e.target.tagName === 'IMG' && e.target.classList.contains('preview-trigger')) {
            const previewImg = document.getElementById('previewImg');
            const imgPreviewModal = document.getElementById('imagePreviewModal');
            previewImg.src = e.target.src; 
            imgPreviewModal.classList.add('show');
        }
    });

    paginationContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.page-btn');
        if (!btn || btn.disabled || btn.classList.contains('active')) return;
        const targetPage = parseInt(btn.getAttribute('data-page'));
        if (!isNaN(targetPage)) {
            currentPage = targetPage;
            renderCards();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    let searchTimer;
    searchInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        clearSearchBtn.classList.toggle('show', val.length > 0);
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { searchKeyword = val; currentPage = 1; renderCards(); }, 300);
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = ''; clearSearchBtn.classList.remove('show'); searchKeyword = ''; currentPage = 1;
        renderCards(); searchInput.focus();
    });

    let isDown = false, startX, scrollLeft;
    mainNav.addEventListener('mousedown', (e) => { isDown = true; mainNav.style.cursor = 'grabbing'; startX = e.pageX - mainNav.offsetLeft; scrollLeft = mainNav.scrollLeft; });
    mainNav.addEventListener('mouseleave', () => { isDown = false; mainNav.style.cursor = 'grab'; });
    mainNav.addEventListener('mouseup', () => { isDown = false; mainNav.style.cursor = 'grab'; });
    mainNav.addEventListener('mousemove', (e) => { if (isDown) { e.preventDefault(); mainNav.scrollLeft = scrollLeft - (e.pageX - mainNav.offsetLeft - startX) * 2; } });

    document.getElementById('closePreviewBtn').addEventListener('click', () => { 
        const imgPreviewModal = document.getElementById('imagePreviewModal');
        const previewImg = document.getElementById('previewImg');
        imgPreviewModal.classList.remove('show'); setTimeout(() => { previewImg.src = ''; }, 300); 
    });
    document.getElementById('imagePreviewModal').addEventListener('click', (e) => { 
        const imgPreviewModal = document.getElementById('imagePreviewModal');
        const previewImg = document.getElementById('previewImg');
        if (e.target === imgPreviewModal) { imgPreviewModal.classList.remove('show'); setTimeout(() => { previewImg.src = ''; }, 300); } 
    });

    const backToTopBtn = document.getElementById('backToTop');
    window.addEventListener('scroll', () => backToTopBtn.classList.toggle('show', window.scrollY > 300));
    backToTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

    const modal = document.getElementById('disclaimerModal');
    const closeModal = () => modal.classList.remove('show');
    if (!localStorage.getItem('hasReadDisclaimer')) setTimeout(() => modal.classList.add('show'), 300);
    document.getElementById('openDisclaimerBtn').addEventListener('click', () => modal.classList.add('show'));
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('confirmModalBtn').addEventListener('click', () => { closeModal(); localStorage.setItem('hasReadDisclaimer', 'true'); });
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    // ==========================================
    // 7. 启动
    // ==========================================
    renderPlatformStats();
    renderRecStats();
    renderTopTabs();
    renderGroupNav();
    renderFixedBtn();
    renderNav();
    renderCards();
});