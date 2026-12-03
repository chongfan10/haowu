// ==========================================
// 核心状态与数据管理
// ==========================================
window.App = window.App || {};

(function () {
    // 只加载正片和特别补充
    const mainData = window.parseGoodsData(window.goodsData || '').map(e => ({ ...e, type: 'main' }));
    const specialData = window.parseSpecialData(window.specialData || '', '特别推荐').map(e => ({ ...e, type: 'special' }));
    
    const database = [...mainData, ...specialData];
    const reversedDb = [...database].reverse();

    /* 一条好物算「UP主推荐」还是「粉丝分享/反馈」：统计条和筛选共用这一份判断
       下架与否不影响来源，所以这里只看 rec 的 tone */
    function recBucket(item) {
        const tone = window.normalizeRec(item.rec).tone;
        if (tone === 'up') return 'up';
        if (tone === 'fan' || tone === 'warn') return 'fan';
        return '';
    }

    const globalStats = { categories: new Set(), platforms: {}, recs: { up: 0, fan: 0 } };
    const categoryCount = {};
    /* 只统计正片：统计条就在正片列表上方，点进去的数字必须和筛出来的件数一致
       （特别补充的 11 件自成一个分区，混进来会让「538」变成 527） */
    mainData.forEach(ep => ep.items.forEach(item => {
        if (item.category) {
            globalStats.categories.add(item.category);
            categoryCount[item.category] = (categoryCount[item.category] || 0) + 1;
        }
        const bucket = recBucket(item);
        if (bucket) globalStats.recs[bucket]++;

        const p = window.platformOf(item.platform);
        if (p) globalStats.platforms[p.key] = (globalStats.platforms[p.key] || 0) + 1;
    }));

    const allCategories = [...globalStats.categories].sort((a, b) => a.localeCompare(b, 'zh-CN'));
    /* 搜不到东西时给的台阶：件数最多的几个分类 */
    const hotCategories = Object.keys(categoryCount)
        .sort((a, b) => categoryCount[b] - categoryCount[a]).slice(0, 6);
    const allMainEpisodes = mainData;

    /* 期数分组：按「期号」每 10 期一组。按数组下标切的话，缺号（比如没有第十四期）
       会让某一组变成 11 期，标签就成了「11期 - 21期」 */
    const episodeGroups = [];
    allMainEpisodes.forEach((ep, i) => {
        const n = window.episodeNumber(ep.episode) ?? i + 1;
        const g = episodeGroups[episodeGroups.length - 1];
        if (g && Math.floor((n - 1) / 10) === Math.floor((g.first - 1) / 10)) {
            g.last = n;
            g.endIndex = i;
        } else {
            episodeGroups.push({ first: n, last: n, startIndex: i, endIndex: i });
        }
    });
    episodeGroups.forEach(g => { g.label = g.first === g.last ? `${g.first}期` : `${g.first}期 - ${g.last}期`; });

    const state = {
        tab: 'main', mode: 'episode', episode: 'all',
        category: 'all', group: 'all', platform: 'all', rec: 'all',
        keyword: '', page: 1,
        navOpen: false   // 导航是否展开成全部期数（纯视图状态，不进 URL）
    };

    /* 期数落在哪一组，返回下标（URL 恢复和卡片跳期共用同一份判断） */
    function findGroupOf(epName) {
        return episodeGroups.findIndex(g => allMainEpisodes.slice(g.startIndex, g.endIndex + 1).some(ep => ep.episode === epName));
    }

    function getGroupEpisodes() {
        if (state.group === 'all') return allMainEpisodes;
        const g = episodeGroups[parseInt(state.group, 10)];
        return g ? allMainEpisodes.slice(g.startIndex, g.endIndex + 1) : allMainEpisodes;
    }

    const getTabEpisodes = () => database.filter(ep => {
        if (state.tab === 'main') return ep.type === 'main';
        return ep.type === 'special';
    });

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
                if (state.platform !== 'all') p.set('pf', state.platform);
                if (state.rec !== 'all') p.set('from', state.rec);
                if (state.page > 1) p.set('page', String(state.page));
                if (state.keyword) p.set('q', state.keyword);
                const qs = p.toString();
                history.replaceState(null, '', qs ? `${location.pathname}?${qs}` : location.pathname);
            } catch (e) { }
        }, 120);
    }

    function readUrlState(searchInput, clearSearchBtn) {
        let params;
        try { params = new URLSearchParams(location.search); } catch (e) { return; }

        if (params.has('tab')) {
            const val = params.get('tab');
            // 只允许 main 和 special
            state.tab = ['main', 'special'].includes(val) ? val : 'main';
        }
        if (params.has('mode')) state.mode = params.get('mode') === 'category' ? 'category' : 'episode';
        if (params.has('ep')) state.episode = params.get('ep') || 'all';
        if (params.has('cat')) state.category = params.get('cat') || 'all';
        if (params.has('group')) state.group = params.get('group') || 'all';
        if (params.has('pf')) {
            const key = params.get('pf');
            state.platform = window.PLATFORMS.some(x => x.key === key) ? key : 'all';
        }
        if (params.has('from')) {
            const v = params.get('from');
            state.rec = (v === 'up' || v === 'fan') ? v : 'all';
        }
        const p = parseInt(params.get('page'), 10);
        if (p > 0) state.page = p;
        
        if (params.has('q')) {
            state.keyword = params.get('q') || '';
            if (searchInput) searchInput.value = state.keyword;
            if (clearSearchBtn) clearSearchBtn.classList.toggle('show', state.keyword.length > 0);
            if (state.keyword) { state.episode = 'all'; state.category = 'all'; }
        }
        
        if (state.episode !== 'all' && state.tab === 'main') {
            const gi = findGroupOf(state.episode);
            if (gi >= 0) state.group = String(gi);
        }
        // 特别补充没有平台字段，别让带过来的平台条件把它筛空
        if (state.tab === 'special') state.platform = 'all';
    }

    if (window.dataIssues.length) {
        console.warn(`[数据体检] ${window.dataIssues.length} 行可能写错了（列数不对或没有归属期数），解析时已按空值兜底：`, window.dataIssues);
    }

    window.App = {
        database, reversedDb, globalStats, allCategories, hotCategories,
        allMainEpisodes, episodeGroups, state, recBucket,
        findGroupOf, getGroupEpisodes, getTabEpisodes, syncUrl, readUrlState
    };
})();