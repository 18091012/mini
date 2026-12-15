(function () {
  const SUPABASE_URL = "https://eshajwvszczcttumhpil.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_8n5oTL7o-yxmtOP8CRbgrw_UzuLPNvO";

  const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  const GAME_META = {
    word:     { title: "단어추리", page: "games/word.html" },
    sudoku:   { title: "스도쿠",   page: "games/sudoku.html" },
    baseball: { title: "숫자야구", page: "games/baseball.html" },
    nonogram: { title: "노노그램", page: "games/nonogram.html" }
  };

  const GAME_ORDER = ["word", "sudoku", "baseball", "nonogram"];

  const rawPage = document.body?.dataset?.page || "lobby";
  const pageType = ["lobby", ...GAME_ORDER].includes(rawPage) ? rawPage : "lobby";
  const basePrefix = pageType === "lobby" ? "./" : "../";

  const hub = {
    pageType,
    GAME_META,
    GAME_ORDER,
    games: {},
    currentUser: null,
    cachedAllRecords: [],
    activeStatsGame: GAME_ORDER.includes(pageType) ? pageType : "word",
    activeHelpGame: GAME_ORDER.includes(pageType) ? pageType : "word",
    activeStatsTab: "my",
    activeRankFilter: "all",
    activeRankSort: "wins",
    pendingForfeitAction: null,
    isBooting: true
  };

  function getPageUrl(target) {
    if (target === "lobby") return `${basePrefix}index.html`;
    return `${basePrefix}${GAME_META[target]?.page || "index.html"}`;
  }

  function getStorageKey(prefix, userId = hub.currentUser?.id) {
    return `hub_${prefix}_v2_${userId || "guest"}`;
  }

  function parseTs(v) {
    if (!v) return 0;
    if (typeof v === "number") return v;
    const t = Date.parse(v);
    return Number.isNaN(t) ? 0 : t;
  }

  function formatSec(sec) {
    if (sec === null || sec === undefined || Number.isNaN(Number(sec))) return "--:--";
    const total = Math.max(0, Math.floor(Number(sec)));
    const m = String(Math.floor(total / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function getWinRate(wins, played) {
    if (!played) return 0;
    return Math.round((wins / played) * 100);
  }

  function showToast(msg, duration = 2000) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "bg-zinc-100 text-zinc-950 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-xl transition-all duration-200 text-center";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add("opacity-0", "-translate-y-2");
      setTimeout(() => el.remove(), 220);
    }, duration);
  }

  function getDisplayNickname(user = hub.currentUser) {
    if (!user) return "게스트";
    const meta = user.user_metadata || {};
    const kakaoNick =
      meta.kakao_account?.profile?.nickname ||
      meta.properties?.nickname ||
      meta.name ||
      meta.full_name ||
      meta.nickname ||
      meta.user_name ||
      meta.preferred_username;
    if (kakaoNick && String(kakaoNick).trim()) return String(kakaoNick).trim();
    if (user.email) return user.email.split("@")[0];
    return `카카오_${String(user.id || "").slice(0, 6)}`;
  }

  function syncUserNicknameLabels() {
    const nick = getDisplayNickname(hub.currentUser);
    const lobbyBadge = document.getElementById("user-badge-lobby");
    if (lobbyBadge) lobbyBadge.textContent = `${nick}님`;
    const statsUserLabel = document.getElementById("stats-user-label");
    if (statsUserLabel && !statsUserLabel.textContent.trim()) {
      statsUserLabel.textContent = nick;
    }
  }

  function closeAllModals() {
    ["modal-forfeit", "modal-result", "modal-help", "modal-stats"].forEach((id) => {
      document.getElementById(id)?.classList.add("hidden");
    });
  }

  function setAuthGateVisible(showGate, statusText = "") {
    const gate = document.getElementById("auth-gate");
    const shell = document.getElementById("app-shell");
    const statusEl = document.getElementById("auth-gate-status");
    if (statusEl && statusText) statusEl.textContent = statusText;
    if (showGate) {
      gate?.classList.remove("hidden");
      shell?.classList.add("hidden");
      shell?.classList.remove("flex");
    } else {
      gate?.classList.add("hidden");
      shell?.classList.remove("hidden");
      shell?.classList.add("flex");
    }
  }

  async function signInWithKakao() {
    if (!supabaseClient) {
      showToast("Supabase 클라이언트를 초기화할 수 없습니다.");
      return;
    }
    setAuthGateVisible(true, "카카오 로그인 페이지로 이동 중...");
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "kakao",
      options: { redirectTo }
    });
    if (error) {
      setAuthGateVisible(true, `로그인 오류: ${error.message}`);
      showToast("카카오 로그인 시작에 실패했습니다.");
    }
  }

  async function signOutKakao() {
    Object.values(hub.games).forEach((g) => g.onBeforeSignOut?.());
    if (supabaseClient) await supabaseClient.auth.signOut();
    hub.currentUser = null;
    hub.cachedAllRecords = [];
    setAuthGateVisible(true, "로그아웃되었습니다. 카카오로 다시 로그인해 주세요.");
  }

  function readLocalActiveBundle(userId = hub.currentUser?.id) {
    try {
      const raw = localStorage.getItem(getStorageKey("active_bundle", userId));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeLocalActiveBundle(bundle, userId = hub.currentUser?.id) {
    try {
      localStorage.setItem(getStorageKey("active_bundle", userId), JSON.stringify(bundle));
    } catch (_) {}
  }

  function buildCurrentActiveBundle() {
    const prev = readLocalActiveBundle() || {};
    const bundle = { ...prev };
    for (const gKey of GAME_ORDER) {
      const snap = hub.games[gKey]?.getSnapshot?.();
      if (snap) bundle[gKey] = snap;
    }
    return bundle;
  }

  async function persistActiveBundle() {
    if (!hub.currentUser) return;
    const bundle = buildCurrentActiveBundle();
    writeLocalActiveBundle(bundle, hub.currentUser.id);
    if (!supabaseClient) return;
    try {
      await supabaseClient.from("active_games").upsert(
        {
          user_id: hub.currentUser.id,
          nickname: getDisplayNickname(hub.currentUser),
          game_state: bundle,
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_id" }
      );
    } catch (_) {}
  }

  function mergeBundleIntoGames(bundle) {
    if (!bundle || typeof bundle !== "object") return;
    for (const gKey of GAME_ORDER) {
      const localSnap = bundle[gKey];
      if (!localSnap) continue;
      if (pageType === gKey) {
        hub.games[gKey]?.applySavedState?.(localSnap);
      } else {
        hub.games[gKey]?.updateLobbyBadge?.(localSnap);
      }
    }
  }

  async function fetchMyRecordsFromSupabase(userId) {
    if (!supabaseClient || !userId) return [];
    try {
      const { data, error } = await supabaseClient
        .from("game_records")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) return [];
      return data || [];
    } catch (_) {
      return [];
    }
  }

  async function fetchCloudActiveBundle(userId) {
    if (!supabaseClient || !userId) return null;
    try {
      const { data, error } = await supabaseClient
        .from("active_games")
        .select("game_state, updated_at")
        .eq("user_id", userId)
        .maybeSingle();
      if (error || !data?.game_state) return null;
      return {
        state: data.game_state,
        cloudUpdatedAt: parseTs(data.updated_at)
      };
    } catch (_) {
      return null;
    }
  }

  async function insertRecordToSupabase(payload) {
    if (!supabaseClient || !hub.currentUser) return;
    try {
      const { error } = await supabaseClient.from("game_records").insert({
        user_id: hub.currentUser.id,
        nickname: getDisplayNickname(hub.currentUser),
        ...payload
      });
      if (!error) {
        hub.cachedAllRecords = await fetchMyRecordsFromSupabase(hub.currentUser.id);
      }
    } catch (_) {}
  }

  async function loadUserWorkspace(user) {
    hub.currentUser = user;
    syncUserNicknameLabels();

    const localBundle = readLocalActiveBundle(user.id) || {};
    const records = await fetchMyRecordsFromSupabase(user.id);
    hub.cachedAllRecords = records;

    for (const gKey of GAME_ORDER) {
      hub.games[gKey]?.onUserDataLoaded?.({
        userId: user.id,
        records,
        savedGame: localBundle[gKey] || null
      });
    }

    const cloud = await fetchCloudActiveBundle(user.id);
    const merged = { ...localBundle };
    if (cloud?.state) {
      for (const gKey of GAME_ORDER) {
        const cSnap = cloud.state[gKey];
        const lSnap = localBundle[gKey];
        const cTs = parseTs(cSnap?.updatedAt) || cloud.cloudUpdatedAt;
        const lTs = parseTs(lSnap?.updatedAt);
        if (cSnap && (!lSnap || cTs > lTs)) {
          merged[gKey] = cSnap;
        }
      }
      writeLocalActiveBundle(merged, user.id);
    }
    mergeBundleIntoGames(merged);

    if (pageType === "lobby") {
      for (const gKey of GAME_ORDER) {
        hub.games[gKey]?.updateLobbyBadge?.(merged[gKey] || null);
      }
    } else {
      hub.games[pageType]?.renderAll?.();
    }
  }

  function needsForfeitOnCurrentPage() {
    if (!GAME_ORDER.includes(pageType)) return false;
    return Boolean(hub.games[pageType]?.needsForfeit?.());
  }

  function getForfeitMessageOnCurrentPage(actionLabel) {
    const custom = hub.games[pageType]?.getForfeitMessage?.(actionLabel);
    if (custom) return custom;
    return `진행 중인 판이 있습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`;
  }

  async function confirmCurrentPageForfeit() {
    if (!GAME_ORDER.includes(pageType)) return;
    await hub.games[pageType]?.onForfeitConfirmed?.();
    await persistActiveBundle();
  }

  function runWithForfeitGuard(actionFn, customWarningHtml = null) {
    if (needsForfeitOnCurrentPage()) {
      hub.pendingForfeitAction = actionFn;
      const desc = document.getElementById("forfeit-desc");
      if (desc) {
        desc.innerHTML = customWarningHtml || getForfeitMessageOnCurrentPage("계속 진행");
      }
      document.getElementById("modal-forfeit")?.classList.remove("hidden");
      return;
    }
    actionFn();
  }

  function navigateToPage(target) {
    if (target === pageType) return;
    const go = () => {
      window.location.href = getPageUrl(target);
    };
    if (GAME_ORDER.includes(pageType) && needsForfeitOnCurrentPage()) {
      hub.pendingForfeitAction = async () => {
        await confirmCurrentPageForfeit();
        go();
      };
      const desc = document.getElementById("forfeit-desc");
      if (desc) {
        const label = target === "lobby" ? "홈으로 이동" : `${GAME_META[target]?.title || "다른 게임"}으로 이동`;
        desc.innerHTML = getForfeitMessageOnCurrentPage(label);
      }
      document.getElementById("modal-forfeit")?.classList.remove("hidden");
      return;
    }
    go();
  }

  function renderHelpTabsAndBody() {
    const gKey = GAME_ORDER.includes(hub.activeHelpGame) ? hub.activeHelpGame : "word";
    const tabsEl = document.getElementById("help-game-tabs");
    if (tabsEl) {
      tabsEl.innerHTML = "";
      GAME_ORDER.forEach((k) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = GAME_META[k].title;
        btn.className = k === gKey
          ? "py-1.5 rounded-lg bg-zinc-700 text-white transition"
          : "py-1.5 rounded-lg text-zinc-400 hover:text-white transition";
        btn.addEventListener("click", () => {
          hub.activeHelpGame = k;
          renderHelpTabsAndBody();
        });
        tabsEl.appendChild(btn);
      });
    }

    const help = hub.games[gKey]?.getHelpContent?.() || {
      title: `${GAME_META[gKey]?.title || "게임"} 규칙`,
      html: "<p>규칙 정보를 불러오는 중입니다.</p>"
    };
    const titleEl = document.getElementById("help-title");
    const bodyEl = document.getElementById("help-body");
    if (titleEl) titleEl.textContent = help.title;
    if (bodyEl) bodyEl.innerHTML = help.html;
  }

  function openHelpModal(defaultGame = null) {
    hub.activeHelpGame = defaultGame || (GAME_ORDER.includes(pageType) ? pageType : "word");
    renderHelpTabsAndBody();
    document.getElementById("modal-help")?.classList.remove("hidden");
  }

  function renderStatsGameTabs() {
    const tabsEl = document.getElementById("stats-game-tabs");
    if (!tabsEl) return;
    tabsEl.innerHTML = "";
    GAME_ORDER.forEach((k) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = GAME_META[k].title;
      btn.className = k === hub.activeStatsGame
        ? "py-1.5 rounded-lg bg-zinc-700 text-white transition"
        : "py-1.5 rounded-lg text-zinc-400 hover:text-white transition";
      btn.addEventListener("click", async () => {
        hub.activeStatsGame = k;
        hub.activeRankFilter = "all";
        hub.activeRankSort = "wins";
        renderStatsGameTabs();
        const labelEl = document.getElementById("stats-user-label");
        if (labelEl) labelEl.textContent = getDisplayNickname(hub.currentUser);
        if (hub.activeStatsTab === "my") {
          renderMyStatsPanel();
        } else {
          await renderRankingPanel(true);
        }
      });
      tabsEl.appendChild(btn);
    });
  }

  function renderMyStatsPanel() {
    const gKey = hub.activeStatsGame;
    const nick = getDisplayNickname(hub.currentUser);
    const labelEl = document.getElementById("stats-user-label");
    if (labelEl) labelEl.textContent = nick;

    if (hub.games[gKey]?.renderMyStats) {
      hub.games[gKey].renderMyStats({
        nickname: nick,
        records: hub.cachedAllRecords,
        getWinRate,
        formatSec
      });
    } else {
      document.getElementById("stats-modal-title").textContent = `${GAME_META[gKey]?.title || "게임"} 전적`;
      document.getElementById("st-wins").textContent = "0승";
      document.getElementById("st-winrate").textContent = "0%";
    }
  }

  function buildRankingRows(rows, gKey, filterId, sortId) {
    const gameImpl = hub.games[gKey] || {};
    const matcher = typeof gameImpl.matchRankingFilter === "function"
      ? gameImpl.matchRankingFilter
      : (rec, fid) => !fid || fid === "all" || rec.mode === fid;

    const filtered = (rows || []).filter((r) => {
      if (r.game_type !== gKey) return false;
      return matcher(r, filterId);
    });

    const map = new Map();
    for (const r of filtered) {
      const uid = r.user_id || r.nickname || "unknown";
      if (!map.has(uid)) {
        map.set(uid, {
          userId: uid,
          nickname: r.nickname || "카카오 사용자",
          played: 0,
          wins: 0,
          winAttemptsSum: 0,
          winSecSum: 0,
          winSecCount: 0,
          bestSec: null
        });
      }
      const item = map.get(uid);
      if (r.nickname) item.nickname = r.nickname;
      item.played += 1;
      if (Boolean(r.is_win)) {
        item.wins += 1;
        item.winAttemptsSum += Number(r.attempts) || 0;
        const sec = Number(r.clear_seconds);
        if (Number.isFinite(sec) && sec >= 0) {
          item.winSecSum += sec;
          item.winSecCount += 1;
          if (item.bestSec === null || sec < item.bestSec) item.bestSec = sec;
        }
      }
    }

    const list = Array.from(map.values()).map((x) => ({
      ...x,
      winRate: getWinRate(x.wins, x.played),
      avgAttempts: x.wins > 0 ? x.winAttemptsSum / x.wins : Number.POSITIVE_INFINITY,
      avgSec: x.winSecCount > 0 ? x.winSecSum / x.winSecCount : Number.POSITIVE_INFINITY
    }));

    list.sort((a, b) => {
      if (sortId === "winrate") {
        if (b.winRate !== a.winRate) return b.winRate - a.winRate;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.played - a.played;
      }
      if (sortId === "avg") {
        if (a.avgAttempts !== b.avgAttempts) return a.avgAttempts - b.avgAttempts;
        return b.wins - a.wins;
      }
      if (sortId === "fastest") {
        const aBest = a.bestSec === null ? Number.POSITIVE_INFINITY : a.bestSec;
        const bBest = b.bestSec === null ? Number.POSITIVE_INFINITY : b.bestSec;
        if (aBest !== bBest) return aBest - bBest;
        return b.wins - a.wins;
      }
      if (sortId === "avg_time") {
        if (a.avgSec !== b.avgSec) return a.avgSec - b.avgSec;
        return b.wins - a.wins;
      }
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      return b.played - a.played;
    });

    return list;
  }

  function renderRankingBars(gKey) {
    const gameImpl = hub.games[gKey] || {};
    const filters = gameImpl.getRankingFilters?.() || [{ id: "all", label: "종합" }];
    const sorts = gameImpl.getRankingSorts?.() || [
      { id: "wins", label: "승수 순" },
      { id: "winrate", label: "승률 순" }
    ];

    if (!filters.some((f) => f.id === hub.activeRankFilter)) {
      hub.activeRankFilter = filters[0].id;
    }
    if (!sorts.some((s) => s.id === hub.activeRankSort)) {
      hub.activeRankSort = sorts[0].id;
    }

    const fBar = document.getElementById("rank-filter-bar");
    if (fBar) {
      fBar.className = "flex flex-wrap gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 mb-2 text-xs font-extrabold";
      fBar.innerHTML = "";
      filters.forEach((f) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = f.label;
        btn.className = f.id === hub.activeRankFilter
          ? "flex-1 min-w-[60px] py-1.5 px-2 rounded-lg bg-emerald-600 text-white transition whitespace-nowrap"
          : "flex-1 min-w-[60px] py-1.5 px-2 rounded-lg text-zinc-400 hover:text-white transition whitespace-nowrap";
        btn.addEventListener("click", async () => {
          hub.activeRankFilter = f.id;
          await renderRankingPanel(false);
        });
        fBar.appendChild(btn);
      });
    }

    const sBar = document.getElementById("rank-sort-bar");
    if (sBar) {
      sBar.className = "flex flex-wrap gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 font-extrabold";
      sBar.innerHTML = "";
      sorts.forEach((s) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = s.label;
        btn.className = s.id === hub.activeRankSort
          ? "px-2 py-1 rounded-lg bg-zinc-700 text-white transition whitespace-nowrap"
          : "px-2 py-1 rounded-lg text-zinc-400 hover:text-white transition whitespace-nowrap";
        btn.addEventListener("click", async () => {
          hub.activeRankSort = s.id;
          await renderRankingPanel(false);
        });
        sBar.appendChild(btn);
      });
    }
  }

  function paintRankingList(ranked, gKey, listEl) {
    if (!ranked || ranked.length === 0) {
      listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">아직 집계된 전적이 없습니다.</div>';
      return;
    }

    listEl.innerHTML = "";
    ranked.slice(0, 20).forEach((row, idx) => {
      const isMe = hub.currentUser && row.userId === hub.currentUser.id;
      const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
      let metricText = `${row.wins}승 · ${row.winRate}%`;
      if (gKey === "word" || gKey === "baseball") {
        const avgStr = Number.isFinite(row.avgAttempts) ? `${row.avgAttempts.toFixed(1)}회` : "-";
        metricText = `${row.wins}승 · ${row.winRate}% · 평균 ${avgStr}`;
      } else if (gKey === "sudoku" || gKey === "nonogram") {
        const bestStr = formatSec(row.bestSec);
        const avgTimeStr = Number.isFinite(row.avgSec) ? formatSec(Math.round(row.avgSec)) : "--:--";
        metricText = `${row.wins}승 · ${row.winRate}% · 최단 ${bestStr} · 평균 ${avgTimeStr}`;
      }

      const card = document.createElement("div");
      card.className = isMe
        ? "flex items-center justify-between gap-2 bg-emerald-950/40 border border-emerald-500/40 rounded-xl px-3 py-2"
        : "flex items-center justify-between gap-2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2";
      card.innerHTML = `
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-6 text-center font-black ${idx < 3 ? "text-base" : "text-zinc-400"}">${medal}</span>
          <div class="truncate">
            <div class="font-extrabold text-white truncate">${row.nickname} ${isMe ? '<span class="text-[10px] text-emerald-400">(나)</span>' : ""}</div>
            <div class="text-[11px] text-zinc-400">${row.played}전 ${row.wins}승 ${row.played - row.wins}패</div>
          </div>
        </div>
        <div class="text-right font-extrabold text-emerald-300 shrink-0 text-[11px]">${metricText}</div>
      `;
      listEl.appendChild(card);
    });
  }

  async function renderRankingPanel(forceRefresh = false) {
    const gKey = hub.activeStatsGame;
    renderRankingBars(gKey);
    const listEl = document.getElementById("ranking-list");
    if (!listEl) return;

    const existingForGame = (hub.cachedAllRecords || []).filter((r) => r.game_type === gKey);
    if (existingForGame.length > 0) {
      paintRankingList(
        buildRankingRows(existingForGame, gKey, hub.activeRankFilter, hub.activeRankSort),
        gKey,
        listEl
      );
    } else {
      listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">랭킹 데이터를 불러오는 중...</div>';
    }

    if (!supabaseClient) {
      if (existingForGame.length === 0) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">Supabase 설정이 필요합니다.</div>';
      }
      return;
    }

    if (forceRefresh || existingForGame.length === 0) {
      const { data, error } = await supabaseClient
        .from("game_records")
        .select("user_id, nickname, game_type, mode, attempts, is_win, clear_seconds, created_at")
        .eq("game_type", gKey)
        .limit(1000);

      if (!error && Array.isArray(data)) {
        const others = (hub.cachedAllRecords || []).filter((r) => r.game_type !== gKey);
        hub.cachedAllRecords = [...data, ...others];
        paintRankingList(
          buildRankingRows(data, gKey, hub.activeRankFilter, hub.activeRankSort),
          gKey,
          listEl
        );
      } else if (existingForGame.length === 0) {
        listEl.innerHTML = '<div class="text-center text-rose-400 py-6">랭킹 조회에 실패했습니다.</div>';
      }
    }
  }

  async function switchStatsTab(tabName) {
    hub.activeStatsTab = tabName;
    const myTab = document.getElementById("tab-my-stats");
    const rankTab = document.getElementById("tab-ranking");
    const myPanel = document.getElementById("panel-my-stats");
    const rankPanel = document.getElementById("panel-ranking");

    if (tabName === "my") {
      myTab?.classList.replace("text-zinc-400", "text-white");
      myTab?.classList.add("bg-zinc-700");
      rankTab?.classList.remove("bg-zinc-700", "text-white");
      rankTab?.classList.add("text-zinc-400");
      myPanel?.classList.remove("hidden");
      rankPanel?.classList.add("hidden");
      renderMyStatsPanel();
    } else {
      rankTab?.classList.replace("text-zinc-400", "text-white");
      rankTab?.classList.add("bg-zinc-700");
      myTab?.classList.remove("bg-zinc-700", "text-white");
      myTab?.classList.add("text-zinc-400");
      myPanel?.classList.add("hidden");
      rankPanel?.classList.remove("hidden");
      await renderRankingPanel(true);
    }
  }

  async function openStatsModal(defaultGame = null, defaultTab = "my") {
    if (!hub.currentUser) {
      showToast("카카오 로그인 후 전적과 랭킹을 확인할 수 있습니다.");
      return;
    }
    hub.activeStatsGame = defaultGame || (GAME_ORDER.includes(pageType) ? pageType : "word");
    hub.activeRankFilter = "all";
    hub.activeRankSort = "wins";

    const labelEl = document.getElementById("stats-user-label");
    if (labelEl) labelEl.textContent = getDisplayNickname(hub.currentUser);

    renderStatsGameTabs();
    document.getElementById("modal-stats")?.classList.remove("hidden");
    await switchStatsTab(defaultTab);
  }

  function bindCommonEvents() {
    document.getElementById("btn-gate-kakao-login")?.addEventListener("click", signInWithKakao);
    document.getElementById("btn-kakao-logout")?.addEventListener("click", signOutKakao);
    document.getElementById("btn-lobby")?.addEventListener("click", () => navigateToPage("lobby"));

    document.getElementById("card-select-word")?.addEventListener("click", () => navigateToPage("word"));
    document.getElementById("card-select-sudoku")?.addEventListener("click", () => navigateToPage("sudoku"));
    document.getElementById("card-select-baseball")?.addEventListener("click", () => navigateToPage("baseball"));
    document.getElementById("card-select-nonogram")?.addEventListener("click", () => navigateToPage("nonogram"));

    document.getElementById("btn-new-game")?.addEventListener("click", () => {
      if (!GAME_ORDER.includes(pageType)) return;
      runWithForfeitGuard(
        async () => {
          await hub.games[pageType]?.startNewGame?.();
        },
        getForfeitMessageOnCurrentPage("새 게임을 시작")
      );
    });

    document.getElementById("btn-cancel-forfeit")?.addEventListener("click", () => {
      hub.pendingForfeitAction = null;
      document.getElementById("modal-forfeit")?.classList.add("hidden");
    });

    document.getElementById("btn-confirm-forfeit")?.addEventListener("click", async () => {
      const fn = hub.pendingForfeitAction;
      hub.pendingForfeitAction = null;
      document.getElementById("modal-forfeit")?.classList.add("hidden");
      if (pageType !== "lobby" && (!fn || fn.toString().indexOf("confirmCurrentPageForfeit") === -1)) {
        await confirmCurrentPageForfeit();
      }
      if (typeof fn === "function") await fn();
    });

    document.getElementById("btn-help")?.addEventListener("click", () => openHelpModal());
    document.getElementById("btn-close-help")?.addEventListener("click", () => document.getElementById("modal-help")?.classList.add("hidden"));
    document.getElementById("btn-confirm-help")?.addEventListener("click", () => document.getElementById("modal-help")?.classList.add("hidden"));

    document.getElementById("btn-stats")?.addEventListener("click", () => openStatsModal());
    document.getElementById("btn-close-stats")?.addEventListener("click", () => document.getElementById("modal-stats")?.classList.add("hidden"));
    document.getElementById("tab-my-stats")?.addEventListener("click", () => switchStatsTab("my"));
    document.getElementById("tab-ranking")?.addEventListener("click", () => switchStatsTab("ranking"));
    document.getElementById("btn-refresh-ranking")?.addEventListener("click", () => renderRankingPanel(true));

    ["modal-forfeit", "modal-result", "modal-help", "modal-stats"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", (e) => {
        if (e.target.id === id) {
          if (id === "modal-forfeit") hub.pendingForfeitAction = null;
          document.getElementById(id).classList.add("hidden");
        }
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllModals();
    });

    window.addEventListener("beforeunload", () => {
      if (hub.currentUser) {
        writeLocalActiveBundle(buildCurrentActiveBundle(), hub.currentUser.id);
      }
    });
  }

  async function initAuthAndBoot() {
    bindCommonEvents();

    if (!supabaseClient) {
      setAuthGateVisible(true, "Supabase 설정을 확인해 주세요.");
      return;
    }

    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session?.user) {
      setAuthGateVisible(false);
      await loadUserWorkspace(session.user);
    } else {
      setAuthGateVisible(true, "카카오 계정으로 로그인해 주세요.");
    }

    supabaseClient.auth.onAuthStateChange(async (event, nextSession) => {
      if (nextSession?.user) {
        setAuthGateVisible(false);
        if (event === "SIGNED_IN" || event === "INITIAL_SESSION" || !hub.currentUser) {
          await loadUserWorkspace(nextSession.user);
        }
      } else if (event === "SIGNED_OUT") {
        hub.currentUser = null;
        setAuthGateVisible(true, "카카오 계정으로 로그인해 주세요.");
      }
    });
  }

  hub.registerGame = function registerGame(gameKey, impl) {
    hub.games[gameKey] = impl;
  };

  hub.getCurrentUser = () => hub.currentUser;
  hub.getStorageKey = getStorageKey;
  hub.parseTs = parseTs;
  hub.formatSec = formatSec;
  hub.getWinRate = getWinRate;
  hub.showToast = showToast;
  hub.closeAllModals = closeAllModals;
  hub.persistActiveBundle = persistActiveBundle;
  hub.insertRecordToSupabase = insertRecordToSupabase;
  hub.runWithForfeitGuard = runWithForfeitGuard;
  hub.navigateToPage = navigateToPage;
  hub.openStatsModal = openStatsModal;
  hub.openHelpModal = openHelpModal;

  window.GameHub = hub;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAuthAndBoot);
  } else {
    initAuthAndBoot();
  }
})();
