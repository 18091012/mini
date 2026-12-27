(function () {
  const SUPABASE_URL = "https://eshajwvszczcttumhpil.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_8n5oTL7o-yxmtOP8CRbgrw_UzuLPNvO";

  const sb = (window.supabase && SUPABASE_URL.startsWith("http") && SUPABASE_ANON_KEY.length > 10)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  const PAGE_TYPE = document.body?.dataset?.page || "lobby";
  const gameModules = {};

  const POINT_GAME_TYPES = new Set(["holdem", "seotda", "roulette", "lotto"]);
  const LUCK_GAME_TYPES = new Set(["roulette", "lotto", "simon", "yahtzee", "survivor"]);
  const HOLDEM_POINTS_MAP = { 1: 11, 2: 5, 3: 2, 4: -3, 5: -3, 6: -3, 7: -3, 8: -3, 9: -3 };
  const SEOTDA_POINTS_MAP = { 1: 3, 2: -1, 3: -1, 4: -1 };
  const HOLDEM_HAND_FALLBACK_RANK = {
    "하이카드": 0,
    "원페어": 1,
    "투페어": 2,
    "트리플": 3,
    "스트레이트": 4,
    "플러시": 5,
    "풀하우스": 6,
    "포카드": 7,
    "스티플": 8,
    "로티플": 9
  };

  const RANKING_DEFS = {
    word: {
      title: "단어추리",
      filters: [
        { id: "all", label: "종합" },
        { id: "5", label: "5칸" },
        { id: "6", label: "6칸" },
        { id: "7", label: "7칸" }
      ],
      sorts: [
        { id: "wins", label: "승수" },
        { id: "winrate", label: "승률" },
        { id: "avg", label: "평균시도" }
      ],
      matchFilter: (r, fid) => String(r.mode) === fid
    },
    sudoku: {
      title: "스도쿠",
      filters: [
        { id: "all", label: "종합" },
        { id: "easy", label: "쉬움" },
        { id: "medium", label: "보통" },
        { id: "hard", label: "어려움" }
      ],
      sorts: [
        { id: "wins", label: "승수" },
        { id: "winrate", label: "승률" },
        { id: "fastest", label: "최단시간" },
        { id: "avg_time", label: "평균시간" }
      ],
      matchFilter: (r, fid) => String(r.mode) === fid
    },
    baseball: {
      title: "숫자야구",
      filters: [
        { id: "all", label: "종합" },
        { id: "3_nodup", label: "3자리" },
        { id: "4_nodup", label: "4자리" },
        { id: "dup_all", label: "중복전용" }
      ],
      sorts: [
        { id: "wins", label: "승수 순" },
        { id: "winrate", label: "승률 순" },
        { id: "avg", label: "평균시도 순" }
      ],
      matchFilter: (r, fid) => {
        if (fid === "dup_all") return String(r.mode).endsWith("_dup");
        return String(r.mode) === fid;
      }
    },
    nonogram: {
      title: "노노그램",
      filters: [
        { id: "all", label: "종합" },
        { id: "easy", label: "5×5" },
        { id: "medium", label: "10×10" },
        { id: "hard", label: "15×15" }
      ],
      sorts: [
        { id: "wins", label: "승수" },
        { id: "winrate", label: "승률" },
        { id: "fastest", label: "최단시간" },
        { id: "avg_time", label: "평균시간" }
      ],
      matchFilter: (r, fid) => String(r.mode) === fid
    },
    crowns: {
      title: "크라운즈",
      filters: [
        { id: "all", label: "종합" },
        { id: "easy", label: "5×5" },
        { id: "medium", label: "7×7" },
        { id: "hard", label: "9×9" }
      ],
      sorts: [
        { id: "wins", label: "승수" },
        { id: "winrate", label: "승률" },
        { id: "fastest", label: "최단시간" },
        { id: "avg_time", label: "평균시간" }
      ],
      matchFilter: (r, fid) => String(r.mode) === fid
    },
    numberlink: {
      title: "넘버링크",
      filters: [
        { id: "all", label: "종합" },
        { id: "easy", label: "6×6" },
        { id: "medium", label: "8×8" },
        { id: "hard", label: "10×10" }
      ],
      sorts: [
        { id: "wins", label: "승수" },
        { id: "winrate", label: "승률" },
        { id: "fastest", label: "최단시간" },
        { id: "avg_time", label: "평균시간" }
      ],
      matchFilter: (r, fid) => String(r.mode) === fid
    },
    holdem: {
      title: "텍사스홀덤",
      filters: [{ id: "all", label: "9인" }],
      sorts: [
        { id: "points", label: "포인트" },
        { id: "wins", label: "우승" },
        { id: "winrate", label: "우승률" },
        { id: "best_hand", label: "최고족보" }
      ],
      matchFilter: () => true
    },
    seotda: {
      title: "섯다",
      filters: [{ id: "all", label: "4인" }],
      sorts: [
        { id: "points", label: "포인트" },
        { id: "wins", label: "우승" },
        { id: "winrate", label: "우승률" }
      ],
      matchFilter: () => true
    },
    roulette: {
      title: "룰렛",
      filters: [{ id: "all", label: "유러피언" }],
      sorts: [
        { id: "points", label: "포인트" },
        { id: "max_gain", label: "최대획득" },
        { id: "avg_gain", label: "평균획득" }
      ],
      matchFilter: () => true
    },
    lotto: {
      title: "로또",
      filters: [{ id: "all", label: "6/45" }],
      sorts: [
        { id: "points", label: "포인트" },
        { id: "best_rank", label: "최고등수" },
        { id: "wins", label: "당첨횟수" }
      ],
      matchFilter: () => true
    },
    reaction: {
      title: "반응속도",
      filters: [{ id: "all", label: "5회 1판" }],
      sorts: [
        { id: "best_single", label: "1회최고" },
        { id: "best_game", label: "1판최고" },
        { id: "avg_time", label: "평균속도" }
      ],
      matchFilter: () => true
    },
    simon: {
      title: "사이먼",
      filters: [{ id: "all", label: "패턴" }],
      sorts: [
        { id: "best_score", label: "최고기록" },
        { id: "avg_score", label: "평균기록" }
      ],
      matchFilter: () => true
    },
    yahtzee: {
      title: "야찌",
      filters: [{ id: "all", label: "12족보" }],
      sorts: [
        { id: "best_score", label: "최고점수" },
        { id: "avg_score", label: "평균점수" },
        { id: "yahtzee_count", label: "야찌횟수" }
      ],
      matchFilter: () => true
    },
    teemo: {
      title: "티모키우기",
      filters: [{ id: "all", label: "방치형" }],
      sorts: [
        { id: "best_wave", label: "웨이브" },
        { id: "total_cs", label: "처치" }
      ],
      matchFilter: () => true
    },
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

  const BUNDLE_KEYS = [
    "word", "sudoku", "baseball", "nonogram", "crowns", "numberlink",
    "holdem", "seotda", "roulette", "lotto", "reaction", "simon", "yahtzee", "teemo", "survivor"
  ];
  const RECORD_SELECT_COLS = "user_id, player_name, game_type, mode, target_word, attempts, is_win, clear_seconds, placement, knockouts, created_at";

  const hubState = {
    currentUser: null,
    pendingAction: null,
    cachedAllRecords: [],
    cachedBotStats: {},
    activeBundle: {
      updatedAt: 0,
      word: null,
      sudoku: null,
      baseball: null,
      nonogram: null,
      crowns: null,
      numberlink: null,
      holdem: null,
      seotda: null,
      roulette: null,
      lotto: null,
      reaction: null,
      simon: null,
      yahtzee: null,
      teemo: null,
      survivor: null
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

  function parseRouletteMeta(raw, attempts = 0, isWin = false) {
    const out = { delta: 0, maxOdds: 0, ratio: 0, hits: 0, bets: Number(attempts) || 0, num: null };
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "delta") out.delta = Number(v) || 0;
        else if (k === "maxOdds") out.maxOdds = Number(v) || 0;
        else if (k === "ratio") out.ratio = Number(v) || 0;
        else if (k === "hits") out.hits = Number(v) || 0;
        else if (k === "bets") out.bets = Number(v) || out.bets;
        else if (k === "num") out.num = Number.isNaN(Number(v)) ? null : Number(v);
      }
    }
    if (!out.ratio && out.bets > 0) {
      const returnSum = out.delta + out.bets;
      out.ratio = Number((Math.max(0, returnSum) / out.bets).toFixed(1));
    }
    if (!out.hits && isWin) out.hits = 1;
    return out;
  }

  function parseLottoMeta(raw, isWin = false) {
    const out = { delta: 0, rank: 0, match: 0, bonus: 0, nums: [], win: [], bn: null };
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "delta") out.delta = Number(v) || 0;
        else if (k === "rank") out.rank = Number(v) || 0;
        else if (k === "match") out.match = Number(v) || 0;
        else if (k === "bonus") out.bonus = Number(v) || 0;
        else if (k === "nums" && v) out.nums = v.split(",").map(Number).filter((n) => !Number.isNaN(n));
        else if (k === "win" && v) out.win = v.split(",").map(Number).filter((n) => !Number.isNaN(n));
        else if (k === "bn" && v !== "") out.bn = Number.isNaN(Number(v)) ? null : Number(v);
      }
    }
    if (!out.rank && isWin) out.rank = 5;
    return out;
  }

  function parseReactionMeta(raw, clearSeconds = 0) {
    let bestMs = null;
    let avgMs = null;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "bestMs") bestMs = Number(v) || null;
        else if (k === "avgMs") avgMs = Number(v) || null;
      }
    }
    const fallback = Number(clearSeconds) > 0 ? Math.round(Number(clearSeconds) * 1000) : null;
    return { bestMs: bestMs ?? fallback, avgMs: avgMs ?? fallback };
  }

  function parseSimonMeta(raw, attempts = 0) {
    let cleared = null;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "cleared") cleared = Number(v);
      }
    }
    if (cleared === null || Number.isNaN(cleared)) {
      cleared = Number(attempts) > 0 ? Number(attempts) : null;
    }
    return { cleared };
  }

  function parseYahtzeeMeta(raw, attempts = 0) {
    let score = null;
    let yahtzee = 0;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "score") score = Number(v);
        else if (k === "yahtzee") yahtzee = Number(v) || 0;
      }
    }
    if (score === null || Number.isNaN(score)) {
      score = Number(attempts) > 0 ? Number(attempts) : null;
    }
    return { score, yahtzee };
  }

  function parseSurvivorMeta(raw, attempts = 0, clearSeconds = 0) {
    let kills = null;
    let lv = null;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "kills") kills = Number(v);
        else if (k === "lv") lv = Number(v);
      }
    }
    return {
      time: Math.max(0, Number(clearSeconds) || 0),
      kills: kills !== null && !Number.isNaN(kills) ? Math.max(0, kills) : Math.max(0, Number(attempts) || 0),
      lv: lv !== null && !Number.isNaN(lv) ? Math.max(1, lv) : 1
    };
  }

  function parseTeemoMeta(raw, attempts = 0, clearSeconds = 0) {
    let waveSet = null;
    let cs = null;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "wave") waveSet = Number(v);
        else if (k === "cs") cs = Number(v);
      }
    }
    if (waveSet === null || Number.isNaN(waveSet)) {
      waveSet = Number(clearSeconds) > 0 ? Number(clearSeconds) : 1;
    }
    if (cs === null || Number.isNaN(cs)) {
      cs = Number(attempts) || 0;
    }
    return { waveSet: Math.max(1, waveSet), cs: Math.max(0, cs) };
  }

  function getLottoBallColorClass(n) {
    if (n <= 10) return "bg-amber-400 text-zinc-950";
    if (n <= 20) return "bg-sky-500 text-white";
    if (n <= 30) return "bg-rose-500 text-white";
    if (n <= 40) return "bg-zinc-500 text-white";
    return "bg-emerald-500 text-white";
  }

  function renderLottoBestBadge(meta) {
    if (!meta || !meta.win.length) return "";
    const mySet = new Set(meta.nums);
    const ballsHtml = meta.win.map((n) => {
      const hit = mySet.has(n);
      const ring = hit ? " ring-1 ring-white" : " opacity-75";
      return `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-black shrink-0 ${getLottoBallColorClass(n)}${ring}">${n}</span>`;
    }).join("");
    const bonusHtml = meta.bn !== null
      ? `<span class="text-zinc-500 font-black text-[10px]">+</span><span class="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-black shrink-0 ${getLottoBallColorClass(meta.bn)}${mySet.has(meta.bn) ? " ring-1 ring-white" : " opacity-75"}">${meta.bn}</span>`
      : "";
    return `
      <div class="flex flex-col gap-1.5">
        <div class="text-[10px] font-bold text-indigo-300">최고 ${meta.rank}등 당첨번호 (${meta.match}개 일치${meta.bonus ? " + 보너스" : ""})</div>
        <div class="flex items-center gap-1 flex-wrap">${ballsHtml}${bonusHtml}</div>
      </div>
    `;
  }

  function renderLottoRankBallsCompact(meta) {
    if (!meta || !meta.win.length) return "";
    const mySet = new Set(meta.nums);
    const ballsHtml = meta.win.map((n) => {
      const hit = mySet.has(n);
      const ring = hit ? " ring-1 ring-white" : " opacity-75";
      return `<span class="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full text-[7px] font-black leading-none shrink-0 ${getLottoBallColorClass(n)}${ring}">${n}</span>`;
    }).join("");
    const bonusHtml = meta.bn !== null
      ? `<span class="text-zinc-500 font-black text-[7px] px-[1px] shrink-0">+</span><span class="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full text-[7px] font-black leading-none shrink-0 ${getLottoBallColorClass(meta.bn)}${mySet.has(meta.bn) ? " ring-1 ring-white" : " opacity-75"}">${meta.bn}</span>`
      : "";
    return `<div class="inline-flex items-center gap-[1.5px] flex-nowrap shrink-0">${ballsHtml}${bonusHtml}</div>`;
  }

  function getRecordPoints(r) {
    const gTypeRow = r.game_type || "word";
    if (gTypeRow === "holdem") return HOLDEM_POINTS_MAP[Number(r.placement)] ?? 0;
    if (gTypeRow === "seotda") return SEOTDA_POINTS_MAP[Number(r.placement)] ?? -1;
    if (gTypeRow === "roulette") return parseRouletteMeta(r.target_word, r.attempts, r.is_win).delta;
    if (gTypeRow === "lotto") return parseLottoMeta(r.target_word, r.is_win).delta;
    return 0;
  }

  function formatSignedPt(val) {
    const n = Number(val) || 0;
    return `${n >= 0 ? "+" : ""}${n.toLocaleString()}pt`;
  }

  function formatSignedFixed1(val) {
    const n = Number(val) || 0;
    return `${n >= 0 ? "+" : ""}${n.toFixed(1)}pt`;
  }

  function getStorageKey(prefix, userId) {
    return `hub_${prefix}_v2_${userId || "guest"}`;
  }

  function getUserDisplayName(user) {
    if (!user) return "게스트";
    const meta = user.user_metadata || {};
    return (
      meta.full_name ||
      meta.name ||
      meta.nickname ||
      meta.kakao_account?.profile?.nickname ||
      meta.properties?.nickname ||
      meta.user_name ||
      user.email ||
      "카카오 유저"
    );
  }

  function syncUserNameLabels() {
    const name = getUserDisplayName(hubState.currentUser);
    const badge = document.getElementById("user-badge-lobby");
    if (badge) badge.textContent = `${name} 님`;
    const statsUserLabel = document.getElementById("stats-user-label");
    if (statsUserLabel && !statsUserLabel.textContent.trim()) {
      statsUserLabel.textContent = name;
    }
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

  function parseHandRecord(raw) {
    if (!raw || typeof raw !== "string") return null;
    const parts = raw.split("|");
    if (parts.length >= 4) {
      const rank = Number(parts[0]);
      const tie = parts[1] ? parts[1].split(",").map(Number).filter((n) => !Number.isNaN(n)) : [];
      const name = parts[2] || "";
      const cards = parts[3] ? parts[3].split(",").filter(Boolean) : [];
      return { key: [Number.isNaN(rank) ? -1 : rank, ...tie], name, cards };
    }
    const legacyRank = HOLDEM_HAND_FALLBACK_RANK[raw] ?? -1;
    return { key: [legacyRank], name: raw, cards: [] };
  }

  function cmpHandRecord(aRaw, bRaw) {
    const a = parseHandRecord(aRaw);
    const b = parseHandRecord(bRaw);
    if (!a && !b) return 0;
    if (!a) return -1;
    if (!b) return 1;
    const len = Math.max(a.key.length, b.key.length);
    for (let i = 0; i < len; i++) {
      const av = a.key[i] ?? -1;
      const bv = b.key[i] ?? -1;
      if (av !== bv) return av - bv;
    }
    return 0;
  }

  function renderHandCardsRow(raw, compact = false) {
    const parsed = parseHandRecord(raw);
    if (!parsed || !parsed.cards.length) return "";
    const rankOrder = { "2": 0, "3": 1, "4": 2, "5": 3, "6": 4, "7": 5, "8": 6, "9": 7, "10": 8, "J": 9, "Q": 10, "K": 11, "A": 12 };
    const getRankKey = (cardStr) => {
      const r = cardStr.replace(/[♠♥♦♣]/g, "");
      return rankOrder[r] ?? -1;
    };
    const cntMap = new Map();
    for (const c of parsed.cards) {
      const rk = getRankKey(c);
      cntMap.set(rk, (cntMap.get(rk) || 0) + 1);
    }
    const sortedCards = [...parsed.cards].sort((a, b) => {
      const ra = getRankKey(a);
      const rb = getRankKey(b);
      const ca = cntMap.get(ra) || 0;
      const cb = cntMap.get(rb) || 0;
      if (cb !== ca) return cb - ca;
      return rb - ra;
    });
    const sizeCls = compact
      ? "w-[26px] h-[22px] text-[9px]"
      : "w-[28px] h-[24px] text-[10px]";
    const cardsHtml = sortedCards.map((c) => {
      const red = c.includes("♥") || c.includes("♦");
      return `<span class="inline-flex items-center justify-center ${sizeCls} rounded bg-white font-black leading-none tracking-tighter shrink-0 ${red ? "text-red-600" : "text-zinc-900"}">${c}</span>`;
    }).join("");
    return `<div class="inline-flex items-center gap-1 flex-nowrap">${cardsHtml}</div>`;
  }

  function renderHandCardsBadge(raw) {
    const parsed = parseHandRecord(raw);
    if (!parsed || !parsed.name) return "";
    const cardsHtml = renderHandCardsRow(raw, false);
    return `
      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="text-[10px] font-bold text-amber-300">최고 ${parsed.name}</span>
        ${cardsHtml}
      </div>
    `;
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

  function registerGame(gameType, hooks) {
    gameModules[gameType] = hooks || {};
    if (hubState.currentUser && hubState.activeBundle[gameType] && typeof hooks.applySavedState === "function") {
      hooks.applySavedState(hubState.activeBundle[gameType]);
      if (PAGE_TYPE === gameType && typeof hooks.renderAll === "function") {
        hooks.renderAll();
      }
    }
    if (PAGE_TYPE === "lobby" && typeof hooks.updateLobbyBadge === "function") {
      hooks.updateLobbyBadge(getLobbyBadgeArg(gameType));
    }
  }

  async function persistActiveBundle() {
    if (!hubState.currentUser) return;
    const nowMs = Date.now();
    const nextBundle = {
      updatedAt: nowMs,
      word: gameModules.word?.getSnapshot ? gameModules.word.getSnapshot() : hubState.activeBundle.word,
      sudoku: gameModules.sudoku?.getSnapshot ? gameModules.sudoku.getSnapshot() : hubState.activeBundle.sudoku,
      baseball: gameModules.baseball?.getSnapshot ? gameModules.baseball.getSnapshot() : hubState.activeBundle.baseball,
      nonogram: gameModules.nonogram?.getSnapshot ? gameModules.nonogram.getSnapshot() : hubState.activeBundle.nonogram,
      crowns: gameModules.crowns?.getSnapshot ? gameModules.crowns.getSnapshot() : hubState.activeBundle.crowns,
      numberlink: gameModules.numberlink?.getSnapshot ? gameModules.numberlink.getSnapshot() : hubState.activeBundle.numberlink,
      holdem: gameModules.holdem?.getSnapshot ? gameModules.holdem.getSnapshot() : hubState.activeBundle.holdem,
      seotda: gameModules.seotda?.getSnapshot ? gameModules.seotda.getSnapshot() : hubState.activeBundle.seotda,
      roulette: gameModules.roulette?.getSnapshot ? gameModules.roulette.getSnapshot() : hubState.activeBundle.roulette,
      lotto: gameModules.lotto?.getSnapshot ? gameModules.lotto.getSnapshot() : hubState.activeBundle.lotto,
      reaction: gameModules.reaction?.getSnapshot ? gameModules.reaction.getSnapshot() : hubState.activeBundle.reaction,
      simon: gameModules.simon?.getSnapshot ? gameModules.simon.getSnapshot() : hubState.activeBundle.simon,
      yahtzee: gameModules.yahtzee?.getSnapshot ? gameModules.yahtzee.getSnapshot() : hubState.activeBundle.yahtzee,
      teemo: gameModules.teemo?.getSnapshot ? gameModules.teemo.getSnapshot() : hubState.activeBundle.teemo,
      survivor: gameModules.survivor?.getSnapshot ? gameModules.survivor.getSnapshot() : hubState.activeBundle.survivor
    };

    BUNDLE_KEYS.forEach((k) => {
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
    if (recData) {
      hubState.cachedAllRecords = recData;
    }
    refreshLobbyBadges();
    const modalStats = document.getElementById("modal-stats");
    if (modalStats && !modalStats.classList.contains("hidden")) {
      renderMyStatsPanel(hubState.selectedStatsGame);
      if (hubState.activeStatsSubTab === "ranking") {
        drawRankingForType(hubState.selectedStatsGame);
      }
    }
  }

  async function recordBotResults(gameType, results) {
    if (!sb || !Array.isArray(results) || results.length === 0) return;
    const { error } = await sb.rpc("record_bot_results", {
      p_game_type: gameType,
      p_results: results
    });
    if (error) {
      console.warn("bot_stats 저장 실패:", error.message);
      showToast(`봇 기록 저장 실패: ${error.message}`, 3500);
      return;
    }
    const { data: botData } = await sb
      .from("bot_stats")
      .select("game_type, bot_id, played, wins, rank_sum, points, best_hand, knockouts")
      .eq("game_type", gameType);
    if (Array.isArray(botData)) {
      hubState.cachedBotStats[gameType] = botData;
    }
  }

  function refreshLobbyBadges() {
    if (PAGE_TYPE !== "lobby") return;
    Object.entries(gameModules).forEach(([gType, mod]) => {
      if (typeof mod.updateLobbyBadge === "function") {
        mod.updateLobbyBadge(getLobbyBadgeArg(gType));
      }
    });
  }

  async function loadCloudDataForUser(userId) {
    if (sb) {
      const recData = await fetchAllRecordsFromDb();
      if (recData) {
        hubState.cachedAllRecords = recData;
      }

      const { data: botData, error: botError } = await sb
        .from("bot_stats")
        .select("game_type, bot_id, played, wins, rank_sum, points, best_hand, knockouts")
        .in("game_type", ["holdem", "seotda"]);
      if (botError) {
        console.warn("bot_stats 조회 실패:", botError.message);
      } else if (Array.isArray(botData)) {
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
      const { data: ag } = await sb
        .from("active_games")
        .select("game_state, updated_at")
        .eq("user_id", userId)
        .maybeSingle();
      if (ag?.game_state) {
        cloudBundle = ag.game_state;
        cloudTs = parseTs(ag.updated_at);
      }
    }

    const bLocalTs = localBundle ? parseTs(localBundle.updatedAt) : 0;
    const bCloudTs = cloudBundle ? Math.max(parseTs(cloudBundle.updatedAt), cloudTs) : 0;
    const chosen = (cloudBundle && (!localBundle || bCloudTs >= bLocalTs)) ? cloudBundle : localBundle;

    hubState.activeBundle = {
      updatedAt: parseTs(chosen?.updatedAt) || Date.now(),
      word: chosen?.word || null,
      sudoku: chosen?.sudoku || null,
      baseball: chosen?.baseball || null,
      nonogram: chosen?.nonogram || null,
      crowns: chosen?.crowns || null,
      numberlink: chosen?.numberlink || null,
      holdem: chosen?.holdem || null,
      seotda: chosen?.seotda || null,
      roulette: chosen?.roulette || null,
      lotto: chosen?.lotto || null,
      reaction: chosen?.reaction || null,
      simon: chosen?.simon || null,
      yahtzee: chosen?.yahtzee || null,
      teemo: chosen?.teemo || null,
      survivor: chosen?.survivor || null
    };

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
      const el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
  }

  function runWithForfeitGuard(actionFn, messageHtml) {
    const mod = gameModules[PAGE_TYPE];
    if (mod && typeof mod.needsForfeit === "function" && mod.needsForfeit()) {
      hubState.pendingAction = async () => {
        if (typeof mod.onForfeitConfirmed === "function") {
          await mod.onForfeitConfirmed();
        }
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
    try {
      if (hubState.currentUser) {
        await persistActiveBundle();
      }
    } catch (_) {}
    location.href = targetUrl;
  }

  function renderHelpModalContent(gameKey) {
    const tabsWrap = document.getElementById("help-game-tabs");
    const title = document.getElementById("help-title");
    const body = document.getElementById("help-body");
    if (!tabsWrap || !title || !body) return;

    const tabItems = [
      { id: "lobby", label: "전체 안내" },
      { id: "word", label: "단어추리" },
      { id: "sudoku", label: "스도쿠" },
      { id: "baseball", label: "숫자야구" },
      { id: "nonogram", label: "노노그램" },
      { id: "crowns", label: "크라운즈" },
      { id: "numberlink", label: "넘버링크" },
      { id: "holdem", label: "텍사스홀덤" },
      { id: "seotda", label: "섯다" },
      { id: "roulette", label: "룰렛" },
      { id: "lotto", label: "로또" },
      { id: "reaction", label: "반응속도" },
      { id: "simon", label: "사이먼" },
      { id: "yahtzee", label: "야찌" },
      { id: "teemo", label: "티모키우기" },
      { id: "survivor", label: "서바이버" }
    ];

    tabsWrap.className = "grid grid-cols-3 sm:grid-cols-4 gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 mb-3 text-[10px] sm:text-xs font-extrabold";
    tabsWrap.innerHTML = "";
    tabItems.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = t.id === gameKey
        ? "py-1.5 rounded-lg bg-zinc-700 text-white transition whitespace-nowrap"
        : "py-1.5 rounded-lg text-zinc-400 hover:text-white transition whitespace-nowrap";
      btn.textContent = t.label;
      btn.addEventListener("click", () => renderHelpModalContent(t.id));
      tabsWrap.appendChild(btn);
    });

    if (gameKey === "lobby") {
      title.textContent = "미니게임 허브 안내";
      body.innerHTML = `
        <p><strong>단어추리:</strong> 6번 안에 두 글자 한국어 명사의 자모 배열을 맞히는 추리 게임입니다.</p>
        <p><strong>스도쿠:</strong> 9×9 보드에 1~9 숫자를 채우는 퍼즐로, 실수 3회 제한과 난이도별 기록 경쟁을 지원합니다.</p>
        <p><strong>숫자야구:</strong> 3자리·4자리 숫자의 스트라이크(S)·볼(B) 단서로 정답을 추리합니다.</p>
        <p><strong>노노그램:</strong> 가로·세로 숫자 힌트로 칸을 칠하거나 X 표시해 그림을 완성하는 논리 퍼즐입니다.</p>
        <p><strong>크라운즈:</strong> 각 행·열·색상 구역에 왕관 1개씩을 배치하고 인접(대각선 포함)을 피하는 퍼즐입니다.</p>
        <p><strong>넘버링크:</strong> 같은 번호/색 양끝을 선으로 잇고 보드의 모든 칸을 빈칸 없이 채우는 퍼즐입니다.</p>
        <p><strong>텍사스홀덤:</strong> 9-Max GTO 봇 대전이며, 0점 시작 포인트 합산과 봇 글로벌 랭킹을 지원합니다.</p>
        <p><strong>섯다:</strong> 4인 봇 대전이며, 세션 종료 시 +3 / -1 포인트가 정산됩니다.</p>
        <p><strong>룰렛:</strong> 구역당 1pt로 스핀할 수 있는 유러피언 룰렛이며, 정산 결과가 전체 포인트 랭킹에 합산됩니다.</p>
        <p><strong>로또:</strong> 1~45 중 6개를 선택해 1pt로 추첨하며, 정산 결과가 전체 포인트 랭킹에 합산됩니다.</p>
        <p><strong>반응속도:</strong> 화면이 초록색으로 바뀌면 빠르게 터치해 5회 1판 기준으로 1회 최고·1판 최고·평균속도를 겨룹니다.</p>
        <p><strong>사이먼:</strong> 4색 패드가 반짝이는 순서를 기억해 따라 누르며 최고기록·평균기록을 겨룹니다.</p>
        <p><strong>야찌:</strong> 주사위 5개를 최대 3번 굴려 12개 족보를 채우며 최고점수·평균점수·야찌횟수를 겨룹니다.</p>
        <p><strong>티모키우기:</strong> 초기화 없이 이어지는 3D 방치형 자동전투 게임으로 최대 6시간 미니언 사냥 골드와 웨이브·처치 랭킹을 지원합니다.</p>
        <p><strong>서바이버:</strong> WASD/방향키/터치 이동과 자동 사격으로 생존하며 최장시간·평균시간 랭킹을 겨룹니다.</p>
      `;
    } else if (typeof gameModules[gameKey]?.getHelpContent === "function") {
      const helpData = gameModules[gameKey].getHelpContent();
      title.textContent = helpData.title;
      body.innerHTML = helpData.html;
    }
  }

  function openHelpModal() {
    closeAllModals();
    renderHelpModalContent(PAGE_TYPE === "lobby" ? "lobby" : PAGE_TYPE);
    document.getElementById("modal-help")?.classList.remove("hidden");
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

  function detectCurrentPlayingFilter(gType) {
    const def = RANKING_DEFS[gType];
    if (!def) return "all";
    const validIds = new Set(def.filters.map((f) => f.id));

    if (typeof gameModules[gType]?.getActiveRankingFilter === "function") {
      const hookFilter = gameModules[gType].getActiveRankingFilter();
      if (hookFilter && validIds.has(hookFilter)) return hookFilter;
    }

    const snap = (PAGE_TYPE === gType && typeof gameModules[gType]?.getSnapshot === "function")
      ? gameModules[gType].getSnapshot()
      : hubState.activeBundle[gType];

    if (!snap) return "all";

    if (gType === "sudoku" || gType === "nonogram" || gType === "crowns" || gType === "numberlink") {
      const diff = String(snap.difficulty || "");
      return validIds.has(diff) ? diff : "all";
    }

    if (gType === "baseball") {
      const digits = Number(snap.digitsCount) || 3;
      const dup = Boolean(snap.allowDuplicates);
      if (dup) return validIds.has("dup_all") ? "dup_all" : "all";
      const key = `${digits}_nodup`;
      return validIds.has(key) ? key : "all";
    }

    if (gType === "word") {
      const modeStr = String(snap.mode || "");
      if (validIds.has(modeStr)) return modeStr;
      const lenStr = String(snap.targetLength || "");
      if (validIds.has(lenStr)) return lenStr;
      return "all";
    }

    return "all";
  }

  function summarizeRecords(recs) {
    const list = recs || [];
    const played = list.length;
    const wins = list.filter((r) => Boolean(r.is_win)).length;
    let totalAttempts = 0;
    let winAttempts = 0;
    let winSecSum = 0;
    let winSecCount = 0;
    let bestSec = null;
    let bestTries = null;
    let streak = 0;
    let maxStreak = 0;

    const sorted = [...list].sort((a, b) => parseTs(a.created_at) - parseTs(b.created_at));
    for (const r of sorted) {
      const att = Number(r.attempts) || 0;
      totalAttempts += att;
      if (Boolean(r.is_win)) {
        streak += 1;
        if (streak > maxStreak) maxStreak = streak;
        if (att > 0) {
          winAttempts += att;
          if (bestTries === null || att < bestTries) bestTries = att;
        }
        const sec = Number(r.clear_seconds);
        if (!Number.isNaN(sec) && sec >= 0) {
          winSecSum += sec;
          winSecCount += 1;
          if (bestSec === null || sec < bestSec) bestSec = sec;
        }
      } else {
        streak = 0;
      }
    }

    return {
      played,
      wins,
      winRate: getWinRate(wins, played),
      avgAttempts: played > 0 ? (totalAttempts / played).toFixed(1) : "0.0",
      avgWinAttempts: wins > 0 ? (winAttempts / wins).toFixed(1) : "-",
      bestTries,
      bestSec,
      avgSec: winSecCount > 0 ? Math.round(winSecSum / winSecCount) : null,
      maxStreak
    };
  }

  function ensureStandardSummaryGrid() {
    const wrap = document.querySelector("#panel-my-stats > div.grid");
    if (!wrap || document.getElementById("st-wins")) return;
    wrap.className = "grid grid-cols-4 gap-2 text-center mb-4";
    wrap.innerHTML = `
      <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div id="st-wins" class="text-lg font-black text-white">0승</div><div class="text-[11px] text-zinc-400">승수</div></div>
      <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div id="st-winrate" class="text-lg font-black text-emerald-400">0%</div><div class="text-[11px] text-zinc-400">승률</div></div>
      <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div id="st-metric3" class="text-lg font-black text-amber-400">0.0</div><div id="st-metric3-lbl" class="text-[11px] text-zinc-400">평균 시도</div></div>
      <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div id="st-metric4" class="text-lg font-black text-sky-400">0</div><div id="st-metric4-lbl" class="text-[11px] text-zinc-400">최대 연승</div></div>
    `;
  }

  function renderMyStatsPanel(gType) {
    const nickname = getUserDisplayName(hubState.currentUser);
    const subCards = document.getElementById("stats-sub-cards");
    const distWrap = document.getElementById("word-dist-wrap");
    if (!subCards || !distWrap) return;

    distWrap.classList.add("hidden");
    const records = getUserRecordsByType(gType);

    if (gType !== "lobby") {
      ensureStandardSummaryGrid();
    }

    if (gType === "survivor") {
      let bestTime = 0, sumTime = 0, bestKills = 0, bestLv = 1;
      for (const r of records) {
        const m = parseSurvivorMeta(r.target_word, r.attempts, r.clear_seconds);
        sumTime += m.time;
        if (m.time > bestTime) bestTime = m.time;
        if (m.kills > bestKills) bestKills = m.kills;
        if (m.lv > bestLv) bestLv = m.lv;
      }
      const avgTime = records.length > 0 ? Math.round(sumTime / records.length) : 0;

      const targetWins = wWins + sWins + bWins + nWins + cWins + nlWins;
      const totalWins = targetWins + hWins + sdWins;
      const totalPoints = hPts + sdPts + rlPts + ltPts;
      const targetPlayed = nonPointGames.length;
      const targetWinRate = getWinRate(targetWins, targetPlayed);

      setText("stats-modal-title", "전체 게임 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 전체 ${totalPlayed}전 ${totalWins}승`);

      const summaryGrid = document.querySelector("#panel-my-stats > div.grid");
      if (summaryGrid) {
        summaryGrid.className = "grid grid-cols-3 sm:grid-cols-6 gap-2 text-center mb-4";
        summaryGrid.innerHTML = `
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div class="text-base font-black text-amber-400">${totalPlayed}전</div><div class="text-[10px] text-zinc-400">총 판수</div></div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div class="text-base font-black text-white">${totalWins}승</div><div class="text-[10px] text-zinc-400">승수</div></div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div class="text-base font-black ${totalPoints >= 0 ? "text-yellow-300" : "text-rose-400"}">${formatSignedPt(totalPoints)}</div><div class="text-[10px] text-zinc-400">포인트</div></div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div class="text-base font-black text-emerald-400">${targetWinRate}%</div><div class="text-[10px] text-zinc-400">승률</div></div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div class="text-base font-black text-lime-300">${targetWins}승</div><div class="text-[10px] text-zinc-400">대상승수</div></div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2"><div class="text-base font-black text-sky-400">${targetPlayed}전</div><div class="text-[10px] text-zinc-400">대상판수</div></div>
        `;
      }

      subCards.className = "grid grid-cols-2 gap-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center">
          <div class="font-black text-cyan-400 mb-1">최장시간</div>
          <div class="text-white text-base font-black">${bestTime}s</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center">
          <div class="font-black text-amber-300 mb-1">평균시간</div>
          <div class="text-white text-base font-black">${avgTime}s</div>
        </div>
      `;
      return;
    }

    if (gType === "teemo") {
      const snap = (PAGE_TYPE === "teemo" && gameModules.teemo?.getSnapshot)
        ? gameModules.teemo.getSnapshot()
        : hubState.activeBundle.teemo;
      let bestWave = Math.max(1, Number(snap?.waveSet) || 1);
      let totalCs = Math.max(0, Number(snap?.cs) || 0);
      for (const r of records) {
        const m = parseTeemoMeta(r.target_word, r.attempts, r.clear_seconds);
        if (m.waveSet > bestWave) bestWave = m.waveSet;
        if (m.cs > totalCs) totalCs = m.cs;
      }

      setText("stats-modal-title", "티모키우기 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 방치형 이어하기`);
      setText("st-wins", `${bestWave}`);
      setText("st-winrate", totalCs.toLocaleString());
      setText("st-metric3-lbl", "웨이브");
      setText("st-metric3", `${bestWave}`);
      setText("st-metric4-lbl", "처치");
      setText("st-metric4", totalCs.toLocaleString());

      subCards.className = "grid grid-cols-2 gap-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center">
          <div class="font-black text-sky-400 mb-1">웨이브</div>
          <div class="text-white text-base font-black">${bestWave}</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center">
          <div class="font-black text-lime-400 mb-1">처치</div>
          <div class="text-white text-base font-black">${totalCs.toLocaleString()}</div>
        </div>
      `;
      return;
    }

    if (gType === "yahtzee") {
      const parsed = records.map((r) => parseYahtzeeMeta(r.target_word, r.attempts));
      const scores = parsed.map((x) => x.score).filter((v) => v !== null && !Number.isNaN(v));
      const yahtzeeTotal = parsed.reduce((acc, x) => acc + (x.yahtzee || 0), 0);
      const played = scores.length;
      const best = played > 0 ? Math.max(...scores) : null;
      const avg = played > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / played) : null;

      setText("stats-modal-title", "야찌 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${played}판`);
      setText("st-wins", best !== null ? `${best}점` : "-");
      setText("st-winrate", avg !== null ? `${avg}점` : "-");
      setText("st-metric3-lbl", "야찌횟수");
      setText("st-metric3", `${yahtzeeTotal}회`);
      setText("st-metric4-lbl", "총 판수");
      setText("st-metric4", `${played}판`);

      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-emerald-400 mb-0.5">최고점수</div>
          <div class="text-white font-bold">${best !== null ? `${best}점` : "-"}</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-sky-400 mb-0.5">평균점수</div>
          <div class="text-white font-bold">${avg !== null ? `${avg}점` : "-"}</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-amber-300 mb-0.5">야찌횟수</div>
          <div class="text-white font-bold">${yahtzeeTotal}회</div>
        </div>
      `;
      return;
    }

    if (gType === "simon") {
      const scores = records
        .map((r) => parseSimonMeta(r.target_word, r.attempts).cleared)
        .filter((v) => v !== null && !Number.isNaN(v));
      const played = scores.length;
      const best = played > 0 ? Math.max(...scores) : null;
      const avg = played > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / played) * 10) / 10 : null;
      const last = played > 0 ? scores[scores.length - 1] : null;

      setText("stats-modal-title", "사이먼 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${played}판`);
      setText("st-wins", best !== null ? `${best}R` : "-");
      setText("st-winrate", avg !== null ? `${avg}R` : "-");
      setText("st-metric3-lbl", "총 판수");
      setText("st-metric3", `${played}판`);
      setText("st-metric4-lbl", "최근 통과");
      setText("st-metric4", last !== null ? `${last}R` : "-");

      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-emerald-400 mb-0.5">최고기록</div>
          <div class="text-white font-bold">${best !== null ? `${best}R` : "-"}</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-sky-400 mb-0.5">평균기록</div>
          <div class="text-white font-bold">${avg !== null ? `${avg}R` : "-"}</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-amber-300 mb-0.5">총 판수</div>
          <div class="text-white font-bold">${played}판</div>
        </div>
      `;
      return;
    }

    if (gType === "reaction") {
      const played = records.length;
      let bestSingle = null;
      let bestGame = null;
      let avgSum = 0;
      let avgCnt = 0;
      for (const r of records) {
        const { bestMs, avgMs } = parseReactionMeta(r.target_word, r.clear_seconds);
        if (bestMs !== null && (bestSingle === null || bestMs < bestSingle)) bestSingle = bestMs;
        if (avgMs !== null) {
          if (bestGame === null || avgMs < bestGame) bestGame = avgMs;
          avgSum += avgMs;
          avgCnt += 1;
        }
      }
      const overallAvg = avgCnt > 0 ? Math.round(avgSum / avgCnt) : null;

      setText("stats-modal-title", "반응속도 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${played}판`);
      setText("st-wins", bestSingle !== null ? `${bestSingle}ms` : "-");
      setText("st-winrate", bestGame !== null ? `${bestGame}ms` : "-");
      setText("st-metric3-lbl", "평균속도");
      setText("st-metric3", overallAvg !== null ? `${overallAvg}ms` : "-");
      setText("st-metric4-lbl", "총 판수");
      setText("st-metric4", `${played}판`);

      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-emerald-400 mb-0.5">1회 최고</div>
          <div class="text-white font-bold">${bestSingle !== null ? `${bestSingle}ms` : "-"}</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-sky-400 mb-0.5">1판 최고</div>
          <div class="text-white font-bold">${bestGame !== null ? `${bestGame}ms` : "-"}</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-amber-300 mb-0.5">평균속도</div>
          <div class="text-white font-bold">${overallAvg !== null ? `${overallAvg}ms` : "-"}</div>
        </div>
      `;
      return;
    }

    if (gType === "lotto") {
      const played = records.length;
      const wins = records.filter((r) => Boolean(r.is_win)).length;
      let points = 0;
      let bestRank = 0;
      let bestMeta = null;
      const rankCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const r of records) {
        const meta = parseLottoMeta(r.target_word, r.is_win);
        points += meta.delta;
        if (meta.rank >= 1 && meta.rank <= 5) {
          rankCounts[meta.rank] += 1;
          if (bestRank === 0 || meta.rank < bestRank) bestRank = meta.rank;
          if (meta.win.length > 0 && (!bestMeta || meta.rank < bestMeta.rank || (meta.rank === bestMeta.rank && meta.delta >= bestMeta.delta))) {
            bestMeta = meta;
          }
        }
      }

      setText("stats-modal-title", "로또 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${played}회 ${wins}당첨`);
      setText("st-wins", `${wins}회`);
      setText("st-winrate", formatSignedPt(points));
      setText("st-metric3-lbl", "최고등수");
      setText("st-metric3", bestRank > 0 ? `${bestRank}등` : "-");
      setText("st-metric4-lbl", "총 추첨");
      setText("st-metric4", `${played}회`);

      const bestBadgeHtml = renderLottoBestBadge(bestMeta);
      subCards.className = "space-y-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="grid grid-cols-5 gap-1.5">
          ${[1, 2, 3, 4, 5].map((rk) => `
            <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
              <div class="font-black text-indigo-300 mb-0.5">${rk}등</div>
              <div class="text-white font-bold">${rankCounts[rk]}</div>
            </div>
          `).join("")}
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 min-h-[46px] flex items-center">
          ${bestBadgeHtml || '<span class="text-[11px] text-zinc-500">저장된 최고 당첨번호 기록 없음</span>'}
        </div>
      `;
      return;
    }

    if (gType === "roulette") {
      const played = records.length;
      const hits = records.filter((r) => Boolean(r.is_win)).length;
      let points = 0;
      let maxGain = played > 0 ? -Infinity : 0;
      let totalBets = 0;
      let totalHits = 0;
      for (const r of records) {
        const meta = parseRouletteMeta(r.target_word, r.attempts, r.is_win);
        points += meta.delta;
        if (meta.delta > maxGain) maxGain = meta.delta;
        totalBets += meta.bets;
        totalHits += meta.hits;
      }
      const avgGain = played > 0 ? points / played : 0;
      const areaRate = totalBets > 0 ? getWinRate(totalHits, totalBets) : 0;

      setText("stats-modal-title", "룰렛 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${played}스핀 ${hits}판 적중`);
      setText("st-wins", `${hits}판`);
      setText("st-winrate", formatSignedPt(points));
      setText("st-metric3-lbl", "최대획득");
      setText("st-metric3", played > 0 ? formatSignedPt(maxGain) : "0pt");
      setText("st-metric4-lbl", "평균획득");
      setText("st-metric4", played > 0 ? formatSignedFixed1(avgGain) : "0.0pt");

      subCards.className = "grid grid-cols-2 gap-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-emerald-400 mb-1">구역 적중</div>
          <div class="text-white font-bold">${totalHits} / ${totalBets || "-"} (${areaRate}%)</div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
          <div class="font-black text-amber-300 mb-1">총 스핀</div>
          <div class="text-white font-bold">${played}회</div>
        </div>
      `;
      return;
    }

    if (gType === "seotda") {
      const played = records.length;
      const wins = records.filter((r) => Boolean(r.is_win)).length;
      const winRate = getWinRate(wins, played);
      const points = records.reduce((acc, r) => acc + (SEOTDA_POINTS_MAP[Number(r.placement)] ?? -1), 0);
      const knockouts = records.reduce((acc, r) => acc + (Number(r.knockouts) || 0), 0);

      const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
      for (const r of records) {
        const pl = Number(r.placement);
        if (counts[pl] !== undefined) counts[pl] += 1;
      }

      setText("stats-modal-title", "섯다 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${played}전 ${wins}우승`);
      setText("st-wins", `${wins}회`);
      setText("st-winrate", formatSignedPt(points));
      setText("st-metric3-lbl", "우승률");
      setText("st-metric3", `${winRate}%`);
      setText("st-metric4-lbl", "총 판수");
      setText("st-metric4", `${played}전`);

      subCards.className = "space-y-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="grid grid-cols-2 gap-2">
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
            <div class="font-black text-yellow-300 mb-1">1위 / 2위</div>
            <div class="text-white font-bold">${counts[1]} / ${counts[2]}</div>
          </div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
            <div class="font-black text-rose-400 mb-1">3위 / 4위</div>
            <div class="text-white font-bold">${counts[3]} / ${counts[4]}</div>
          </div>
        </div>
        <div class="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 flex items-center justify-between">
          <span class="text-[11px] font-black text-emerald-400">KO(처치)</span>
          <span class="text-sm font-black text-white">${knockouts}회</span>
        </div>
      `;
      return;
    }

    if (gType === "holdem") {
      const played = records.length;
      const wins = records.filter((r) => Boolean(r.is_win)).length;
      const winRate = getWinRate(wins, played);
      const points = records.reduce((acc, r) => acc + (HOLDEM_POINTS_MAP[Number(r.placement)] ?? 0), 0);
      const knockouts = records.reduce((acc, r) => acc + (Number(r.knockouts) || 0), 0);

      const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
      let bestHandRaw = "";
      for (const r of records) {
        const pl = Number(r.placement);
        if (counts[pl] !== undefined) counts[pl] += 1;
        if (r.target_word && cmpHandRecord(r.target_word, bestHandRaw) > 0) {
          bestHandRaw = r.target_word;
        }
      }

      setText("stats-modal-title", "텍사스홀덤 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${played}전 ${wins}우승`);
      setText("st-wins", `${wins}회`);
      setText("st-winrate", formatSignedPt(points));
      setText("st-metric3-lbl", "우승률");
      setText("st-metric3", `${winRate}%`);
      setText("st-metric4-lbl", "총 판수");
      setText("st-metric4", `${played}전`);

      const bestHandHtml = renderHandCardsBadge(bestHandRaw);
      subCards.className = "space-y-2 mb-3 text-xs";
      subCards.innerHTML = `
        <div class="grid grid-cols-3 gap-2">
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
            <div class="font-black text-yellow-300 mb-1">1·2·3위</div>
            <div class="text-white font-bold">${counts[1]} / ${counts[2]} / ${counts[3]}</div>
          </div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
            <div class="font-black text-zinc-300 mb-1">4·5·6위</div>
            <div class="text-white font-bold">${counts[4]} / ${counts[5]} / ${counts[6]}</div>
          </div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center">
            <div class="font-black text-rose-400 mb-1">7·8·9위</div>
            <div class="text-white font-bold">${counts[7]} / ${counts[8]} / ${counts[9]}</div>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div class="sm:col-span-2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 flex items-center min-h-[42px]">
            ${bestHandHtml || '<span class="text-[11px] text-zinc-500">최고 족보 기록 없음</span>'}
          </div>
          <div class="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 flex flex-col items-center justify-center text-center">
            <div class="text-[10px] font-black text-emerald-400">KO(처치)</div>
            <div class="text-sm font-black text-white mt-0.5">${knockouts}회</div>
          </div>
        </div>
      `;
      return;
    }

    if (gType === "word") {
      const s = summarizeRecords(records);
      setText("stats-modal-title", "단어추리 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${s.played}전 ${s.wins}승`);
      setText("st-wins", `${s.wins}승`);
      setText("st-winrate", `${s.winRate}%`);
      setText("st-metric3-lbl", "평균 시도");
      setText("st-metric3", `${s.avgAttempts}회`);
      setText("st-metric4-lbl", "최대 연승");
      setText("st-metric4", `${s.maxStreak}연승`);

      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = "";
      [
        { id: "5", label: "5칸" },
        { id: "6", label: "6칸" },
        { id: "7", label: "7칸" }
      ].forEach((cfg) => {
        const sub = summarizeRecords(records.filter((r) => String(r.mode) === cfg.id));
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center";
        el.innerHTML = `
          <div class="font-black text-emerald-400 mb-1">${cfg.label}</div>
          <div class="text-white font-bold">${sub.wins}승 / ${sub.played}전 (${sub.winRate}%)</div>
          <div class="text-[10px] text-zinc-400 mt-0.5">평균 ${sub.played > 0 ? sub.avgAttempts + "회" : "-"} · 연승 ${sub.maxStreak}</div>
        `;
        subCards.appendChild(el);
      });
      return;
    }

    if (gType === "sudoku") {
      const s = summarizeRecords(records);
      setText("stats-modal-title", "스도쿠 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${s.played}전 ${s.wins}승`);
      setText("st-wins", `${s.wins}승`);
      setText("st-winrate", `${s.winRate}%`);
      setText("st-metric3-lbl", "최단 시간");
      setText("st-metric3", formatSec(s.bestSec));
      setText("st-metric4-lbl", "평균 시간");
      setText("st-metric4", formatSec(s.avgSec));

      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = "";
      [
        { id: "easy", label: "쉬움" },
        { id: "medium", label: "보통" },
        { id: "hard", label: "어려움" }
      ].forEach((cfg) => {
        const sub = summarizeRecords(records.filter((r) => String(r.mode) === cfg.id));
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center";
        el.innerHTML = `
          <div class="font-black text-sky-400 mb-1">${cfg.label}</div>
          <div class="text-white font-bold">${sub.wins}승 / ${sub.played}전 (${sub.winRate}%)</div>
          <div class="text-[10px] text-zinc-400 mt-0.5">최단 ${formatSec(sub.bestSec)} · 평균 ${formatSec(sub.avgSec)}</div>
        `;
        subCards.appendChild(el);
      });
      return;
    }

    if (gType === "baseball") {
      const s = summarizeRecords(records);
      setText("stats-modal-title", "숫자야구 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${s.played}전 ${s.wins}승`);
      setText("st-wins", `${s.wins}승`);
      setText("st-winrate", `${s.winRate}%`);
      setText("st-metric3-lbl", "승리 평균");
      setText("st-metric3", s.wins > 0 ? `${s.avgWinAttempts}회` : "-회");
      setText("st-metric4-lbl", "총 판수");
      setText("st-metric4", `${s.played}전`);

      subCards.className = "grid grid-cols-2 gap-2 mb-3 text-xs";
      subCards.innerHTML = "";
      [
        { id: "3_nodup", label: "3자리" },
        { id: "3_dup", label: "3자리(중복)" },
        { id: "4_nodup", label: "4자리" },
        { id: "4_dup", label: "4자리(중복)" }
      ].forEach((cfg) => {
        const sub = summarizeRecords(records.filter((r) => String(r.mode) === cfg.id));
        const bestLabel = sub.bestTries !== null ? `${sub.bestTries}회` : "-";
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center";
        el.innerHTML = `
          <div class="font-black text-amber-400 mb-1">${cfg.label}</div>
          <div class="text-white font-bold">${sub.wins}승 / ${sub.played}전 (${sub.winRate}%)</div>
          <div class="text-[10px] text-zinc-400 mt-0.5">평균 ${sub.avgWinAttempts}회 · 최소 ${bestLabel}</div>
        `;
        subCards.appendChild(el);
      });
      return;
    }

    if (gType === "nonogram") {
      const s = summarizeRecords(records);
      setText("stats-modal-title", "노노그램 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${s.played}전 ${s.wins}승`);
      setText("st-wins", `${s.wins}승`);
      setText("st-winrate", `${s.winRate}%`);
      setText("st-metric3-lbl", "최단 시간");
      setText("st-metric3", formatSec(s.bestSec));
      setText("st-metric4-lbl", "평균 시간");
      setText("st-metric4", formatSec(s.avgSec));

      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = "";
      [
        { id: "easy", label: "5×5" },
        { id: "medium", label: "10×10" },
        { id: "hard", label: "15×15" }
      ].forEach((cfg) => {
        const sub = summarizeRecords(records.filter((r) => String(r.mode) === cfg.id));
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center";
        el.innerHTML = `
          <div class="font-black text-purple-400 mb-1">${cfg.label}</div>
          <div class="text-white font-bold">${sub.wins}승 / ${sub.played}전 (${sub.winRate}%)</div>
          <div class="text-[10px] text-zinc-400 mt-0.5">최단 ${formatSec(sub.bestSec)} · 평균 ${formatSec(sub.avgSec)}</div>
        `;
        subCards.appendChild(el);
      });
      return;
    }

    if (gType === "crowns") {
      const s = summarizeRecords(records);
      setText("stats-modal-title", "크라운즈 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${s.played}전 ${s.wins}승`);
      setText("st-wins", `${s.wins}승`);
      setText("st-winrate", `${s.winRate}%`);
      setText("st-metric3-lbl", "최단 시간");
      setText("st-metric3", formatSec(s.bestSec));
      setText("st-metric4-lbl", "평균 시간");
      setText("st-metric4", formatSec(s.avgSec));

      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = "";
      [
        { id: "easy", label: "5×5" },
        { id: "medium", label: "7×7" },
        { id: "hard", label: "9×9" }
      ].forEach((cfg) => {
        const sub = summarizeRecords(records.filter((r) => String(r.mode) === cfg.id));
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center";
        el.innerHTML = `
          <div class="font-black text-amber-300 mb-1">${cfg.label}</div>
          <div class="text-white font-bold">${sub.wins}승 / ${sub.played}전 (${sub.winRate}%)</div>
          <div class="text-[10px] text-zinc-400 mt-0.5">최단 ${formatSec(sub.bestSec)} · 평균 ${formatSec(sub.avgSec)}</div>
        `;
        subCards.appendChild(el);
      });
      return;
    }

    if (gType === "numberlink") {
      const s = summarizeRecords(records);
      setText("stats-modal-title", "넘버링크 전적 및 랭킹");
      setText("stats-user-label", `${nickname} · 총 ${s.played}전 ${s.wins}승`);
      setText("st-wins", `${s.wins}승`);
      setText("st-winrate", `${s.winRate}%`);
      setText("st-metric3-lbl", "최단 시간");
      setText("st-metric3", formatSec(s.bestSec));
      setText("st-metric4-lbl", "평균 시간");
      setText("st-metric4", formatSec(s.avgSec));

      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = "";
      [
        { id: "easy", label: "6×6" },
        { id: "medium", label: "8×8" },
        { id: "hard", label: "10×10" }
      ].forEach((cfg) => {
        const sub = summarizeRecords(records.filter((r) => String(r.mode) === cfg.id));
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center";
        el.innerHTML = `
          <div class="font-black text-cyan-300 mb-1">${cfg.label}</div>
          <div class="text-white font-bold">${sub.wins}승 / ${sub.played}전 (${sub.winRate}%)</div>
          <div class="text-[10px] text-zinc-400 mt-0.5">최단 ${formatSec(sub.bestSec)} · 평균 ${formatSec(sub.avgSec)}</div>
        `;
        subCards.appendChild(el);
      });
      return;
    }

    const totalPlayed = records.length;
    const winCountGames = records.filter((r) => !LUCK_GAME_TYPES.has(r.game_type || "word") && r.game_type !== "reaction" && r.game_type !== "teemo");
    const totalWins = winCountGames.filter((r) => Boolean(r.is_win)).length;
    const nonPointGames = records.filter((r) => !POINT_GAME_TYPES.has(r.game_type || "word") && !LUCK_GAME_TYPES.has(r.game_type || "word") && r.game_type !== "reaction" && r.game_type !== "teemo");
    const npWins = nonPointGames.filter((r) => Boolean(r.is_win)).length;

    const wRecs = records.filter((r) => (r.game_type || "word") === "word");
    const sRecs = records.filter((r) => r.game_type === "sudoku");
    const bRecs = records.filter((r) => r.game_type === "baseball");
    const nRecs = records.filter((r) => r.game_type === "nonogram");
    const cRecs = records.filter((r) => r.game_type === "crowns");
    const nlRecs = records.filter((r) => r.game_type === "numberlink");
    const hRecs = records.filter((r) => r.game_type === "holdem");
    const sdRecs = records.filter((r) => r.game_type === "seotda");
    const rlRecs = records.filter((r) => r.game_type === "roulette");
    const ltRecs = records.filter((r) => r.game_type === "lotto");
    const rxRecs = records.filter((r) => r.game_type === "reaction");
    const smRecs = records.filter((r) => r.game_type === "simon");
    const yzRecs = records.filter((r) => r.game_type === "yahtzee");
    const svRecs = records.filter((r) => r.game_type === "survivor");
    const tmRecs = records.filter((r) => r.game_type === "teemo");

    const wWins = wRecs.filter((r) => Boolean(r.is_win)).length;
    const sWins = sRecs.filter((r) => Boolean(r.is_win)).length;
    const bWins = bRecs.filter((r) => Boolean(r.is_win)).length;
    const nWins = nRecs.filter((r) => Boolean(r.is_win)).length;
    const cWins = cRecs.filter((r) => Boolean(r.is_win)).length;
    const nlWins = nlRecs.filter((r) => Boolean(r.is_win)).length;
    const hWins = hRecs.filter((r) => Boolean(r.is_win)).length;
    const hPts = hRecs.reduce((acc, r) => acc + (HOLDEM_POINTS_MAP[Number(r.placement)] ?? 0), 0);
    const sdWins = sdRecs.filter((r) => Boolean(r.is_win)).length;
    const sdPts = sdRecs.reduce((acc, r) => acc + (SEOTDA_POINTS_MAP[Number(r.placement)] ?? -1), 0);
    const rlHits = rlRecs.filter((r) => Boolean(r.is_win)).length;
    const rlPts = rlRecs.reduce((acc, r) => acc + parseRouletteMeta(r.target_word, r.attempts, r.is_win).delta, 0);
    const ltHits = ltRecs.filter((r) => Boolean(r.is_win)).length;
    const ltPts = ltRecs.reduce((acc, r) => acc + parseLottoMeta(r.target_word, r.is_win).delta, 0);

    let rxBest = null;
    for (const r of rxRecs) {
      const { bestMs } = parseReactionMeta(r.target_word, r.clear_seconds);
      if (bestMs !== null && (rxBest === null || bestMs < rxBest)) rxBest = bestMs;
    }

    const smScores = smRecs
      .map((r) => parseSimonMeta(r.target_word, r.attempts).cleared)
      .filter((v) => v !== null && !Number.isNaN(v));
    const smBest = smScores.length > 0 ? Math.max(...smScores) : null;

    const yzScores = yzRecs
      .map((r) => parseYahtzeeMeta(r.target_word, r.attempts).score)
      .filter((v) => v !== null && !Number.isNaN(v));
    const yzBest = yzScores.length > 0 ? Math.max(...yzScores) : null;

    let svBest = 0, svSum = 0;
    for (const r of svRecs) {
      const sec = Math.max(0, Number(r.clear_seconds) || 0);
      svSum += sec;
      if (sec > svBest) svBest = sec;
    }
    const svAvg = svRecs.length > 0 ? Math.round(svSum / svRecs.length) : 0;

    let tmBestWave = Math.max(1, Number(hubState.activeBundle.teemo?.waveSet) || 1);
    let tmBestCs = Math.max(0, Number(hubState.activeBundle.teemo?.cs) || 0);
    for (const r of tmRecs) {
      const m = parseTeemoMeta(r.target_word, r.attempts, r.clear_seconds);
      if (m.waveSet > tmBestWave) tmBestWave = m.waveSet;
      if (m.cs > tmBestCs) tmBestCs = m.cs;
    }

    setText("stats-modal-title", "전체 게임 전적 및 랭킹");
    setText("stats-user-label", `${nickname} · 전체 ${totalPlayed}전 ${totalWins}승`);
    setText("st-wins", `${totalWins}승`);
    setText("st-winrate", `${getWinRate(npWins, nonPointGames.length)}%`);
    setText("st-metric3-lbl", "총 판수");
    setText("st-metric3", `${totalPlayed}전`);
    setText("st-metric4-lbl", "승률대상");
    setText("st-metric4", `${nonPointGames.length}전`);

    subCards.className = "grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3 text-xs";
    subCards.innerHTML = `
      <button type="button" data-jump-game="word" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-emerald-400 mb-1">단어추리</div>
        <div class="text-white font-bold">${wWins}승 / ${wRecs.length}전</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">승률 ${getWinRate(wWins, wRecs.length)}%</div>
      </button>
      <button type="button" data-jump-game="sudoku" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-sky-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-sky-400 mb-1">스도쿠</div>
        <div class="text-white font-bold">${sWins}승 / ${sRecs.length}전</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">승률 ${getWinRate(sWins, sRecs.length)}%</div>
      </button>
      <button type="button" data-jump-game="baseball" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-amber-400 mb-1">숫자야구</div>
        <div class="text-white font-bold">${bWins}승 / ${bRecs.length}전</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">승률 ${getWinRate(bWins, bRecs.length)}%</div>
      </button>
      <button type="button" data-jump-game="nonogram" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-purple-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-purple-400 mb-1">노노그램</div>
        <div class="text-white font-bold">${nWins}승 / ${nRecs.length}전</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">승률 ${getWinRate(nWins, nRecs.length)}%</div>
      </button>
      <button type="button" data-jump-game="crowns" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-400/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-amber-300 mb-1">크라운즈</div>
        <div class="text-white font-bold">${cWins}승 / ${cRecs.length}전</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">승률 ${getWinRate(cWins, cRecs.length)}%</div>
      </button>
      <button type="button" data-jump-game="numberlink" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-cyan-400/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-cyan-300 mb-1">넘버링크</div>
        <div class="text-white font-bold">${nlWins}승 / ${nlRecs.length}전</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">승률 ${getWinRate(nlWins, nlRecs.length)}%</div>
      </button>
      <button type="button" data-jump-game="holdem" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-yellow-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-yellow-300 mb-1">텍사스홀덤</div>
        <div class="text-white font-bold">${hWins}우승 / ${hRecs.length}전</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">${formatSignedPt(hPts)}</div>
      </button>
      <button type="button" data-jump-game="seotda" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-lime-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-lime-300 mb-1">섯다</div>
        <div class="text-white font-bold">${sdWins}우승 / ${sdRecs.length}전</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">${formatSignedPt(sdPts)}</div>
      </button>
      <button type="button" data-jump-game="roulette" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-orange-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-orange-300 mb-1">룰렛</div>
        <div class="text-white font-bold">${rlHits}적중 / ${rlRecs.length}회</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">${formatSignedPt(rlPts)}</div>
      </button>
      <button type="button" data-jump-game="lotto" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-indigo-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-indigo-300 mb-1">로또</div>
        <div class="text-white font-bold">${ltHits}당첨 / ${ltRecs.length}회</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">${formatSignedPt(ltPts)}</div>
      </button>
      <button type="button" data-jump-game="reaction" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-rose-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-rose-300 mb-1">반응속도</div>
        <div class="text-white font-bold">${rxRecs.length}판</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">${rxBest !== null ? `최고 ${rxBest}ms` : "-"}</div>
      </button>
      <button type="button" data-jump-game="simon" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-teal-400/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-teal-300 mb-1">사이먼</div>
        <div class="text-white font-bold">${smRecs.length}판</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">${smBest !== null ? `최고 ${smBest}R` : "-"}</div>
      </button>
      <button type="button" data-jump-game="yahtzee" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-400/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-amber-300 mb-1">야찌</div>
        <div class="text-white font-bold">${yzRecs.length}판</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">${yzBest !== null ? `최고 ${yzBest}점` : "-"}</div>
      </button>
      <button type="button" data-jump-game="teemo" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-lime-400/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-lime-300 mb-1">티모키우기</div>
        <div class="text-white font-bold">웨이브 ${tmBestWave}</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">처치 ${tmBestCs.toLocaleString()}</div>
      </button>
      <button type="button" data-jump-game="survivor" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 rounded-xl p-2 text-center transition">
        <div class="font-black text-amber-300 mb-1">서바이버</div>
        <div class="text-white font-bold">${svRecs.length}판</div>
        <div class="text-[11px] text-zinc-400 mt-0.5">최장 ${svBest}s · 평균 ${svAvg}s</div>
      </button>
    `;
    subCards.querySelectorAll(".jump-stat-card").forEach((btn) => {
      btn.addEventListener("click", () => selectStatsGameTab(btn.dataset.jumpGame));
    });
  }

  function getGameRankingFilters(gType) {
    return RANKING_DEFS[gType]?.filters || [];
  }

  function getGameRankingSorts(gType) {
    return RANKING_DEFS[gType]?.sorts || [
      { id: "wins", label: "승수 순" },
      { id: "winrate", label: "승률 순" }
    ];
  }

  function matchesGameRankingFilter(r, gType, filterId) {
    if (!filterId || filterId === "all") return true;
    const fn = RANKING_DEFS[gType]?.matchFilter;
    return typeof fn === "function" ? fn(r, filterId) : String(r.mode) === filterId;
  }

  function renderRankingControls(gType) {
    const filterBar = document.getElementById("rank-filter-bar");
    const sortBar = document.getElementById("rank-sort-bar");
    if (!filterBar || !sortBar) return;

    if (gType === "lobby") {
      hubState.rankFilter = "all";
      filterBar.className = "hidden";
      filterBar.innerHTML = "";
    } else {
      const filters = getGameRankingFilters(gType);
      if (!filters.some((f) => f.id === hubState.rankFilter)) {
        hubState.rankFilter = filters[0]?.id || "all";
      }

      if (filters.length <= 1) {
        filterBar.className = "hidden";
        filterBar.innerHTML = "";
      } else {
        filterBar.className = "flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 mb-2 text-[10px] sm:text-xs font-extrabold overflow-x-auto";
        filterBar.innerHTML = "";
        filters.forEach((f) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = f.id === hubState.rankFilter
            ? "flex-1 py-1.5 px-1.5 rounded-lg bg-zinc-700 text-white transition whitespace-nowrap text-center"
            : "flex-1 py-1.5 px-1.5 rounded-lg text-zinc-400 hover:text-white transition whitespace-nowrap text-center";
          btn.textContent = f.label;
          btn.addEventListener("click", () => {
            hubState.rankFilter = f.id;
            drawRankingForType(gType);
          });
          filterBar.appendChild(btn);
        });
      }
    }

    const sorts = gType === "lobby"
      ? [
          { id: "wins", label: "승수 순" },
          { id: "winrate", label: "승률 순" },
          { id: "points", label: "포인트 순" }
        ]
      : getGameRankingSorts(gType);

    if (!sorts.some((s) => s.id === hubState.rankSort)) {
      hubState.rankSort = sorts[0]?.id || "wins";
    }

    sortBar.className = "flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 font-extrabold overflow-x-auto";
    sortBar.innerHTML = "";
    sorts.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = s.id === hubState.rankSort
        ? "flex-1 py-1 px-2 rounded-lg bg-emerald-600/25 text-emerald-300 border border-emerald-500/40 transition whitespace-nowrap text-[10px] text-center"
        : "flex-1 py-1 px-2 rounded-lg text-zinc-400 hover:text-white border border-transparent transition whitespace-nowrap text-[10px] text-center";
      btn.textContent = s.label;
      btn.addEventListener("click", () => {
        hubState.rankSort = s.id;
        drawRankingForType(gType);
      });
      sortBar.appendChild(btn);
    });
  }

  function drawRankingForType(gType) {
    if (gType === "lobby" && (hubState.rankSort === "max_time" || hubState.rankSort === "avg_time")) {
      hubState.rankSort = "wins";
    }
    renderRankingControls(gType);
    const listEl = document.getElementById("ranking-list");
    if (!listEl) return;

    const filtered = hubState.cachedAllRecords.filter((r) => {
      const rType = r.game_type || "word";
      if (gType === "lobby") return true;
      if (rType !== gType) return false;
      return matchesGameRankingFilter(r, gType, hubState.rankFilter);
    });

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

      if (!items.length) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }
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

    if (gType === "teemo") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            bestWave: 1,
            totalCs: 0
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const m = parseTeemoMeta(r.target_word, r.attempts, r.clear_seconds);
        if (m.waveSet > e.bestWave) e.bestWave = m.waveSet;
        if (m.cs > e.totalCs) e.totalCs = m.cs;
      }

      const items = Array.from(uMap.values()).sort((a, b) => (
        hubState.rankSort === "total_cs"
          ? (b.totalCs - a.totalCs || b.bestWave - a.bestWave)
          : (b.bestWave - a.bestWave || b.totalCs - a.totalCs)
      ));

      if (!items.length) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }

      listEl.innerHTML = "";
      items.forEach((p, idx) => {
        const isMe = p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
        const isCs = hubState.rankSort === "total_cs";
        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
          isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
        }`;
        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
            <div class="truncate">
              <div class="font-extrabold text-white truncate flex items-center gap-1.5">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
              </div>
              <div class="text-[11px] text-zinc-400">웨이브 ${p.bestWave} · 처치 ${p.totalCs.toLocaleString()}</div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-black ${isCs ? "text-lime-400" : "text-sky-400"} text-sm">
              ${isCs ? `${p.totalCs.toLocaleString()}처치` : `웨이브 ${p.bestWave}`}
            </div>
          </div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    if (gType === "yahtzee") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            played: 0,
            bestScore: null,
            scoreSum: 0,
            yahtzeeCount: 0
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const { score, yahtzee } = parseYahtzeeMeta(r.target_word, r.attempts);
        if (score !== null && !Number.isNaN(score)) {
          e.played += 1;
          e.bestScore = e.bestScore === null ? score : Math.max(e.bestScore, score);
          e.scoreSum += score;
        }
        e.yahtzeeCount += yahtzee || 0;
      }

      const items = Array.from(uMap.values()).map((it) => ({
        ...it,
        avgScore: it.played > 0 ? Math.round(it.scoreSum / it.played) : null
      }));

      items.sort((a, b) => {
        if (hubState.rankSort === "avg_score") {
          const diff = (b.avgScore ?? -1) - (a.avgScore ?? -1);
          if (diff !== 0) return diff;
          return (b.bestScore ?? -1) - (a.bestScore ?? -1);
        }
        if (hubState.rankSort === "yahtzee_count") {
          if (b.yahtzeeCount !== a.yahtzeeCount) return b.yahtzeeCount - a.yahtzeeCount;
          return (b.bestScore ?? -1) - (a.bestScore ?? -1);
        }
        const diff = (b.bestScore ?? -1) - (a.bestScore ?? -1);
        if (diff !== 0) return diff;
        return (b.avgScore ?? -1) - (a.avgScore ?? -1);
      });

      if (items.length === 0) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }

      listEl.innerHTML = "";
      items.forEach((p, idx) => {
        const isMe = p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;

        let mainText = p.bestScore !== null ? `${p.bestScore}점` : "-";
        let mainColor = "text-emerald-400";
        if (hubState.rankSort === "avg_score") {
          mainText = p.avgScore !== null ? `${p.avgScore}점` : "-";
          mainColor = "text-sky-400";
        } else if (hubState.rankSort === "yahtzee_count") {
          mainText = `${p.yahtzeeCount}회`;
          mainColor = "text-amber-300";
        }

        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
          isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
        }`;
        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
            <div class="truncate">
              <div class="font-extrabold text-white truncate flex items-center gap-1.5">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
              </div>
              <div class="text-[11px] text-zinc-400">${p.played}판</div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-black ${mainColor} text-sm">${mainText}</div>
          </div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    if (gType === "simon") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            played: 0,
            bestScore: null,
            scoreSum: 0
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const { cleared } = parseSimonMeta(r.target_word, r.attempts);
        if (cleared !== null && !Number.isNaN(cleared)) {
          e.played += 1;
          e.bestScore = e.bestScore === null ? cleared : Math.max(e.bestScore, cleared);
          e.scoreSum += cleared;
        }
      }

      const items = Array.from(uMap.values()).map((it) => ({
        ...it,
        avgScore: it.played > 0 ? Math.round((it.scoreSum / it.played) * 10) / 10 : null
      }));

      items.sort((a, b) => {
        if (hubState.rankSort === "avg_score") {
          const diff = (b.avgScore ?? -1) - (a.avgScore ?? -1);
          if (diff !== 0) return diff;
          return (b.bestScore ?? -1) - (a.bestScore ?? -1);
        }
        const diff = (b.bestScore ?? -1) - (a.bestScore ?? -1);
        if (diff !== 0) return diff;
        return (b.avgScore ?? -1) - (a.avgScore ?? -1);
      });

      if (items.length === 0) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }

      listEl.innerHTML = "";
      items.forEach((p, idx) => {
        const isMe = p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
        const isAvg = hubState.rankSort === "avg_score";
        const mainText = isAvg
          ? (p.avgScore !== null ? `${p.avgScore}R` : "-")
          : (p.bestScore !== null ? `${p.bestScore}R` : "-");
        const mainColor = isAvg ? "text-sky-400" : "text-emerald-400";

        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
          isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
        }`;
        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
            <div class="truncate">
              <div class="font-extrabold text-white truncate flex items-center gap-1.5">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
              </div>
              <div class="text-[11px] text-zinc-400">${p.played}판</div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-black ${mainColor} text-sm">${mainText}</div>
          </div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    if (gType === "reaction") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            played: 0,
            bestSingle: null,
            bestGame: null,
            avgSum: 0,
            avgCnt: 0
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const { bestMs, avgMs } = parseReactionMeta(r.target_word, r.clear_seconds);
        e.played += 1;
        if (bestMs !== null && (e.bestSingle === null || bestMs < e.bestSingle)) e.bestSingle = bestMs;
        if (avgMs !== null) {
          if (e.bestGame === null || avgMs < e.bestGame) e.bestGame = avgMs;
          avgSum += avgMs;
          avgCnt += 1;
        }
      }

      const items = Array.from(uMap.values()).map((it) => ({
        ...it,
        overallAvg: it.avgCnt > 0 ? Math.round(it.avgSum / it.avgCnt) : null
      }));

      items.sort((a, b) => {
        if (hubState.rankSort === "best_game") return (a.bestGame ?? 999999) - (b.bestGame ?? 999999);
        if (hubState.rankSort === "avg_time") return (a.overallAvg ?? 999999) - (b.overallAvg ?? 999999);
        return (a.bestSingle ?? 999999) - (b.bestSingle ?? 999999);
      });

      if (items.length === 0) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }

      listEl.innerHTML = "";
      items.forEach((p, idx) => {
        const isMe = p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;

        let mainText = p.bestSingle !== null ? `${p.bestSingle}ms` : "-";
        let mainColor = "text-emerald-400";
        if (hubState.rankSort === "best_game") {
          mainText = p.bestGame !== null ? `${p.bestGame}ms` : "-";
          mainColor = "text-sky-400";
        } else if (hubState.rankSort === "avg_time") {
          mainText = p.overallAvg !== null ? `${p.overallAvg}ms` : "-";
          mainColor = "text-amber-300";
        }

        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
          isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
        }`;
        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
            <div class="truncate">
              <div class="font-extrabold text-white truncate flex items-center gap-1.5">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
              </div>
              <div class="text-[11px] text-zinc-400">${p.played}판</div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-black ${mainColor} text-sm">${mainText}</div>
          </div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    if (gType === "lotto") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            played: 0,
            wins: 0,
            points: 0,
            bestRank: 99,
            bestMeta: null
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const meta = parseLottoMeta(r.target_word, r.is_win);
        e.played += 1;
        if (r.is_win) e.wins += 1;
        e.points += meta.delta;
        if (meta.rank >= 1 && meta.rank <= 5) {
          if (meta.rank < e.bestRank) e.bestRank = meta.rank;
          if (meta.win.length > 0 && (!e.bestMeta || meta.rank < e.bestMeta.rank || (meta.rank === e.bestMeta.rank && meta.delta >= e.bestMeta.delta))) {
            e.bestMeta = meta;
          }
        }
      }

      const items = Array.from(uMap.values());
      items.sort((a, b) => {
        if (hubState.rankSort === "best_rank") {
          if (a.bestRank !== b.bestRank) return a.bestRank - b.bestRank;
          return b.points - a.points;
        }
        if (hubState.rankSort === "wins") {
          if (b.wins !== a.wins) return b.wins - a.wins;
          return b.points - a.points;
        }
        if (b.points !== a.points) return b.points - a.points;
        if (a.bestRank !== b.bestRank) return a.bestRank - b.bestRank;
        return b.wins - a.wins;
      });

      if (items.length === 0) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }

      const isBestRankTab = hubState.rankSort === "best_rank";
      const isWinsTab = hubState.rankSort === "wins";
      listEl.innerHTML = "";
      items.forEach((p, idx) => {
        const isMe = p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
        const ptStr = formatSignedPt(p.points);
        const bestStr = p.bestRank <= 5 ? `${p.bestRank}등` : "-";

        let mainText = ptStr;
        let mainColor = p.points >= 0 ? "text-yellow-300" : "text-rose-400";
        if (isBestRankTab) {
          mainText = bestStr;
          mainColor = p.bestRank <= 5 ? "text-indigo-300" : "text-zinc-500";
        } else if (isWinsTab) {
          mainText = `${p.wins}회`;
          mainColor = "text-emerald-400";
        }

        const ballsHtml = isBestRankTab ? renderLottoRankBallsCompact(p.bestMeta) : "";
        const rightHtml = isBestRankTab
          ? `<div class="flex items-center gap-1.5 flex-nowrap shrink-0" title="${ptStr}">${ballsHtml}<span class="font-black ${mainColor} text-sm whitespace-nowrap">${mainText}</span></div>`
          : `<div class="font-black ${mainColor} text-sm whitespace-nowrap">${mainText}</div>`;

        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
          isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
        }`;
        row.innerHTML = `
          <div class="flex items-center gap-2 min-w-0 shrink-0">
            <span class="font-black text-sm w-6 text-center shrink-0">${medal}</span>
            <div class="min-w-0">
              <div class="font-extrabold text-white truncate flex items-center gap-1 whitespace-nowrap">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
              </div>
              <div class="text-[11px] text-zinc-400 whitespace-nowrap">${p.played}회 추첨</div>
            </div>
          </div>
          <div class="text-right shrink-0">${rightHtml}</div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    if (gType === "roulette") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            played: 0,
            hits: 0,
            points: 0,
            maxGain: -Infinity
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const meta = parseRouletteMeta(r.target_word, r.attempts, r.is_win);
        e.played += 1;
        if (r.is_win) e.hits += 1;
        e.points += meta.delta;
        if (meta.delta > e.maxGain) e.maxGain = meta.delta;
      }

      const items = Array.from(uMap.values()).map((it) => ({
        ...it,
        avgGain: it.played > 0 ? it.points / it.played : 0,
        maxGain: it.played > 0 && Number.isFinite(it.maxGain) ? it.maxGain : 0
      }));

      items.sort((a, b) => {
        if (hubState.rankSort === "max_gain") {
          if (b.maxGain !== a.maxGain) return b.maxGain - a.maxGain;
          if (b.points !== a.points) return b.points - a.points;
          return b.avgGain - a.avgGain;
        }
        if (hubState.rankSort === "avg_gain") {
          if (b.avgGain !== a.avgGain) return b.avgGain - a.avgGain;
          if (b.points !== a.points) return b.points - a.points;
          return b.maxGain - a.maxGain;
        }
        if (b.points !== a.points) return b.points - a.points;
        if (b.maxGain !== a.maxGain) return b.maxGain - a.maxGain;
        return b.avgGain - a.avgGain;
      });

      if (items.length === 0) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }

      listEl.innerHTML = "";
      items.forEach((p, idx) => {
        const isMe = p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
        let mainText = formatSignedPt(p.points);
        let mainColor = p.points >= 0 ? "text-yellow-300" : "text-rose-400";

        if (hubState.rankSort === "max_gain") {
          mainText = formatSignedPt(p.maxGain);
          mainColor = p.maxGain >= 0 ? "text-amber-300" : "text-rose-400";
        } else if (hubState.rankSort === "avg_gain") {
          mainText = formatSignedFixed1(p.avgGain);
          mainColor = p.avgGain >= 0 ? "text-emerald-400" : "text-rose-400";
        }

        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
          isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
        }`;
        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
            <div class="truncate">
              <div class="font-extrabold text-white truncate flex items-center gap-1.5">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
              </div>
              <div class="text-[11px] text-zinc-400">${p.played}스핀</div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-black ${mainColor} text-sm">${mainText}</div>
          </div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    if (gType === "seotda") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            isBot: false,
            played: 0,
            wins: 0,
            points: 0
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const pl = Number(r.placement) || 4;
        e.played += 1;
        if (r.is_win || pl === 1) e.wins += 1;
        e.points += (SEOTDA_POINTS_MAP[pl] ?? -1);
      }

      const botRows = (hubState.cachedBotStats.seotda || []).map((b) => ({
        userId: `bot:${b.bot_id}`,
        name: b.bot_id,
        isBot: true,
        played: Number(b.played) || 0,
        wins: Number(b.wins) || 0,
        points: Number(b.points) || 0
      }));

      const merged = [...Array.from(uMap.values()), ...botRows].map((it) => ({
        ...it,
        winRate: getWinRate(it.wins, it.played)
      }));

      merged.sort((a, b) => {
        if (hubState.rankSort === "wins") {
          if (b.wins !== a.wins) return b.wins - a.wins;
          return b.points - a.points;
        }
        if (hubState.rankSort === "winrate") {
          if (b.winRate !== a.winRate) return b.winRate - a.winRate;
          return b.points - a.points;
        }
        if (b.points !== a.points) return b.points - a.points;
        return b.wins - a.wins;
      });

      if (merged.length === 0) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }

      listEl.innerHTML = "";
      merged.forEach((p, idx) => {
        const isMe = !p.isBot && p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
        let mainText = formatSignedPt(p.points);
        let mainColor = p.points >= 0 ? "text-yellow-300" : "text-rose-400";
        if (hubState.rankSort === "wins") {
          mainText = `${p.wins}우승`;
          mainColor = p.wins > 0 ? "text-emerald-400" : "text-zinc-300";
        } else if (hubState.rankSort === "winrate") {
          mainText = `${p.winRate}%`;
          mainColor = "text-sky-400";
        }

        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
          isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
        }`;
        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
            <div class="min-w-0">
              <div class="font-extrabold text-white truncate flex items-center gap-1.5">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
                ${p.isBot ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold">BOT</span>' : ""}
              </div>
              <div class="text-[11px] text-zinc-400">${p.played}전</div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-black ${mainColor} text-sm">${mainText}</div>
          </div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    if (gType === "holdem") {
      const uMap = new Map();
      for (const r of filtered) {
        const uid = r.user_id || "unknown";
        if (!uMap.has(uid)) {
          uMap.set(uid, {
            userId: uid,
            name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
            isBot: false,
            played: 0,
            wins: 0,
            points: 0,
            bestHand: ""
          });
        }
        const e = uMap.get(uid);
        if (r.player_name) e.name = r.player_name;
        const pl = Number(r.placement) || 9;
        e.played += 1;
        if (r.is_win || pl === 1) e.wins += 1;
        e.points += (HOLDEM_POINTS_MAP[pl] ?? 0);
        if (r.target_word && cmpHandRecord(r.target_word, e.bestHand) > 0) {
          e.bestHand = r.target_word;
        }
      }

      const botRows = (hubState.cachedBotStats.holdem || []).map((b) => ({
        userId: `bot:${b.bot_id}`,
        name: b.bot_id,
        isBot: true,
        played: Number(b.played) || 0,
        wins: Number(b.wins) || 0,
        points: Number(b.points) || 0,
        bestHand: b.best_hand || ""
      }));

      const merged = [...Array.from(uMap.values()), ...botRows].map((it) => ({
        ...it,
        winRate: getWinRate(it.wins, it.played)
      }));

      merged.sort((a, b) => {
        if (hubState.rankSort === "wins") {
          if (b.wins !== a.wins) return b.wins - a.wins;
          return b.points - a.points;
        }
        if (hubState.rankSort === "winrate") {
          if (b.winRate !== a.winRate) return b.winRate - a.winRate;
          return b.points - a.points;
        }
        if (hubState.rankSort === "best_hand") {
          const cmp = cmpHandRecord(b.bestHand, a.bestHand);
          if (cmp !== 0) return cmp;
          return b.points - a.points;
        }
        if (b.points !== a.points) return b.points - a.points;
        return b.wins - a.wins;
      });

      if (merged.length === 0) {
        listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
        return;
      }

      const isBestHandTab = hubState.rankSort === "best_hand";
      listEl.innerHTML = "";
      merged.forEach((p, idx) => {
        const isMe = !p.isBot && p.userId === hubState.currentUser?.id;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
        const parsedHand = parseHandRecord(p.bestHand);

        let mainText = formatSignedPt(p.points);
        let mainColor = p.points >= 0 ? "text-yellow-300" : "text-rose-400";
        if (hubState.rankSort === "wins") {
          mainText = `${p.wins}우승`;
          mainColor = p.wins > 0 ? "text-emerald-400" : "text-zinc-300";
        } else if (hubState.rankSort === "winrate") {
          mainText = `${p.winRate}%`;
          mainColor = "text-sky-400";
        }

        const leftSubHtml = isBestHandTab
          ? `<div class="text-[11px] font-bold text-amber-300">${parsedHand?.name || "-"}</div>`
          : `<div class="text-[11px] text-zinc-400">${p.played}전</div>`;

        const rightHtml = isBestHandTab
          ? (parsedHand?.cards?.length
              ? renderHandCardsRow(p.bestHand, true)
              : `<div class="font-black text-zinc-500 text-sm">${parsedHand?.name || "-"}</div>`)
          : `<div class="font-black ${mainColor} text-sm">${mainText}</div>`;

        const row = document.createElement("div");
        row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
          isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
        }`;
        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
            <div class="min-w-0">
              <div class="font-extrabold text-white truncate flex items-center gap-1.5">
                <span>${p.name}</span>
                ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
                ${p.isBot ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold">BOT</span>' : ""}
              </div>
              ${leftSubHtml}
            </div>
          </div>
          <div class="text-right shrink-0">${rightHtml}</div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    const map = new Map();
    for (const r of filtered) {
      const uid = r.user_id || "unknown";
      if (!map.has(uid)) {
        map.set(uid, {
          userId: uid,
          name: r.player_name || (uid === hubState.currentUser?.id ? getUserDisplayName(hubState.currentUser) : `플레이어 ${uid.slice(0, 5)}`),
          played: 0,
          wins: 0,
          nonPointPlayed: 0,
          nonPointWins: 0,
          points: 0,
          totalAttempts: 0,
          winAttempts: 0,
          winSecSum: 0,
          winSecCount: 0,
          bestSec: null
        });
      }
      const entry = map.get(uid);
      if (r.player_name) entry.name = r.player_name;
      const gTypeRow = r.game_type || "word";
      const isPointGame = POINT_GAME_TYPES.has(gTypeRow);
      const isLuckGame = LUCK_GAME_TYPES.has(gTypeRow) || gTypeRow === "reaction" || gTypeRow === "teemo";
      entry.played += 1;
      if (!isPointGame && !isLuckGame) entry.nonPointPlayed += 1;
      entry.points += getRecordPoints(r);
      const att = Number(r.attempts) || 6;
      entry.totalAttempts += att;
      if (r.is_win) {
        if (!isLuckGame) entry.wins += 1;
        if (!isPointGame && !isLuckGame) entry.nonPointWins += 1;
        entry.winAttempts += att;
        const sec = Number(r.clear_seconds);
        if (!Number.isNaN(sec) && sec >= 0) {
          entry.winSecSum += sec;
          entry.winSecCount += 1;
          if (entry.bestSec === null || sec < entry.bestSec) entry.bestSec = sec;
        }
      }
    }

    const items = Array.from(map.values()).map((it) => ({
      ...it,
      winRate: gType === "lobby"
        ? getWinRate(it.nonPointWins, it.nonPointPlayed)
        : getWinRate(it.wins, it.played),
      avgAttempts: (gType === "baseball" || gType === "word")
        ? (it.wins > 0 ? Number((it.winAttempts / it.wins).toFixed(1)) : 99.9)
        : (it.played > 0 ? Number((it.totalAttempts / it.played).toFixed(1)) : 99.9),
      avgSec: it.winSecCount > 0 ? Math.round(it.winSecSum / it.winSecCount) : null
    }));

    items.sort((a, b) => {
      if (gType === "lobby") {
        if (hubState.rankSort === "points") {
          if (b.points !== a.points) return b.points - a.points;
          return b.wins - a.wins;
        }
        if (hubState.rankSort === "winrate") {
          if (b.winRate !== a.winRate) return b.winRate - a.winRate;
          return b.wins - a.wins;
        }
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.points - a.points;
      }

      if (gType === "sudoku" || gType === "nonogram" || gType === "crowns" || gType === "numberlink") {
        if (hubState.rankSort === "fastest") return (a.bestSec ?? 999999) - (b.bestSec ?? 999999);
        if (hubState.rankSort === "avg_time") return (a.avgSec ?? 999999) - (b.avgSec ?? 999999);
        if (hubState.rankSort === "winrate") return b.winRate - a.winRate;
        return b.wins - a.wins;
      }

      if (hubState.rankSort === "winrate") return b.winRate - a.winRate;
      if (hubState.rankSort === "avg") return a.avgAttempts - b.avgAttempts;
      return b.wins - a.wins;
    });

    if (items.length === 0) {
      listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>';
      return;
    }

    listEl.innerHTML = "";
    items.forEach((p, idx) => {
      const isMe = p.userId === hubState.currentUser?.id;
      const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
      const ptStr = formatSignedPt(p.points);

      let subInfo = `${p.played}전`;
      let rightMain = `${p.wins}승`;
      let rightColor = "text-white";

      if (gType === "lobby") {
        subInfo = `승률 ${p.winRate}% · ${ptStr}`;
        if (hubState.rankSort === "points") {
          rightMain = ptStr;
          rightColor = p.points >= 0 ? "text-yellow-300" : "text-rose-400";
        } else if (hubState.rankSort === "winrate") {
          rightMain = `${p.winRate}%`;
          rightColor = "text-emerald-400";
        }
      } else if (gType === "sudoku" || gType === "nonogram" || gType === "crowns" || gType === "numberlink") {
        if (hubState.rankSort === "fastest") {
          rightMain = formatSec(p.bestSec);
          rightColor = "text-amber-400";
        } else if (hubState.rankSort === "avg_time") {
          rightMain = formatSec(p.avgSec);
          rightColor = "text-sky-400";
        } else if (hubState.rankSort === "winrate") {
          rightMain = `${p.winRate}%`;
          rightColor = "text-emerald-400";
        }
      } else {
        const avgLabel = p.avgAttempts < 90 ? `${p.avgAttempts.toFixed(1)}회` : "-";
        if (hubState.rankSort === "winrate") {
          rightMain = `${p.winRate}%`;
          rightColor = "text-emerald-400";
        } else if (hubState.rankSort === "avg") {
          rightMain = avgLabel;
          rightColor = "text-amber-400";
        }
      }

      const row = document.createElement("div");
      row.className = `flex items-center justify-between gap-2 rounded-xl p-3 border ${
        isMe ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"
      }`;
      row.innerHTML = `
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="font-black text-sm w-7 text-center shrink-0">${medal}</span>
          <div class="truncate">
            <div class="font-extrabold text-white truncate flex items-center gap-1.5">
              <span>${p.name}</span>
              ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold">나</span>' : ""}
            </div>
            <div class="text-[11px] text-zinc-400">${subInfo}</div>
          </div>
        </div>
        <div class="text-right shrink-0">
          <div class="font-black ${rightColor} text-sm">${rightMain}</div>
        </div>
      `;
      listEl.appendChild(row);
    });
  }

  async function fetchAndDrawRanking(force = true) {
    const gType = hubState.selectedStatsGame;
    const listEl = document.getElementById("ranking-list");
    if (!sb || !hubState.currentUser) {
      if (listEl) listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">로그인 후 랭킹을 볼 수 있습니다.</div>';
      return;
    }

    const seq = ++hubState.rankingFetchSeq;
    try {
      if (force || hubState.cachedAllRecords.length === 0) {
        if (listEl) listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">랭킹 불러오는 중...</div>';
        const recData = await fetchAllRecordsFromDb();
        if (seq !== hubState.rankingFetchSeq) return;
        if (recData) {
          hubState.cachedAllRecords = recData;
        } else {
          showToast("랭킹 조회에 실패했습니다. 잠시 후 다시 시도하세요.", 2500);
        }
      }
      if (gType === "holdem" || gType === "seotda") {
        const { data: botData, error: botError } = await sb
          .from("bot_stats")
          .select("game_type, bot_id, played, wins, rank_sum, points, best_hand, knockouts")
          .eq("game_type", gType);
        if (seq !== hubState.rankingFetchSeq) return;
        if (botError) {
          console.warn("bot_stats 조회 실패:", botError.message);
          showToast(`봇 랭킹 조회 실패: ${botError.message}`, 3500);
        } else {
          hubState.cachedBotStats[gType] = botData || [];
        }
      }
    } finally {
      if (seq === hubState.rankingFetchSeq) {
        drawRankingForType(gType);
      }
    }
  }

  function renderStatsGameTabs() {
    const wrap = document.getElementById("stats-game-tabs");
    if (!wrap) return;
    const items = [
      { id: "lobby", label: "전체 게임" },
      { id: "word", label: "단어추리" },
      { id: "sudoku", label: "스도쿠" },
      { id: "baseball", label: "숫자야구" },
      { id: "nonogram", label: "노노그램" },
      { id: "crowns", label: "크라운즈" },
      { id: "numberlink", label: "넘버링크" },
      { id: "holdem", label: "텍사스홀덤" },
      { id: "seotda", label: "섯다" },
      { id: "roulette", label: "룰렛" },
      { id: "lotto", label: "로또" },
      { id: "reaction", label: "반응속도" },
      { id: "simon", label: "사이먼" },
      { id: "yahtzee", label: "야찌" },
      { id: "teemo", label: "티모키우기" },
      { id: "survivor", label: "서바이버" }
    ];
    wrap.className = "grid grid-cols-3 sm:grid-cols-4 gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 mb-2.5 text-[10px] sm:text-xs font-extrabold";
    wrap.innerHTML = "";
    items.forEach((it) => {
      const isLobby = it.id === "lobby";
      const isActive = it.id === hubState.selectedStatsGame;
      const btn = document.createElement("button");
      btn.type = "button";
      if (isLobby) {
        btn.className = isActive
          ? "py-1.5 rounded-lg bg-zinc-700 text-white border border-transparent transition whitespace-nowrap"
          : "py-1.5 rounded-lg text-zinc-200 border border-zinc-700/70 hover:text-white hover:bg-zinc-900 transition whitespace-nowrap";
      } else {
        btn.className = isActive
          ? "py-1.5 rounded-lg bg-zinc-700 text-white border border-transparent transition whitespace-nowrap"
          : "py-1.5 rounded-lg text-zinc-400 hover:text-white border border-transparent transition whitespace-nowrap";
      }
      btn.textContent = it.label;
      btn.addEventListener("click", () => selectStatsGameTab(it.id));
      wrap.appendChild(btn);
    });
  }

  function syncStatsSubTabButtons() {
    const myBtn = document.getElementById("tab-my-stats");
    const rkBtn = document.getElementById("tab-ranking");
    if (!myBtn || !rkBtn) return;
    if (hubState.activeStatsSubTab === "ranking") {
      rkBtn.className = "py-2 rounded-lg bg-zinc-700 text-white transition";
      myBtn.className = "py-2 rounded-lg text-zinc-400 hover:text-white transition";
      document.getElementById("panel-my-stats")?.classList.add("hidden");
      document.getElementById("panel-ranking")?.classList.remove("hidden");
    } else {
      myBtn.className = "py-2 rounded-lg bg-zinc-700 text-white transition";
      rkBtn.className = "py-2 rounded-lg text-zinc-400 hover:text-white transition";
      document.getElementById("panel-my-stats")?.classList.remove("hidden");
      document.getElementById("panel-ranking")?.classList.add("hidden");
    }
  }

  async function selectStatsGameTab(gType, preferredFilter = null) {
    hubState.selectedStatsGame = gType;
    renderStatsGameTabs();
    const detected = preferredFilter || detectCurrentPlayingFilter(gType);
    hubState.rankFilter = detected;
    if (gType === "holdem" || gType === "seotda" || gType === "roulette" || gType === "lotto") {
      hubState.rankSort = "points";
    } else if (gType === "reaction") {
      hubState.rankSort = "best_single";
    } else if (gType === "simon" || gType === "yahtzee") {
      hubState.rankSort = "best_score";
    } else if (gType === "teemo") {
      hubState.rankSort = "best_wave";
    } else if (gType === "survivor") {
      hubState.rankSort = "max_time";
    } else {
      hubState.rankSort = "wins";
    }
    document.getElementById("stats-sub-tabs")?.classList.remove("hidden");
    renderMyStatsPanel(gType);
    syncStatsSubTabButtons();
    if (hubState.activeStatsSubTab === "ranking") {
      await fetchAndDrawRanking(false);
    }
  }

  async function openStatsModal() {
    closeAllModals();
    const initialGame = PAGE_TYPE === "lobby" ? "lobby" : PAGE_TYPE;
    hubState.activeStatsSubTab = "my";
    hubState.rankFilter = "all";
    await selectStatsGameTab(initialGame, "all");
    document.getElementById("modal-stats")?.classList.remove("hidden");
    if (hubState.cachedAllRecords.length === 0) {
      await fetchAndDrawRanking(true);
    }
  }

  async function startKakaoSignIn() {
    const st = document.getElementById("auth-gate-status");
    if (!sb) {
      if (st) st.textContent = "Supabase 초기화 실패";
      return;
    }
    if (st) st.textContent = "카카오 로그인으로 이동 중...";
    const { error } = await sb.auth.signInWithOAuth({
      provider: "kakao",
      options: { redirectTo: window.location.origin, scopes: "profile_nickname profile_image" }
    });
    if (error && st) st.textContent = "로그인 오류: " + error.message;
  }

  async function signOutKakao() {
    if (!sb) return;
    Object.values(gameModules).forEach((mod) => {
      if (typeof mod.onBeforeSignOut === "function") mod.onBeforeSignOut();
    });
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
    document.getElementById("card-select-word")?.addEventListener("click", () => { location.href = `${gamePrefix}/word.html`; });
    document.getElementById("card-select-sudoku")?.addEventListener("click", () => { location.href = `${gamePrefix}/sudoku.html`; });
    document.getElementById("card-select-baseball")?.addEventListener("click", () => { location.href = `${gamePrefix}/baseball.html`; });
    document.getElementById("card-select-nonogram")?.addEventListener("click", () => { location.href = `${gamePrefix}/nonogram.html`; });
    document.getElementById("card-select-crowns")?.addEventListener("click", () => { location.href = `${gamePrefix}/crowns.html`; });
    document.getElementById("card-select-numberlink")?.addEventListener("click", () => { location.href = `${gamePrefix}/numberlink.html`; });
    document.getElementById("card-select-holdem")?.addEventListener("click", () => { location.href = `${gamePrefix}/holdem.html`; });
    document.getElementById("card-select-seotda")?.addEventListener("click", () => { location.href = `${gamePrefix}/seotda.html`; });
    document.getElementById("card-select-roulette")?.addEventListener("click", () => { location.href = `${gamePrefix}/roulette.html`; });
    document.getElementById("card-select-lotto")?.addEventListener("click", () => { location.href = `${gamePrefix}/lotto.html`; });
    document.getElementById("card-select-reaction")?.addEventListener("click", () => { location.href = `${gamePrefix}/reaction.html`; });
    document.getElementById("card-select-simon")?.addEventListener("click", () => { location.href = `${gamePrefix}/simon.html`; });
    document.getElementById("card-select-yahtzee")?.addEventListener("click", () => { location.href = `${gamePrefix}/yahtzee.html`; });
    document.getElementById("card-select-teemo")?.addEventListener("click", () => { location.href = `${gamePrefix}/teemo.html`; });
    document.getElementById("card-select-survivor")?.addEventListener("click", () => { location.href = `${gamePrefix}/survivor.html`; });

    document.getElementById("btn-new-game")?.addEventListener("click", () => {
      const mod = gameModules[PAGE_TYPE];
      if (!mod?.startNewGame) return;
      const msg = typeof mod.getForfeitMessage === "function"
        ? mod.getForfeitMessage("새 게임")
        : "진행 중인 판이 있습니다. 새 게임을 시작하면 현재 판은 <strong>패배</strong>로 기록됩니다.";
      runWithForfeitGuard(async () => {
        await mod.startNewGame();
      }, msg);
    });

    document.getElementById("btn-cancel-forfeit")?.addEventListener("click", () => {
      hubState.pendingAction = null;
      document.getElementById("modal-forfeit")?.classList.add("hidden");
    });

    document.getElementById("btn-confirm-forfeit")?.addEventListener("click", async () => {
      const act = hubState.pendingAction;
      hubState.pendingAction = null;
      document.getElementById("modal-forfeit")?.classList.add("hidden");
      if (act) await act();
    });

    document.getElementById("btn-help")?.addEventListener("click", openHelpModal);
    document.getElementById("btn-close-help")?.addEventListener("click", closeAllModals);
    document.getElementById("btn-confirm-help")?.addEventListener("click", closeAllModals);

    document.getElementById("btn-stats")?.addEventListener("click", openStatsModal);
    document.getElementById("btn-close-stats")?.addEventListener("click", closeAllModals);
    document.getElementById("tab-my-stats")?.addEventListener("click", () => {
      hubState.activeStatsSubTab = "my";
      syncStatsSubTabButtons();
      renderMyStatsPanel(hubState.selectedStatsGame);
    });
    document.getElementById("tab-ranking")?.addEventListener("click", async () => {
      hubState.activeStatsSubTab = "ranking";
      syncStatsSubTabButtons();
      await fetchAndDrawRanking(true);
    });
    document.getElementById("btn-refresh-ranking")?.addEventListener("click", () => fetchAndDrawRanking(true));

    ["modal-forfeit", "modal-result", "modal-help", "modal-stats"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", (e) => {
        if (e.target.id === id) {
          if (id === "modal-forfeit") hubState.pendingAction = null;
          closeAllModals();
        }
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
      if (PAGE_TYPE !== "lobby" && typeof gameModules[PAGE_TYPE]?.renderAll === "function") {
        gameModules[PAGE_TYPE].renderAll();
      }
    };

    const { data: { session } } = await sb.auth.getSession();
    if (session?.user) {
      await handleAuthenticated(session.user);
    } else {
      const st = document.getElementById("auth-gate-status");
      if (st) st.textContent = "카카오 계정으로 로그인 후 게임을 시작할 수 있습니다.";
    }

    sb.auth.onAuthStateChange(async (_ev, sess) => {
      if (sess?.user && (!hubState.currentUser || hubState.currentUser.id !== sess.user.id)) {
        await handleAuthenticated(sess.user);
      } else if (!sess?.user) {
        hubState.currentUser = null;
        Object.values(gameModules).forEach((mod) => {
          if (typeof mod.onBeforeSignOut === "function") mod.onBeforeSignOut();
        });
        document.getElementById("auth-gate")?.classList.remove("hidden");
        document.getElementById("app-shell")?.classList.add("hidden");
      }
    });
  })();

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
    getBotStatsByGame: (gType) => hubState.cachedBotStats[gType] || []
  };
})();
