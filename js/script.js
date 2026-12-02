// ==========================================
// 入口：事件绑定与控制器
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const { state, syncUrl, readUrlState } = window.App;
    const UI = window.UI;

    const $ = (id) => document.getElementById(id);
    const mainTabs = $('mainTabs'), groupNavArea = $('groupNavArea'), fixedNavArea = $('fixedNavArea');
    const mainNav = $('mainNav'), cardGrid = $('cardGrid');
    const searchInput = $('searchInput'), clearSearchBtn = $('clearSearchBtn');
    const paginationContainer = $('pagination');
    const backToTopBtn = $('backToTop');
    const modal = UI.modal, imgPreviewModal = UI.imgPreviewModal;

    const storage = {
        get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
        set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } }
    };

    function resetFilters({ keepTab = false } = {}) {
        if (!keepTab) state.tab = 'main';
        Object.assign(state, { mode: 'episode', episode: 'all', category: 'all', group: 'all', keyword: '', page: 1 });
        searchInput.value = '';
        clearSearchBtn.classList.remove('show');
    }

    mainTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || btn.classList.contains('active')) return;
        state.tab = btn.dataset.tab;
        resetFilters({ keepTab: true });
        UI.refreshAll();
        
        // 只有主 Tab 才有横向导航，避免报错或无效滑动
        if (state.tab === 'main') {
            mainNav.scrollTo({ left: 0, behavior: 'smooth' });
        }
    });

    fixedNavArea.addEventListener('click', (e) => {
        if (e.target.closest('#toggleModeBtn')) {
            state.mode = state.mode === 'episode' ? 'category' : 'episode';
            Object.assign(state, { episode: 'all', category: 'all', page: 1 });
            UI.refreshAll();
            mainNav.scrollTo({ left: 0, behavior: 'smooth' });
        }
    });

    groupNavArea.addEventListener('change', (e) => {
        if (e.target.id === 'groupSelect') {
            Object.assign(state, { group: e.target.value, episode: 'all', category: 'all', page: 1 });
            UI.renderNav();
            UI.renderCards();
        }
    });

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
        UI.renderNav();
        UI.renderCards();
    });

    cardGrid.addEventListener('click', (e) => {
        if (e.target.closest('.es-reset')) {
            resetFilters();
            UI.refreshAll();
            return;
        }
        const epBtn = e.target.closest('.btn-episode');
        if (epBtn) {
            const targetEp = epBtn.dataset.episode;
            const targetData = window.App.database.find(e => e.episode === targetEp);
            const tabType = targetData ? targetData.type : 'main';
            state.tab = tabType;
            Object.assign(state, { mode: 'episode', episode: targetEp, category: 'all', keyword: '', page: 1, group: 'all' });
            searchInput.value = '';
            clearSearchBtn.classList.remove('show');
            if (tabType === 'main') {
                for (let i = 0; i < window.App.episodeGroups.length; i++) {
                    const g = window.App.episodeGroups[i];
                    if (window.App.allMainEpisodes.slice(g.startIndex, g.endIndex + 1).some(ep => ep.episode === targetEp)) {
                        state.group = i.toString();
                        break;
                    }
                }
            }
            UI.refreshAll();
            setTimeout(() => {
                const active = mainNav.querySelector('.active');
                if (active) mainNav.scrollTo({ left: active.offsetLeft - mainNav.clientWidth / 2 + active.clientWidth / 2, behavior: 'smooth' });
            }, 50);
            return;
        }
        const img = e.target.closest('img.preview-trigger');
        if (img) UI.openPreview(img.src);

        const copyBtn = e.target.closest('.copy-btn');
        if (copyBtn) {
            e.preventDefault();
            const text = copyBtn.dataset.copy || '';
            if (!text) return;
            window.copyText(text).then(() => {
                copyBtn.classList.add('is-done');
                copyBtn.innerHTML = window.icons.check;
                clearTimeout(copyBtn._tt);
                copyBtn._tt = setTimeout(() => { copyBtn.classList.remove('is-done'); copyBtn.innerHTML = window.icons.copy; }, 1500);
                UI.showToast(`已复制：${text.length > 14 ? text.slice(0, 14) + '…' : text}`);
            }).catch(() => UI.showToast('复制失败，可长按品牌名手动选择'));
        }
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

    window.addEventListener('scroll', () => backToTopBtn.classList.toggle('show', window.scrollY > 300));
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

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (imgPreviewModal.classList.contains('show')) UI.closePreview();
            else if (modal.classList.contains('show')) closeModal();
            return;
        }
        if (e.key === 'Tab') {
            const open = [modal, imgPreviewModal].find(m => m.classList.contains('show'));
            if (!open) return;
            const f = [...open.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
                .filter(el => !el.disabled && el.offsetParent !== null);
            if (!f.length) return;
            const first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });

    const syncLock = () => document.body.classList.toggle('modal-open',
        modal.classList.contains('show') || imgPreviewModal.classList.contains('show'));
    [modal, imgPreviewModal].forEach(el =>
        new MutationObserver(syncLock).observe(el, { attributes: true, attributeFilter: ['class'] }));

    const footCount = $('footCount');
    if (footCount) {
        const items = window.App.allMainEpisodes.reduce((s, ep) => s + ep.items.length, 0);
        footCount.textContent = `共 ${items} 件 · ${window.App.allMainEpisodes.length} 期`;
    }

    readUrlState(searchInput, clearSearchBtn);
    UI.renderPlatformStats();
    UI.renderRecStats();
    UI.refreshAll();
});