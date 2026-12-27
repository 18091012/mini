(function () {
  const SUPABASE_URL = "https://eshajwvszczcttumhpil.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_8n5oTL7o-yxmtOP8CRbgrw_UzuLPNvO";

  const sb = (window.supabase && SUPABASE_URL.startsWith("http") && SUPABASE_ANON_KEY.length > 10)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  const PAGE_TYPE = document.body?.dataset?.page || "lobby";
  const gameModules = {};

  const POINT_GAME_TYPES = new Set(["holdem", "seotda", "roulette", "lotto"]);
  const LUCK_GAME_TYPES = new Set(["roulette", "lotto", "simon", "yahtzee"]);
  const HOLDEM_POINTS_MAP = { 1: 11, 2: 5, 3: 2, 4: -3, 5: -3, 6: -3, 7: -3, 8: -3, 9: -3 };
  const SEOTDA_POINTS_MAP = { 1: 3, 2: -1, 3: -1, 4: -1 };
  const HOLDEM_HAND_FALLBACK_RANK = {
    "하이카드": 0, "원페어": 1, "투페어": 2, "트리플": 3, "스트레이트": 4,
    "플러시": 5, "풀하우스": 6, "포카드": 7, "스티플": 8, "로티플": 9
  };

  const BUNDLE_KEYS = [
    "word", "sudoku", "baseball", "nonogram", "crowns", "numberlink",
    "holdem", "seotda", "roulette", "lotto", "reaction", "simon", "yahtzee", "teemo"
  ];
  const RECORD_SELECT_COLS = "user_id, player_name, game_type, mode, target_word, attempts, is_win, clear_seconds, placement, knockouts, created_at";

  const hubState = {
    currentUser: null,
    pendingAction: null,
    cachedAllRecords: [],
    cachedBotStats: {},
    activeBundle: {
      updatedAt: 0,
      word: null, sudoku: null, baseball: null, nonogram: null, crowns: null, numberlink: null,
      holdem: null, seotda: null, roulette: null, lotto: null, reaction: null, simon: null, yahtzee: null, teemo: null
    },
    selectedStatsGame: PAGE_TYPE === "lobby" ? "lobby" : PAGE_TYPE,
    activeStatsSubTab: "my",
    rankFilter: "all",
    rankSort: "wins",
    rankingFetchSeq: 0
  };

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function getStorageKey(prefix, userId) {
    return `hub_${prefix}_v2_${userId || "guest"}`;
  }

  function getUserDisplayName(user) {
    if (!user) return "게스트";
    const meta = user.user_metadata || {};
    return (
      meta.full_name || meta.name || meta.nickname ||
      meta.kakao_account?.profile?.nickname || meta.properties?.nickname ||
      meta.user_name || user.email || "카카오 유저"
    );
  }

  function syncUserNameLabels() {
    const name = getUserDisplayName(hubState.currentUser);
    const badge = document.getElementById("user-badge-lobby");
    if (badge) badge.textContent = `${name} 님`;
    const statsUserLabel = document.getElementById("stats-user-label");
    if (statsUserLabel && !statsUserLabel.textContent.trim()) statsUserLabel.textContent = name;
  }

  function getWinRate(wins, played) {
    return played > 0 ? Math.round((wins / played) * 100) : 0;
  }

  function formatSec(sec) {
    if (sec === null || sec === undefined || Number.isNaN(Number(sec))) return "--:--";
    const total = Math.max(0, Math.floor(Number(sec)));
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }

  function parseTs(v) {
    if (typeof v === "number") return v;
    if (typeof v === "string") {
      const d = Date.parse(v);
      return Number.isNaN(d) ? 0 : d;
    }
    return 0;
  }

  function showToast(msg, duration = 2000) {
    const wrap = document.getElementById("toast-container");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "bg-zinc-100 text-zinc-950 font-bold text-xs sm:text-sm px-4 py-2 rounded-xl shadow-xl transition-all duration-200 text-center";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.classList.add("opacity-0", "-translate-y-2");
      setTimeout(() => el.remove(), 200);
    }, duration);
  }

  function getLobbyBadgeArg(gType) {
    const uid = hubState.currentUser?.id;
    if (gType === "roulette" || gType === "lotto" || gType === "reaction") {
      return uid ? hubState.cachedAllRecords.filter((r) => r.user_id === uid && r.game_type === gType) : [];
    }
    return hubState.activeBundle[gType];
  }

  function refreshLobbyBadges() {
    if (PAGE_TYPE !== "lobby") return;
    Object.entries(gameModules).forEach(([gType, mod]) => {
      if (typeof mod.updateLobbyBadge === "function") mod.updateLobbyBadge(getLobbyBadgeArg(gType));
    });
  }

  function registerGame(gameType, hooks) {
    gameModules[gameType] = hooks || {};
    if (hubState.currentUser && hubState.activeBundle[gameType] && typeof hooks.applySavedState === "function") {
      hooks.applySavedState(hubState.activeBundle[gameType]);
      if (PAGE_TYPE === gameType && typeof hooks.renderAll === "function") hooks.renderAll();
    }
    if (PAGE_TYPE === "lobby" && typeof hooks.updateLobbyBadge === "function") {
      hooks.updateLobbyBadge(getLobbyBadgeArg(gameType));
    }
  }

  async function persistActiveBundle() {
    if (!hubState.currentUser) return;
    const nowMs = Date.now();
    const nextBundle = { updatedAt: nowMs };
    BUNDLE_KEYS.forEach((k) => {
      nextBundle[k] = gameModules[k]?.getSnapshot ? gameModules[k].getSnapshot() : hubState.activeBundle[k];
      if (nextBundle[k] && !nextBundle[k].updatedAt) nextBundle[k].updatedAt = nowMs;
    });
    hubState.activeBundle = nextBundle;

    try {
      localStorage.setItem(getStorageKey("active_bundle", hubState.currentUser.id), JSON.stringify(nextBundle));
    } catch (_) {}

    if (sb) {
      const { error } = await sb.from("active_games").upsert({
        user_id: hubState.currentUser.id,
        game_state: nextBundle,
        updated_at: new Date(nowMs).toISOString()
      }, { onConflict: "user_id" });
      if (error) console.warn("active_games 저장 실패:", error.message);
    }
    refreshLobbyBadges();
  }

  async function fetchAllRecordsFromDb() {
    if (!sb) return null;
    const PAGE_SIZE = 1000;
    let from = 0;
    const all = [];
    while (true) {
      const { data, error } = await sb
        .from("game_records")
        .select(RECORD_SELECT_COLS)
        .order("created_at", { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error) {
        console.warn("game_records 조회 실패:", error.message);
        return null;
      }
      if (!Array.isArray(data) || data.length === 0) break;
      all.push(...data);
      if (data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
    return all;
  }

  async function insertRecordToSupabase(payload) {
    if (!sb || !hubState.currentUser) return;
    const { error } = await sb.from("game_records").insert({
      user_id: hubState.currentUser.id,
      player_name: getUserDisplayName(hubState.currentUser),
      ...payload
    });
    if (error) {
      console.warn("game_records 저장 실패:", error.message);
      showToast("DB 기록 저장에 실패했습니다.");
      return;
    }
    const recData = await fetchAllRecordsFromDb();
    if (recData) hubState.cachedAllRecords = recData;
    refreshLobbyBadges();
    const statsBridge = window.__HubStats;
    const modalStats = document.getElementById("modal-stats");
    if (statsBridge && modalStats && !modalStats.classList.contains("hidden")) {
      statsBridge.renderMyStatsPanel(hubState.selectedStatsGame);
      if (hubState.activeStatsSubTab === "ranking") statsBridge.drawRankingForType(hubState.selectedStatsGame);
    }
  }

  async function recordBotResults(gameType, results) {
    if (!sb || !Array.isArray(results) || results.length === 0) return;
    const { error } = await sb.rpc("record_bot_results", { p_game_type: gameType, p_results: results });
    if (error) {
      console.warn("bot_stats 저장 실패:", error.message);
      showToast(`봇 기록 저장 실패: ${error.message}`, 3500);
      return;
    }
    const { data: botData } = await sb
      .from("bot_stats")
      .select("game_type, bot_id, played, wins, rank_sum, points, best_hand, knockouts")
      .eq("game_type", gameType);
    if (Array.isArray(botData)) hubState.cachedBotStats[gameType] = botData;
  }

  async function loadCloudDataForUser(userId) {
    if (sb) {
      const recData = await fetchAllRecordsFromDb();
      if (recData) hubState.cachedAllRecords = recData;

      const { data: botData, error: botError } = await sb
        .from("bot_stats")
        .select("game_type, bot_id, played, wins, rank_sum, points, best_hand, knockouts")
        .in("game_type", ["holdem", "seotda"]);
      if (botError) console.warn("bot_stats 조회 실패:", botError.message);
      else if (Array.isArray(botData)) {
        hubState.cachedBotStats.holdem = botData.filter((r) => r.game_type === "holdem");
        hubState.cachedBotStats.seotda = botData.filter((r) => r.game_type === "seotda");
      }
    }

    let localBundle = null;
    try {
      const raw = localStorage.getItem(getStorageKey("active_bundle", userId));
      if (raw) localBundle = JSON.parse(raw);
    } catch (_) {}

    let cloudBundle = null;
    let cloudTs = 0;
    if (sb) {
      const { data: ag } = await sb.from("active_games").select("game_state, updated_at").eq("user_id", userId).maybeSingle();
      if (ag?.game_state) {
        cloudBundle = ag.game_state;
        cloudTs = parseTs(ag.updated_at);
      }
    }

    const bLocalTs = localBundle ? parseTs(localBundle.updatedAt) : 0;
    const bCloudTs = cloudBundle ? Math.max(parseTs(cloudBundle.updatedAt), cloudTs) : 0;
    const chosen = (cloudBundle && (!localBundle || bCloudTs >= bLocalTs)) ? cloudBundle : localBundle;

    const nextBundle = { updatedAt: parseTs(chosen?.updatedAt) || Date.now() };
    BUNDLE_KEYS.forEach((k) => { nextBundle[k] = chosen?.[k] || null; });
    hubState.activeBundle = nextBundle;

    Object.entries(gameModules).forEach(([gType, mod]) => {
      if (typeof mod.onUserDataLoaded === "function") {
        mod.onUserDataLoaded({
          userId,
          records: hubState.cachedAllRecords.filter((r) => r.user_id === userId),
          savedGame: hubState.activeBundle[gType] || null
        });
      } else if (typeof mod.applySavedState === "function" && hubState.activeBundle[gType]) {
        mod.applySavedState(hubState.activeBundle[gType]);
      }
    });

    refreshLobbyBadges();
    await persistActiveBundle();
  }

  function closeAllModals() {
    ["modal-forfeit", "modal-result", "modal-help", "modal-stats"].forEach((id) => {
      document.getElementById(id)?.classList.add("hidden");
    });
  }

  function runWithForfeitGuard(actionFn, messageHtml) {
    const mod = gameModules[PAGE_TYPE];
    if (mod && typeof mod.needsForfeit === "function" && mod.needsForfeit()) {
      hubState.pendingAction = async () => {
        if (typeof mod.onForfeitConfirmed === "function") await mod.onForfeitConfirmed();
        await actionFn();
      };
      const descEl = document.getElementById("forfeit-desc");
      if (descEl && messageHtml) descEl.innerHTML = messageHtml;
      document.getElementById("modal-forfeit")?.classList.remove("hidden");
      return;
    }
    actionFn();
  }

  async function flushAndNavigate(targetUrl) {
    try { if (hubState.currentUser) await persistActiveBundle(); } catch (_) {}
    location.href = targetUrl;
  }

  function getUserRecordsByType(gType) {
    const uid = hubState.currentUser?.id;
    if (!uid) return [];
    return hubState.cachedAllRecords.filter((r) => {
      if (r.user_id !== uid) return false;
      if (gType === "lobby") return true;
      return (r.game_type || "word") === gType;
    });
  }

  async function startKakaoSignIn() {
    const st = document.getElementById("auth-gate-status");
    if (!sb) { if (st) st.textContent = "Supabase 초기화 실패"; return; }
    if (st) st.textContent = "카카오 로그인으로 이동 중...";
    const { error } = await sb.auth.signInWithOAuth({
      provider: "kakao",
      options: { redirectTo: window.location.origin, scopes: "profile_nickname profile_image" }
    });
    if (error && st) st.textContent = "로그인 오류: " + error.message;
  }

  async function signOutKakao() {
    if (!sb) return;
    Object.values(gameModules).forEach((mod) => { if (typeof mod.onBeforeSignOut === "function") mod.onBeforeSignOut(); });
    await sb.auth.signOut();
    hubState.currentUser = null;
    hubState.cachedAllRecords = [];
    closeAllModals();
    document.getElementById("auth-gate")?.classList.remove("hidden");
    document.getElementById("app-shell")?.classList.add("hidden");
    const st = document.getElementById("auth-gate-status");
    if (st) st.textContent = "로그아웃되었습니다.";
  }

  function bindCommonEvents() {
    document.getElementById("btn-gate-kakao-login")?.addEventListener("click", startKakaoSignIn);
    document.getElementById("btn-kakao-logout")?.addEventListener("click", signOutKakao);

    const homeTarget = PAGE_TYPE === "lobby" ? "./index.html" : "../index.html";
    const gamePrefix = PAGE_TYPE === "lobby" ? "./games" : ".";
    document.getElementById("btn-lobby")?.addEventListener("click", () => flushAndNavigate(homeTarget));
    ["word", "sudoku", "baseball", "nonogram", "crowns", "numberlink", "holdem", "seotda", "roulette", "lotto", "reaction", "simon", "yahtzee", "teemo"].forEach((id) => {
      document.getElementById(`card-select-${id}`)?.addEventListener("click", () => { location.href = `${gamePrefix}/${id}.html`; });
    });

    document.getElementById("btn-new-game")?.addEventListener("click", () => {
      const mod = gameModules[PAGE_TYPE];
      if (!mod?.startNewGame) return;
      const msg = typeof mod.getForfeitMessage === "function"
        ? mod.getForfeitMessage("새 게임")
        : "진행 중인 판이 있습니다. 새 게임을 시작하면 현재 판은 <strong>패배</strong>로 기록됩니다.";
      runWithForfeitGuard(async () => { await mod.startNewGame(); }, msg);
    });

    document.getElementById("btn-cancel-forfeit")?.addEventListener("click", () => { hubState.pendingAction = null; document.getElementById("modal-forfeit")?.classList.add("hidden"); });
    document.getElementById("btn-confirm-forfeit")?.addEventListener("click", async () => { const act = hubState.pendingAction; hubState.pendingAction = null; document.getElementById("modal-forfeit")?.classList.add("hidden"); if (act) await act(); });

    document.getElementById("btn-help")?.addEventListener("click", () => window.__HubStats?.openHelpModal?.());
    document.getElementById("btn-close-help")?.addEventListener("click", closeAllModals);
    document.getElementById("btn-confirm-help")?.addEventListener("click", closeAllModals);

    document.getElementById("btn-stats")?.addEventListener("click", () => window.__HubStats?.openStatsModal?.());
    document.getElementById("btn-close-stats")?.addEventListener("click", closeAllModals);
    document.getElementById("tab-my-stats")?.addEventListener("click", () => {
      hubState.activeStatsSubTab = "my";
      window.__HubStats?.syncStatsSubTabButtons?.();
      window.__HubStats?.renderMyStatsPanel?.(hubState.selectedStatsGame);
    });
    document.getElementById("tab-ranking")?.addEventListener("click", async () => {
      hubState.activeStatsSubTab = "ranking";
      window.__HubStats?.syncStatsSubTabButtons?.();
      await window.__HubStats?.fetchAndDrawRanking?.(true);
    });
    document.getElementById("btn-refresh-ranking")?.addEventListener("click", () => window.__HubStats?.fetchAndDrawRanking?.(true));

    ["modal-forfeit", "modal-result", "modal-help", "modal-stats"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", (e) => {
        if (e.target.id === id) { if (id === "modal-forfeit") hubState.pendingAction = null; closeAllModals(); }
      });
    });
  }

  (async function init() {
    bindCommonEvents();
    if (!sb) {
      const st = document.getElementById("auth-gate-status");
      if (st) st.textContent = "Supabase 클라이언트가 초기화되지 않았습니다.";
      return;
    }

    const handleAuthenticated = async (user) => {
      hubState.currentUser = user;
      document.getElementById("auth-gate")?.classList.add("hidden");
      document.getElementById("app-shell")?.classList.remove("hidden");
      syncUserNameLabels();
      await loadCloudDataForUser(user.id);
      if (PAGE_TYPE !== "lobby" && typeof gameModules[PAGE_TYPE]?.renderAll === "function") gameModules[PAGE_TYPE].renderAll();
    };

    const { data: { session } } = await sb.auth.getSession();
    if (session?.user) await handleAuthenticated(session.user);
    else {
      const st = document.getElementById("auth-gate-status");
      if (st) st.textContent = "카카오 계정으로 로그인 후 게임을 시작할 수 있습니다.";
    }

    sb.auth.onAuthStateChange(async (_ev, sess) => {
      if (sess?.user && (!hubState.currentUser || hubState.currentUser.id !== sess.user.id)) await handleAuthenticated(sess.user);
      else if (!sess?.user) {
        hubState.currentUser = null;
        Object.values(gameModules).forEach((mod) => { if (typeof mod.onBeforeSignOut === "function") mod.onBeforeSignOut(); });
        document.getElementById("auth-gate")?.classList.remove("hidden");
        document.getElementById("app-shell")?.classList.add("hidden");
      }
    });
  })();

  window.__HubInternal = {
    sb, PAGE_TYPE, gameModules, POINT_GAME_TYPES, LUCK_GAME_TYPES,
    HOLDEM_POINTS_MAP, SEOTDA_POINTS_MAP, HOLDEM_HAND_FALLBACK_RANK,
    hubState, setText, getStorageKey, getUserDisplayName, getWinRate, formatSec, parseTs,
    showToast, closeAllModals, runWithForfeitGuard, registerGame, persistActiveBundle,
    fetchAllRecordsFromDb, insertRecordToSupabase, recordBotResults, getUserRecordsByType
  };
})();
