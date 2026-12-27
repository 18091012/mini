(function () {
  const SUPABASE_URL = "https://eshajwvszczcttumhpil.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_8n5oTL7o-yxmtOP8CRbgrw_UzuLPNvO";

  const sb = (window.supabase && SUPABASE_URL.startsWith("http") && SUPABASE_ANON_KEY.length > 10)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  const PAGE_TYPE = document.body?.dataset?.page || "lobby";
  const gameModules = {};

  const RANKING_DEFS = {
    survivor: {
      title: "서바이버",
      filters: [{ id: "all", label: "생존" }],
      sorts: [
        { id: "max_time", label: "최장시간" },
        { id: "avg_time", label: "평균시간" }
      ],
      matchFilter: () => true
    }
  };

  const BUNDLE_KEYS = ["word", "sudoku", "baseball", "nonogram", "crowns", "numberlink", "holdem", "seotda", "roulette", "lotto", "reaction", "simon", "yahtzee", "survivor", "teemo"];
  const RECORD_SELECT_COLS = "user_id, player_name, game_type, mode, target_word, attempts, is_win, clear_seconds, placement, knockouts, created_at";

  const hubState = {
    currentUser: null, pendingAction: null, cachedAllRecords: [], cachedBotStats: {},
    activeBundle: { updatedAt: 0 },
    selectedStatsGame: PAGE_TYPE === "lobby" ? "lobby" : PAGE_TYPE,
    activeStatsSubTab: "ranking", rankFilter: "all", rankSort: "max_time", rankingFetchSeq: 0
  };
  BUNDLE_KEYS.forEach((k) => { hubState.activeBundle[k] = null; });

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const getStorageKey = (prefix, userId) => `hub_${prefix}_v2_${userId || "guest"}`;
  const getWinRate = (wins, played) => (played > 0 ? Math.round((wins / played) * 100) : 0);
  const parseTs = (v) => (typeof v === "number" ? v : (typeof v === "string" ? (Number.isNaN(Date.parse(v)) ? 0 : Date.parse(v)) : 0));

  function getUserDisplayName(user) {
    if (!user) return "게스트";
    const meta = user.user_metadata || {};
    return meta.full_name || meta.name || meta.nickname || meta.kakao_account?.profile?.nickname || meta.properties?.nickname || meta.user_name || user.email || "카카오 유저";
  }

  function showToast(msg, duration = 2000) {
    const wrap = document.getElementById("toast-container"); if (!wrap) return;
    const el = document.createElement("div");
    el.className = "bg-zinc-100 text-zinc-950 font-bold text-xs sm:text-sm px-4 py-2 rounded-xl shadow-xl transition-all duration-200 text-center";
    el.textContent = msg; wrap.appendChild(el);
    setTimeout(() => { el.classList.add("opacity-0", "-translate-y-2"); setTimeout(() => el.remove(), 200); }, duration);
  }

  function registerGame(gameType, hooks) {
    gameModules[gameType] = hooks || {};
    if (hubState.currentUser && hubState.activeBundle[gameType] && typeof hooks.applySavedState === "function") {
      hooks.applySavedState(hubState.activeBundle[gameType]);
      if (PAGE_TYPE === gameType && typeof hooks.renderAll === "function") hooks.renderAll();
    }
    if (PAGE_TYPE === "lobby" && typeof hooks.updateLobbyBadge === "function") hooks.updateLobbyBadge(hubState.activeBundle[gameType]);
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
    try { localStorage.setItem(getStorageKey("active_bundle", hubState.currentUser.id), JSON.stringify(nextBundle)); } catch (_) {}
    if (sb) {
      const { error } = await sb.from("active_games").upsert({ user_id: hubState.currentUser.id, game_state: nextBundle, updated_at: new Date(nowMs).toISOString() }, { onConflict: "user_id" });
      if (error) console.warn("active_games 저장 실패:", error.message);
    }
  }

  async function fetchAllRecordsFromDb() {
    if (!sb) return null;
    const PAGE_SIZE = 1000; let from = 0; const all = [];
    while (true) {
      const { data, error } = await sb.from("game_records").select(RECORD_SELECT_COLS).order("created_at", { ascending: true }).range(from, from + PAGE_SIZE - 1);
      if (error || !Array.isArray(data) || !data.length) break;
      all.push(...data);
      if (data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
    return all;
  }

  async function insertRecordToSupabase(payload) {
    if (!sb || !hubState.currentUser) return;
    const { error } = await sb.from("game_records").insert({ user_id: hubState.currentUser.id, player_name: getUserDisplayName(hubState.currentUser), ...payload });
    if (error) { showToast("DB 기록 저장에 실패했습니다."); return; }
    const recData = await fetchAllRecordsFromDb();
    if (recData) hubState.cachedAllRecords = recData;
  }

  function renderRankingSortBar(gType) {
    const sortBar = document.getElementById("rank-sort-bar");
    if (!sortBar) return;
    const sorts = RANKING_DEFS[gType]?.sorts || [{ id: "max_time", label: "최장시간" }, { id: "avg_time", label: "평균시간" }];
    if (!sorts.some((s) => s.id === hubState.rankSort)) hubState.rankSort = sorts[0].id;
    sortBar.className = "inline-flex gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 font-extrabold";
    sortBar.innerHTML = "";
    sorts.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = s.id === hubState.rankSort
        ? "py-1 px-2.5 rounded-lg bg-emerald-600/25 text-emerald-300 border border-emerald-500/40 text-[11px]"
        : "py-1 px-2.5 rounded-lg text-zinc-400 hover:text-white text-[11px]";
      btn.textContent = s.label;
      btn.addEventListener("click", () => { hubState.rankSort = s.id; drawRankingForType(gType); });
      sortBar.appendChild(btn);
    });
  }

  function drawRankingForType(gType) {
    renderRankingSortBar(gType);
    const listEl = document.getElementById("ranking-list");
    if (!listEl) return;

    const filtered = hubState.cachedAllRecords.filter((r) => (r.game_type || "word") === gType);

    if (gType === "survivor") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            played: 0,
            maxTime: 0,
            sumTime: 0
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const sec = Math.max(0, Number(r.clear_seconds) || 0);
        e.played += 1;
        e.sumTime += sec;
        if (sec > e.maxTime) e.maxTime = sec;
      }

      const items = Array.from(uMap.values())
        .map((it) => ({ ...it, avgTime: it.played > 0 ? Math.round(it.sumTime / it.played) : 0 }))
        .sort((a, b) => (hubState.rankSort === "avg_time" ? (b.avgTime - a.avgTime || b.maxTime - a.maxTime) : (b.maxTime - a.maxTime || b.avgTime - a.avgTime)));

      if (!items.length) { listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>'; return; }
      listEl.innerHTML = "";
      items.forEach((p, idx) => {
        const isMe = p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
        const isAvg = hubState.rankSort === "avg_time";
        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"}`;
        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
            <div class="min-w-0">
              <div class="font-extrabold text-white truncate flex items-center gap-1.5">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
              </div>
              <div class="text-[11px] text-zinc-400">최장 ${p.maxTime}s · 평균 ${p.avgTime}s</div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-black ${isAvg ? "text-amber-300" : "text-cyan-400"} text-sm">${isAvg ? `${p.avgTime}s` : `${p.maxTime}s`}</div>
          </div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
  }

  function closeAllModals() {
    ["modal-forfeit", "modal-result", "modal-help", "modal-stats"].forEach((id) => document.getElementById(id)?.classList.add("hidden"));
  }

  function bindCommonEvents() {
    document.getElementById("btn-lobby")?.addEventListener("click", () => { location.href = PAGE_TYPE === "lobby" ? "./index.html" : "../index.html"; });
    document.getElementById("card-select-survivor")?.addEventListener("click", () => { location.href = `${PAGE_TYPE === "lobby" ? "./games" : "."}/survivor.html`; });
    document.getElementById("btn-help")?.addEventListener("click", () => {
      closeAllModals();
      const mod = gameModules[PAGE_TYPE];
      if (mod?.getHelpContent) {
        const h = mod.getHelpContent();
        setText("help-title", h.title);
        const body = document.getElementById("help-body");
        if (body) body.innerHTML = h.html;
      }
      document.getElementById("modal-help")?.classList.remove("hidden");
    });
    document.getElementById("btn-stats")?.addEventListener("click", async () => {
      closeAllModals();
      hubState.selectedStatsGame = PAGE_TYPE === "lobby" ? "survivor" : PAGE_TYPE;
      const mod = gameModules[hubState.selectedStatsGame];
      mod?.renderMyStats?.({ nickname: getUserDisplayName(hubState.currentUser), records: hubState.cachedAllRecords, getWinRate });
      const recData = await fetchAllRecordsFromDb();
      if (recData) hubState.cachedAllRecords = recData;
      document.getElementById("modal-stats")?.classList.remove("hidden");
      document.getElementById("panel-my-stats")?.classList.add("hidden");
      document.getElementById("panel-ranking")?.classList.remove("hidden");
      drawRankingForType(hubState.selectedStatsGame);
    });
    document.getElementById("btn-close-help")?.addEventListener("click", closeAllModals);
    document.getElementById("btn-confirm-help")?.addEventListener("click", closeAllModals);
    document.getElementById("btn-close-stats")?.addEventListener("click", closeAllModals);
    document.getElementById("btn-refresh-ranking")?.addEventListener("click", async () => {
      const recData = await fetchAllRecordsFromDb();
      if (recData) hubState.cachedAllRecords = recData;
      drawRankingForType(hubState.selectedStatsGame);
    });
  }

  (async function init() {
    bindCommonEvents();
    if (!sb) return;
    const { data: { session } } = await sb.auth.getSession();
    if (session?.user) {
      hubState.currentUser = session.user;
      document.getElementById("auth-gate")?.classList.add("hidden");
      document.getElementById("app-shell")?.classList.remove("hidden");
      const recData = await fetchAllRecordsFromDb();
      if (recData) hubState.cachedAllRecords = recData;
      if (PAGE_TYPE !== "lobby") gameModules[PAGE_TYPE]?.renderAll?.();
    }
  })();

  window.GameHub = {
    pageType: PAGE_TYPE,
    getCurrentUser: () => hubState.currentUser,
    getStorageKey,
    getUserDisplayName,
    getWinRate,
    parseTs,
    showToast,
    closeAllModals,
    registerGame,
    persistActiveBundle,
    insertRecordToSupabase
  };
})();
