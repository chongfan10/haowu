// ==========================================
// 入口：事件绑定与控制器
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const { state, readUrlState } = window.App;
    const UI = window.UI;

    const $ = (id) => document.getElementById(id);
    const mainTabs = $('mainTabs'), groupNavArea = $('groupNavArea'), fixedNavArea = $('fixedNavArea');
    const mainNav = $('mainNav'), cardGrid = $('cardGrid');
    const searchInput = $('searchInput'), clearSearchBtn = $('clearSearchBtn');
    const paginationContainer = $('pagination');
    const backToTopBtn = $('backToTop');
    const resultMeta = $('resultMeta');
    const modal = UI.modal, imgPreviewModal = UI.imgPreviewModal;

    const storage = {
        get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
        set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } }
    };

    function clearSearch() {
        state.keyword = '';
        searchInput.value = '';
        clearSearchBtn.classList.remove('show');
    }

    function resetFilters({ keepTab = false } = {}) {
        if (!keepTab) state.tab = 'main';
        Object.assign(state, {
            mode: 'episode', episode: 'all', category: 'all', group: 'all',
            platform: 'all', rec: 'all', page: 1, navOpen: false
        });
        clearSearch();
    }

    /* 换筛选、跳期数之后，视口要落在结果的开头；吸顶条压住的地方要补回来 */
    function scrollToResults() {
        const bar = document.querySelector('.filter-bar');
        const top = resultMeta.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: Math.max(0, top - (bar ? bar.offsetHeight : 0) - 6), behavior: 'smooth' });
    }

    mainTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || btn.classList.contains('active')) return;
        state.tab = btn.dataset.tab;
        resetFilters({ keepTab: true });
        UI.refreshAll();
    });

    fixedNavArea.addEventListener('click', (e) => {
        if (e.target.closest('#toggleModeBtn')) {
            state.mode = state.mode === 'episode' ? 'category' : 'episode';
            Object.assign(state, { episode: 'all', category: 'all', page: 1, navOpen: false });
            UI.refreshAll();
        }
    });

    groupNavArea.addEventListener('change', (e) => {
        if (e.target.id === 'groupSelect') {
            Object.assign(state, { group: e.target.value, episode: 'all', category: 'all', page: 1 });
            UI.renderNav();
            UI.renderCards();
        }
    });

    /* 统计条即筛选入口：data-* 的键名就是 state 的字段名，加一个维度只加一行 */
    const FACETS = { platform: '.stat-item', rec: '.rec-badge' };
    document.querySelector('.ledger').addEventListener('click', (e) => {
        const facet = Object.keys(FACETS).find(f => e.target.closest(FACETS[f]));
        if (!facet) return;
        const key = e.target.closest(FACETS[facet]).dataset[facet];
        state[facet] = state[facet] === key ? 'all' : key;
        if (facet === 'platform') state.tab = 'main';   // 特别补充没有平台信息，切回正片才筛得出东西
        state.page = 1;
        UI.refreshAll();
        scrollToResults();
    });

    resultMeta.addEventListener('click', (e) => {
        const chip = e.target.closest('.rm-chip');
        if (!chip) return;
        state[chip.dataset.clear] = 'all';
        state.page = 1;
        UI.refreshAll();
    });

    /* 导航改成换行平铺，不再需要拖拽/滚轮转横滚；只留「展开」和选期两个动作 */
    mainNav.addEventListener('click', (e) => {
        const more = e.target.closest('[data-nav-more]');
        if (more) {
            state.navOpen = more.dataset.navMore === 'open';
            UI.renderNav();
            return;
        }
        const btn = e.target.closest('button[data-val]');
        if (!btn) return;
        const val = btn.dataset.val;
        if (state.mode === 'episode') { state.episode = val; state.category = 'all'; }
        else { state.category = val; state.episode = 'all'; }
        state.page = 1;
        UI.renderNav();
        UI.renderCards();
    });

    /* 导航折叠几项是按宽度量的，窗口一变就得重新量一次 */
    let navResizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(navResizeTimer);
        navResizeTimer = setTimeout(UI.renderNav, 150);
    }, { passive: true });

    cardGrid.addEventListener('click', (e) => {
        if (e.target.closest('.es-reset')) {
            resetFilters();
            UI.refreshAll();
            return;
        }
        const esCat = e.target.closest('.es-cat');
        if (esCat) {
            clearSearch();
            state.tab = 'main';
            Object.assign(state, { mode: 'category', episode: 'all', category: esCat.dataset.cat, page: 1 });
            UI.refreshAll();
            scrollToResults();
            return;
        }
        if (e.target.closest('.es-widen')) {
            Object.assign(state, { platform: 'all', rec: 'all', page: 1 });
            UI.refreshAll();
            return;
        }
        const epBtn = e.target.closest('.btn-episode');
        if (epBtn) {
            const targetEp = epBtn.dataset.episode;
            const targetData = window.App.database.find(e => e.episode === targetEp);
            const tabType = targetData ? targetData.type : 'main';
            state.tab = tabType;
            Object.assign(state, { mode: 'episode', episode: targetEp, category: 'all', page: 1, group: 'all' });
            clearSearch();
            if (tabType === 'main') {
                const gi = window.App.findGroupOf(targetEp);
                if (gi >= 0) state.group = String(gi);
            }
            UI.refreshAll();
            setTimeout(scrollToResults, 50);
            return;
        }
        const img = e.target.closest('img.preview-trigger');
        if (img) { UI.openPreview(img.src); return; }

        const copyBtn = e.target.closest('[data-copy]');
        if (copyBtn) {
            e.preventDefault();
            const text = copyBtn.dataset.copy || '';
            if (!text) return;
            const label = copyBtn.dataset.copyLabel;
            window.copyText(text).then(() => {
                copyBtn.classList.add('is-done');
                const html = copyBtn.innerHTML;
                copyBtn.innerHTML = window.icons.check;
                clearTimeout(copyBtn._tt);
                copyBtn._tt = setTimeout(() => { copyBtn.classList.remove('is-done'); copyBtn.innerHTML = html; }, 1500);
                UI.showToast(label ? `已复制${label}` : `已复制：${text.length > 14 ? text.slice(0, 14) + '…' : text}`);
            }).catch(() => UI.showToast(label ? '复制失败，请长按链接地址手动选择' : '复制失败，可长按品牌名手动选择'));
            return;
        }

        /* 报一条失效链接：存本机 + 顺手复制给站长 */
        const reportBtn = e.target.closest('.report-btn');
        if (reportBtn) {
            UI.addReport(reportBtn);
            return;
        }

        /* 封杀：把这张卡的品牌和物品名带进弹窗，人只补一句原因 */
        const blockBtn = e.target.closest('.block-btn');
        if (blockBtn) {
            UI.openBlock({ brand: blockBtn.dataset.blockBrand || '', name: blockBtn.dataset.blockName || '' });
            return;
        }

        /* 整张卡片都是「去看看」：页面上最常用的动作不该只有一个 66×24 的靶子。
           链接自己会跳，别再补一次（否则开两个标签页） */
        if (e.target.closest('a')) return;
        const card = e.target.closest('.card[data-href]');
        if (!card) return;
        if (window.getSelection().toString()) return;   // 正在选字，别跳走
        // 微信里跳出去也是白跳，改成复制链接
        if (window.IN_WECHAT) {
            window.copyText(card.dataset.href)
                .then(() => UI.showToast('已复制链接，请在浏览器中打开'))
                .catch(() => UI.showToast('复制失败，可长按链接手动选择'));
            return;
        }
        window.open(card.dataset.href, '_blank', 'noopener');
    });

    cardGrid.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const img = e.target.closest('img.preview-trigger');
        if (!img) return;
        e.preventDefault();
        UI.openPreview(img.src);
    });

    paginationContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.page-btn');
        if (!btn || btn.disabled || btn.classList.contains('active')) return;
        const p = parseInt(btn.dataset.page, 10);
        if (isNaN(p)) return;
        state.page = p;
        UI.renderCards();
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
                UI.renderNav();
            }
            state.page = 1;
            UI.renderCards();
        }, 300);
    });
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearSearchBtn.classList.remove('show');
        state.keyword = '';
        state.page = 1;
        UI.renderCards();
        searchInput.focus();
    });

    /* 只在往上滑时出现：往下翻的时候它正好压在卡片右下的「去看看」上 */
    let lastScrollY = window.scrollY;
    window.addEventListener('scroll', () => {
        const y = window.scrollY;
        const goingUp = y < lastScrollY;
        lastScrollY = y;
        backToTopBtn.classList.toggle('show', y > 400 && goingUp);
    }, { passive: true });
    const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    backToTopBtn.addEventListener('click', toTop);
    backToTopBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toTop(); }
    });

    $('closePreviewBtn').addEventListener('click', UI.closePreview);
    imgPreviewModal.addEventListener('click', (e) => { if (e.target === imgPreviewModal) UI.closePreview(); });
    
    const closeModal = () => UI.hideModal(modal);
    if (storage.get('hasReadDisclaimer') !== 'true') setTimeout(() => UI.showModal(modal), 300);
    $('openDisclaimerBtn').addEventListener('click', () => UI.showModal(modal));
    $('closeModalBtn').addEventListener('click', closeModal);
    $('confirmModalBtn').addEventListener('click', () => {
        UI.hideModal(modal);
        storage.set('hasReadDisclaimer', 'true');
    });
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    $('footDisclaimerBtn')?.addEventListener('click', () => UI.showModal(modal));

    /* 链接反馈：本机记一份，页脚能翻出来一次性复制走 */
    const reportModal = UI.reportModal;
    const closeReports = () => UI.hideModal(reportModal);
    $('footReportBtn').addEventListener('click', UI.openReports);
    $('closeReportBtn').addEventListener('click', closeReports);
    $('closeReportFootBtn').addEventListener('click', closeReports);
    reportModal.addEventListener('click', (e) => { if (e.target === reportModal) closeReports(); });
    $('copyReportsBtn').addEventListener('click', () => {
        const list = UI.readReports();
        if (!list.length) { UI.showToast('还没有反馈记录'); return; }
        window.copyText(UI.reportsText(list))
            .then(() => UI.showToast(`已复制 ${list.length} 条反馈`))
            .catch(() => UI.showToast('复制失败，可长按选择'));
    });
    $('clearReportsBtn').addEventListener('click', () => {
        if (!UI.readReports().length) { UI.showToast('还没有反馈记录'); return; }
        UI.writeReports([]);
        UI.renderReportList();
        UI.showToast('已清空反馈记录');
    });
    $('reportBody').addEventListener('click', (e) => {
        const del = e.target.closest('[data-report-del]');
        if (!del) return;
        const list = UI.readReports();
        list.splice(Number(del.dataset.reportDel), 1);
        UI.writeReports(list);
        UI.renderReportList();
    });
    UI.renderReportEntry();

    /* 封杀名单：表单提交、删条目、导出代码 */
    const blockModal = UI.blockModal;
    const closeBlock = () => UI.hideModal(blockModal);
    $('footBlockBtn').addEventListener('click', () => UI.openBlock());
    $('closeBlockBtn').addEventListener('click', closeBlock);
    $('closeBlockFootBtn').addEventListener('click', closeBlock);
    blockModal.addEventListener('click', (e) => { if (e.target === blockModal) closeBlock(); });
    $('blockForm').addEventListener('submit', (e) => {
        e.preventDefault();
        UI.submitBlock();
    });
    /* 原因那栏想换行就换行，回车提交留给 Ctrl/⌘+Enter */
    $('blockReason').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            UI.submitBlock();
        }
    });
    $('blockBody').addEventListener('click', (e) => {
        const del = e.target.closest('[data-block-del]');
        if (del) UI.removeBlock(Number(del.dataset.blockDel));
    });
    $('copyBlockCodeBtn').addEventListener('click', () => {
        const code = UI.blockCode();
        window.copyText(code)
            .then(() => UI.showToast('已复制，贴进 js/blocklist.js 即可全站生效'))
            .catch(() => UI.showToast('复制失败，可长按选择'));
    });
    UI.renderBlockEntry();

    document.addEventListener('keydown', (e) => {
        const open = [reportModal, blockModal, modal, imgPreviewModal].find(m => m.classList.contains('show'));
        if (e.key === 'Escape') {
            if (imgPreviewModal.classList.contains('show')) UI.closePreview();
            else if (reportModal.classList.contains('show')) closeReports();
            else if (blockModal.classList.contains('show')) closeBlock();
            else if (modal.classList.contains('show')) closeModal();
            else if (searchInput.value) {
                searchInput.value = '';
                clearSearchBtn.classList.remove('show');
                state.keyword = ''; state.page = 1;
                UI.renderCards();
            }
            return;
        }
        /* 桌面顺手键：/ 直接搜，Esc 退出 */
        if (e.key === '/' && !open) {
            const el = document.activeElement;
            const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
            if (typing) return;
            e.preventDefault();
            searchInput.focus();
            searchInput.select();
            return;
        }
        if (e.key === 'Tab') {
            if (!open) return;
            const f = UI.focusables(open);
            if (!f.length) return;
            const first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });

    /* 手机滚动到很深处时，搜索框早就出屏了：吸顶条上留一个小放大镜 */
    const navSearchBtn = $('navSearchBtn');
    if (navSearchBtn) {
        navSearchBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            searchInput.focus({ preventScroll: true });
        });
    }

    const footCount = $('footCount');
    if (footCount) {
        const items = window.App.allMainEpisodes.reduce((s, ep) => s + ep.items.length, 0);
        footCount.textContent = `共 ${items} 件 · ${window.App.allMainEpisodes.length} 期`;
    }

    readUrlState(searchInput, clearSearchBtn);
    UI.refreshAll();
});