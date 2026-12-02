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
    const allMainEpisodes = mainData;

    const episodeGroups = [];
    for (let i = 0; i < allMainEpisodes.length; i += 10) {
        const end = Math.min(i + 10, allMainEpisodes.length);
        const s = window.shortEpisode(allMainEpisodes[i].episode.replace(/\(.*?\)/g, ''));
        const e = window.shortEpisode(allMainEpisodes[end - 1].episode.replace(/\(.*?\)/g, ''));
        episodeGroups.push({ label: s === e ? s : `${s} - ${e}`, startIndex: i, endIndex: end - 1 });
    }

    const state = {
        tab: 'main', mode: 'episode', episode: 'all',
        category: 'all', group: 'all', keyword: '', page: 1
    };

    const isMainEpisode = (ep) => ep.type === 'main';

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
        const p = parseInt(params.get('page'), 10);
        if (p > 0) state.page = p;
        
        if (params.has('q')) {
            state.keyword = params.get('q') || '';
            if (searchInput) searchInput.value = state.keyword;
            if (clearSearchBtn) clearSearchBtn.classList.toggle('show', state.keyword.length > 0);
            if (state.keyword) { state.episode = 'all'; state.category = 'all'; }
        }
        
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

    window.App = {
        database, reversedDb, globalStats, allCategories, allMainEpisodes, episodeGroups, state,
        isMainEpisode, getGroupEpisodes, getTabEpisodes, syncUrl, readUrlState
    };
})();