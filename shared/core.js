(function () {
  const internal = window.__HubInternal;
  const stats = window.__HubStats;

  if (!internal) {
    console.warn("core-hub.js가 먼저 로드되어야 합니다.");
    return;
  }

  const {
    PAGE_TYPE,
    HOLDEM_POINTS_MAP,
    SEOTDA_POINTS_MAP,
    hubState,
    getStorageKey,
    getUserDisplayName,
    getWinRate,
    formatSec,
    parseTs,
    showToast,
    closeAllModals,
    runWithForfeitGuard,
    registerGame,
    persistActiveBundle,
    insertRecordToSupabase,
    recordBotResults,
    getUserRecordsByType
  } = internal;

  window.GameHub = {
    pageType: PAGE_TYPE,
    HOLDEM_POINTS_MAP,
    SEOTDA_POINTS_MAP,
    getCurrentUser: () => hubState.currentUser,
    getStorageKey,
    getUserDisplayName,
    getWinRate,
    formatSec,
    parseTs,
    showToast,
    closeAllModals,
    runWithForfeitGuard,
    registerGame,
    persistActiveBundle,
    insertRecordToSupabase,
    recordBotResults,
    getUserRecordsByType,
    getSavedGameByType: (gType) => hubState.activeBundle[gType] || null,
    getBotStatsByGame: (gType) => hubState.cachedBotStats[gType] || [],
    openHelpModal: () => stats?.openHelpModal?.(),
    openStatsModal: () => stats?.openStatsModal?.(),
    refreshStatsPanel: (gType = hubState.selectedStatsGame) => stats?.renderMyStatsPanel?.(gType),
    refreshRanking: (force = true) => stats?.fetchAndDrawRanking?.(force)
  };
})();
