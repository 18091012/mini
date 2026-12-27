(function () {
  const internal = window.__HubInternal;
  if (!internal) return;

  const {
    sb, PAGE_TYPE, gameModules, POINT_GAME_TYPES, LUCK_GAME_TYPES,
    HOLDEM_POINTS_MAP, SEOTDA_POINTS_MAP, HOLDEM_HAND_FALLBACK_RANK,
    hubState, setText, getUserDisplayName, getWinRate, formatSec, parseTs,
    showToast, closeAllModals, fetchAllRecordsFromDb, getUserRecordsByType
  } = internal;

  const RANKING_DEFS = {
    word: { title: "단어추리", filters: [{ id: "all", label: "종합" }, { id: "5", label: "5칸" }, { id: "6", label: "6칸" }, { id: "7", label: "7칸" }], sorts: [{ id: "wins", label: "승수" }, { id: "winrate", label: "승률" }, { id: "avg", label: "평균시도" }], matchFilter: (r, fid) => String(r.mode) === fid },
    sudoku: { title: "스도쿠", filters: [{ id: "all", label: "종합" }, { id: "easy", label: "쉬움" }, { id: "medium", label: "보통" }, { id: "hard", label: "어려움" }], sorts: [{ id: "wins", label: "승수" }, { id: "winrate", label: "승률" }, { id: "fastest", label: "최단시간" }, { id: "avg_time", label: "평균시간" }], matchFilter: (r, fid) => String(r.mode) === fid },
    baseball: { title: "숫자야구", filters: [{ id: "all", label: "종합" }, { id: "3_nodup", label: "3자리" }, { id: "4_nodup", label: "4자리" }, { id: "dup_all", label: "중복전용" }], sorts: [{ id: "wins", label: "승수 순" }, { id: "winrate", label: "승률 순" }, { id: "avg", label: "평균시도 순" }], matchFilter: (r, fid) => fid === "dup_all" ? String(r.mode).endsWith("_dup") : String(r.mode) === fid },
    nonogram: { title: "노노그램", filters: [{ id: "all", label: "종합" }, { id: "easy", label: "5×5" }, { id: "medium", label: "10×10" }, { id: "hard", label: "15×15" }], sorts: [{ id: "wins", label: "승수" }, { id: "winrate", label: "승률" }, { id: "fastest", label: "최단시간" }, { id: "avg_time", label: "평균시간" }], matchFilter: (r, fid) => String(r.mode) === fid },
    crowns: { title: "크라운즈", filters: [{ id: "all", label: "종합" }, { id: "easy", label: "5×5" }, { id: "medium", label: "7×7" }, { id: "hard", label: "9×9" }], sorts: [{ id: "wins", label: "승수" }, { id: "winrate", label: "승률" }, { id: "fastest", label: "최단시간" }, { id: "avg_time", label: "평균시간" }], matchFilter: (r, fid) => String(r.mode) === fid },
    numberlink: { title: "넘버링크", filters: [{ id: "all", label: "종합" }, { id: "easy", label: "6×6" }, { id: "medium", label: "8×8" }, { id: "hard", label: "10×10" }], sorts: [{ id: "wins", label: "승수" }, { id: "winrate", label: "승률" }, { id: "fastest", label: "최단시간" }, { id: "avg_time", label: "평균시간" }], matchFilter: (r, fid) => String(r.mode) === fid },
    holdem: { title: "텍사스홀덤", filters: [{ id: "all", label: "9인" }], sorts: [{ id: "points", label: "포인트" }, { id: "wins", label: "우승" }, { id: "winrate", label: "우승률" }, { id: "best_hand", label: "최고족보" }], matchFilter: () => true },
    seotda: { title: "섯다", filters: [{ id: "all", label: "4인" }], sorts: [{ id: "points", label: "포인트" }, { id: "wins", label: "우승" }, { id: "winrate", label: "우승률" }], matchFilter: () => true },
    roulette: { title: "룰렛", filters: [{ id: "all", label: "유러피언" }], sorts: [{ id: "points", label: "포인트" }, { id: "max_gain", label: "최대획득" }, { id: "avg_gain", label: "평균획득" }], matchFilter: () => true },
    lotto: { title: "로또", filters: [{ id: "all", label: "6/45" }], sorts: [{ id: "points", label: "포인트" }, { id: "best_rank", label: "최고등수" }, { id: "wins", label: "당첨횟수" }], matchFilter: () => true },
    reaction: { title: "반응속도", filters: [{ id: "all", label: "5회 1판" }], sorts: [{ id: "best_single", label: "1회최고" }, { id: "best_game", label: "1판최고" }, { id: "avg_time", label: "평균속도" }], matchFilter: () => true },
    simon: { title: "사이먼", filters: [{ id: "all", label: "패턴" }], sorts: [{ id: "best_score", label: "최고기록" }, { id: "avg_score", label: "평균기록" }], matchFilter: () => true },
    yahtzee: { title: "야찌", filters: [{ id: "all", label: "12족보" }], sorts: [{ id: "best_score", label: "최고점수" }, { id: "avg_score", label: "평균점수" }, { id: "yahtzee_count", label: "야찌횟수" }], matchFilter: () => true },
    teemo: { title: "티모키우기", filters: [{ id: "all", label: "방치형" }], sorts: [{ id: "best_wave", label: "웨이브" }, { id: "total_cs", label: "처치" }], matchFilter: () => true }
  };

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
    if (!out.ratio && out.bets > 0) out.ratio = Number((Math.max(0, out.delta + out.bets) / out.bets).toFixed(1));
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
    let bestMs = null, avgMs = null;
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
      for (const part of raw.split("|")) { const [k, v] = part.split(":"); if (k === "cleared") cleared = Number(v); }
    }
    if (cleared === null || Number.isNaN(cleared)) cleared = Number(attempts) > 0 ? Number(attempts) : null;
    return { cleared };
  }

  function parseYahtzeeMeta(raw, attempts = 0) {
    let score = null, yahtzee = 0;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "score") score = Number(v);
        else if (k === "yahtzee") yahtzee = Number(v) || 0;
      }
    }
    if (score === null || Number.isNaN(score)) score = Number(attempts) > 0 ? Number(attempts) : null;
    return { score, yahtzee };
  }

  function parseTeemoMeta(raw, attempts = 0, clearSeconds = 0) {
    let waveSet = null, cs = null;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "wave") waveSet = Number(v);
        else if (k === "cs") cs = Number(v);
      }
    }
    if (waveSet === null || Number.isNaN(waveSet)) waveSet = Number(clearSeconds) > 0 ? Number(clearSeconds) : 1;
    if (cs === null || Number.isNaN(cs)) cs = Number(attempts) || 0;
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
    const ballsHtml = meta.win.map((n) => `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-black shrink-0 ${getLottoBallColorClass(n)}${mySet.has(n) ? " ring-1 ring-white" : " opacity-75"}">${n}</span>`).join("");
    const bonusHtml = meta.bn !== null ? `<span class="text-zinc-500 font-black text-[10px]">+</span><span class="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-black shrink-0 ${getLottoBallColorClass(meta.bn)}${mySet.has(meta.bn) ? " ring-1 ring-white" : " opacity-75"}">${meta.bn}</span>` : "";
    return `<div class="flex flex-col gap-1.5"><div class="text-[10px] font-bold text-indigo-300">최고 ${meta.rank}등 당첨번호 (${meta.match}개 일치${meta.bonus ? " + 보너스" : ""})</div><div class="flex items-center gap-1 flex-wrap">${ballsHtml}${bonusHtml}</div></div>`;
  }

  function renderLottoRankBallsCompact(meta) {
    if (!meta || !meta.win.length) return "";
    const mySet = new Set(meta.nums);
    const ballsHtml = meta.win.map((n) => `<span class="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full text-[7px] font-black leading-none shrink-0 ${getLottoBallColorClass(n)}${mySet.has(n) ? " ring-1 ring-white" : " opacity-75"}">${n}</span>`).join("");
    const bonusHtml = meta.bn !== null ? `<span class="text-zinc-500 font-black text-[7px] px-[1px] shrink-0">+</span><span class="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full text-[7px] font-black leading-none shrink-0 ${getLottoBallColorClass(meta.bn)}${mySet.has(meta.bn) ? " ring-1 ring-white" : " opacity-75"}">${meta.bn}</span>` : "";
    return `<div class="inline-flex items-center gap-[1.5px] flex-nowrap shrink-0">${ballsHtml}${bonusHtml}</div>`;
  }

  function getRecordPoints(r) {
    const t = r.game_type || "word";
    if (t === "holdem") return HOLDEM_POINTS_MAP[Number(r.placement)] ?? 0;
    if (t === "seotda") return SEOTDA_POINTS_MAP[Number(r.placement)] ?? -1;
    if (t === "roulette") return parseRouletteMeta(r.target_word, r.attempts, r.is_win).delta;
    if (t === "lotto") return parseLottoMeta(r.target_word, r.is_win).delta;
    return 0;
  }

  const formatSignedPt = (v) => `${(Number(v) || 0) >= 0 ? "+" : ""}${(Number(v) || 0).toLocaleString()}pt`;
  const formatSignedFixed1 = (v) => `${(Number(v) || 0) >= 0 ? "+" : ""}${(Number(v) || 0).toFixed(1)}pt`;

  function parseHandRecord(raw) {
    if (!raw || typeof raw !== "string") return null;
    const p = raw.split("|");
    if (p.length >= 4) return { key: [Number.isNaN(Number(p[0])) ? -1 : Number(p[0]), ...(p[1] ? p[1].split(",").map(Number).filter((n) => !Number.isNaN(n)) : [])], name: p[2] || "", cards: p[3] ? p[3].split(",").filter(Boolean) : [] };
    return { key: [HOLDEM_HAND_FALLBACK_RANK[raw] ?? -1], name: raw, cards: [] };
  }

  function cmpHandRecord(aRaw, bRaw) {
    const a = parseHandRecord(aRaw), b = parseHandRecord(bRaw);
    if (!a && !b) return 0; if (!a) return -1; if (!b) return 1;
    const len = Math.max(a.key.length, b.key.length);
    for (let i = 0; i < len; i++) { const av = a.key[i] ?? -1, bv = b.key[i] ?? -1; if (av !== bv) return av - bv; }
    return 0;
  }

  function renderHandCardsRow(raw, compact = false) {
    const parsed = parseHandRecord(raw);
    if (!parsed || !parsed.cards.length) return "";
    const rankOrder = { "2": 0, "3": 1, "4": 2, "5": 3, "6": 4, "7": 5, "8": 6, "9": 7, "10": 8, "J": 9, "Q": 10, "K": 11, "A": 12 };
    const rk = (c) => rankOrder[c.replace(/[♠♥♦♣]/g, "")] ?? -1;
    const cnt = new Map();
    for (const c of parsed.cards) cnt.set(rk(c), (cnt.get(rk(c)) || 0) + 1);
    const sorted = [...parsed.cards].sort((a, b) => (cnt.get(rk(b)) || 0) - (cnt.get(rk(a)) || 0) || rk(b) - rk(a));
    const cls = compact ? "w-[26px] h-[22px] text-[9px]" : "w-[28px] h-[24px] text-[10px]";
    return `<div class="inline-flex items-center gap-1 flex-nowrap">${sorted.map((c) => `<span class="inline-flex items-center justify-center ${cls} rounded bg-white font-black leading-none tracking-tighter shrink-0 ${c.includes("♥") || c.includes("♦") ? "text-red-600" : "text-zinc-900"}">${c}</span>`).join("")}</div>`;
  }

  const renderHandCardsBadge = (raw) => {
    const parsed = parseHandRecord(raw);
    return (!parsed || !parsed.name) ? "" : `<div class="flex items-center gap-1.5 flex-wrap"><span class="text-[10px] font-bold text-amber-300">최고 ${parsed.name}</span>${renderHandCardsRow(raw, false)}</div>`;
  };

  function renderHelpModalContent(gameKey) {
    const tabsWrap = document.getElementById("help-game-tabs");
    const title = document.getElementById("help-title");
    const body = document.getElementById("help-body");
    if (!tabsWrap || !title || !body) return;
    const tabItems = [
      { id: "lobby", label: "전체 안내" }, { id: "word", label: "단어추리" }, { id: "sudoku", label: "스도쿠" },
      { id: "baseball", label: "숫자야구" }, { id: "nonogram", label: "노노그램" }, { id: "crowns", label: "크라운즈" },
      { id: "numberlink", label: "넘버링크" }, { id: "holdem", label: "텍사스홀덤" }, { id: "seotda", label: "섯다" },
      { id: "roulette", label: "룰렛" }, { id: "lotto", label: "로또" }, { id: "reaction", label: "반응속도" },
      { id: "simon", label: "사이먼" }, { id: "yahtzee", label: "야찌" }, { id: "teemo", label: "티모키우기" }
    ];
    tabsWrap.className = "grid grid-cols-3 sm:grid-cols-4 gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 mb-3 text-[10px] sm:text-xs font-extrabold";
    tabsWrap.innerHTML = "";
    tabItems.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = t.id === gameKey ? "py-1.5 rounded-lg bg-zinc-700 text-white transition whitespace-nowrap" : "py-1.5 rounded-lg text-zinc-400 hover:text-white transition whitespace-nowrap";
      btn.textContent = t.label;
      btn.addEventListener("click", () => renderHelpModalContent(t.id));
      tabsWrap.appendChild(btn);
    });
    if (gameKey === "lobby") {
      title.textContent = "미니게임 허브 안내";
      body.innerHTML = `<p><strong>14개 미니게임</strong>의 규칙과 전적·랭킹을 탭별로 확인할 수 있습니다.</p>`;
    } else if (typeof gameModules[gameKey]?.getHelpContent === "function") {
      const h = gameModules[gameKey].getHelpContent();
      title.textContent = h.title; body.innerHTML = h.html;
    }
  }

  function openHelpModal() {
    closeAllModals();
    renderHelpModalContent(PAGE_TYPE === "lobby" ? "lobby" : PAGE_TYPE);
    document.getElementById("modal-help")?.classList.remove("hidden");
  }

  function summarizeRecords(recs) {
    const list = recs || [], played = list.length, wins = list.filter((r) => Boolean(r.is_win)).length;
    let totalAttempts = 0, winAttempts = 0, winSecSum = 0, winSecCount = 0, bestSec = null, bestTries = null, streak = 0, maxStreak = 0;
    for (const r of [...list].sort((a, b) => parseTs(a.created_at) - parseTs(b.created_at))) {
      const att = Number(r.attempts) || 0; totalAttempts += att;
      if (Boolean(r.is_win)) {
        streak += 1; maxStreak = Math.max(maxStreak, streak);
        if (att > 0) { winAttempts += att; bestTries = bestTries === null ? att : Math.min(bestTries, att); }
        const sec = Number(r.clear_seconds);
        if (!Number.isNaN(sec) && sec >= 0) { winSecSum += sec; winSecCount += 1; bestSec = bestSec === null ? sec : Math.min(bestSec, sec); }
      } else streak = 0;
    }
    return { played, wins, winRate: getWinRate(wins, played), avgAttempts: played > 0 ? (totalAttempts / played).toFixed(1) : "0.0", avgWinAttempts: wins > 0 ? (winAttempts / wins).toFixed(1) : "-", bestTries, bestSec, avgSec: winSecCount > 0 ? Math.round(winSecSum / winSecCount) : null, maxStreak };
  }

  function renderMyStatsPanel(gType) {
    const nickname = getUserDisplayName(hubState.currentUser);
    const subCards = document.getElementById("stats-sub-cards");
    const distWrap = document.getElementById("word-dist-wrap");
    if (!subCards || !distWrap) return;
    distWrap.classList.add("hidden");
    const records = getUserRecordsByType(gType);

    if (gType === "teemo") {
      const snap = (PAGE_TYPE === "teemo" && gameModules.teemo?.getSnapshot) ? gameModules.teemo.getSnapshot() : hubState.activeBundle.teemo;
      let bestWave = Math.max(1, Number(snap?.waveSet) || 1), totalCs = Math.max(0, Number(snap?.cs) || 0);
      for (const r of records) { const m = parseTeemoMeta(r.target_word, r.attempts, r.clear_seconds); bestWave = Math.max(bestWave, m.waveSet); totalCs = Math.max(totalCs, m.cs); }
      setText("stats-modal-title", "티모키우기 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 방치형 이어하기`);
      setText("st-wins", `${bestWave}`); setText("st-winrate", totalCs.toLocaleString()); setText("st-metric3-lbl", "웨이브"); setText("st-metric3", `${bestWave}`); setText("st-metric4-lbl", "처치"); setText("st-metric4", totalCs.toLocaleString());
      subCards.className = "grid grid-cols-2 gap-2 mb-3 text-xs";
      subCards.innerHTML = `<div class="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center"><div class="font-black text-sky-400 mb-1">웨이브</div><div class="text-white text-base font-black">${bestWave}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center"><div class="font-black text-lime-400 mb-1">처치</div><div class="text-white text-base font-black">${totalCs.toLocaleString()}</div></div>`;
      return;
    }

    if (gType === "yahtzee") {
      const parsed = records.map((r) => parseYahtzeeMeta(r.target_word, r.attempts));
      const scores = parsed.map((x) => x.score).filter((v) => v !== null && !Number.isNaN(v));
      const yt = parsed.reduce((a, x) => a + (x.yahtzee || 0), 0), played = scores.length;
      const best = played ? Math.max(...scores) : null, avg = played ? Math.round(scores.reduce((a, b) => a + b, 0) / played) : null;
      setText("stats-modal-title", "야찌 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 총 ${played}판`);
      setText("st-wins", best !== null ? `${best}점` : "-"); setText("st-winrate", avg !== null ? `${avg}점` : "-"); setText("st-metric3-lbl", "야찌횟수"); setText("st-metric3", `${yt}회`); setText("st-metric4-lbl", "총 판수"); setText("st-metric4", `${played}판`);
      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = `<div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-emerald-400 mb-0.5">최고점수</div><div class="text-white font-bold">${best !== null ? `${best}점` : "-"}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-sky-400 mb-0.5">평균점수</div><div class="text-white font-bold">${avg !== null ? `${avg}점` : "-"}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-amber-300 mb-0.5">야찌횟수</div><div class="text-white font-bold">${yt}회</div></div>`;
      return;
    }

    if (gType === "simon") {
      const scores = records.map((r) => parseSimonMeta(r.target_word, r.attempts).cleared).filter((v) => v !== null && !Number.isNaN(v));
      const played = scores.length, best = played ? Math.max(...scores) : null, avg = played ? Math.round((scores.reduce((a, b) => a + b, 0) / played) * 10) / 10 : null, last = played ? scores[played - 1] : null;
      setText("stats-modal-title", "사이먼 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 총 ${played}판`);
      setText("st-wins", best !== null ? `${best}R` : "-"); setText("st-winrate", avg !== null ? `${avg}R` : "-"); setText("st-metric3-lbl", "총 판수"); setText("st-metric3", `${played}판`); setText("st-metric4-lbl", "최근 통과"); setText("st-metric4", last !== null ? `${last}R` : "-");
      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = `<div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-emerald-400 mb-0.5">최고기록</div><div class="text-white font-bold">${best !== null ? `${best}R` : "-"}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-sky-400 mb-0.5">평균기록</div><div class="text-white font-bold">${avg !== null ? `${avg}R` : "-"}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-amber-300 mb-0.5">총 판수</div><div class="text-white font-bold">${played}판</div></div>`;
      return;
    }

    if (gType === "reaction") {
      const played = records.length; let bestSingle = null, bestGame = null, avgSum = 0, avgCnt = 0;
      for (const r of records) { const { bestMs, avgMs } = parseReactionMeta(r.target_word, r.clear_seconds); if (bestMs !== null) bestSingle = bestSingle === null ? bestMs : Math.min(bestSingle, bestMs); if (avgMs !== null) { bestGame = bestGame === null ? avgMs : Math.min(bestGame, avgMs); avgSum += avgMs; avgCnt += 1; } }
      const overallAvg = avgCnt ? Math.round(avgSum / avgCnt) : null;
      setText("stats-modal-title", "반응속도 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 총 ${played}판`);
      setText("st-wins", bestSingle !== null ? `${bestSingle}ms` : "-"); setText("st-winrate", bestGame !== null ? `${bestGame}ms` : "-"); setText("st-metric3-lbl", "평균속도"); setText("st-metric3", overallAvg !== null ? `${overallAvg}ms` : "-"); setText("st-metric4-lbl", "총 판수"); setText("st-metric4", `${played}판`);
      subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = `<div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-emerald-400 mb-0.5">1회 최고</div><div class="text-white font-bold">${bestSingle !== null ? `${bestSingle}ms` : "-"}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-sky-400 mb-0.5">1판 최고</div><div class="text-white font-bold">${bestGame !== null ? `${bestGame}ms` : "-"}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-amber-300 mb-0.5">평균속도</div><div class="text-white font-bold">${overallAvg !== null ? `${overallAvg}ms` : "-"}</div></div>`;
      return;
    }

    if (gType === "lotto") {
      const played = records.length, wins = records.filter((r) => Boolean(r.is_win)).length;
      let points = 0, bestRank = 0, bestMeta = null; const rankCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const r of records) { const m = parseLottoMeta(r.target_word, r.is_win); points += m.delta; if (m.rank >= 1 && m.rank <= 5) { rankCounts[m.rank] += 1; if (!bestRank || m.rank < bestRank) bestRank = m.rank; if (m.win.length && (!bestMeta || m.rank < bestMeta.rank || (m.rank === bestMeta.rank && m.delta >= bestMeta.delta))) bestMeta = m; } }
      setText("stats-modal-title", "로또 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 총 ${played}회 ${wins}당첨`);
      setText("st-wins", `${wins}회`); setText("st-winrate", formatSignedPt(points)); setText("st-metric3-lbl", "최고등수"); setText("st-metric3", bestRank ? `${bestRank}등` : "-"); setText("st-metric4-lbl", "총 추첨"); setText("st-metric4", `${played}회`);
      subCards.className = "space-y-2 mb-3 text-xs";
      subCards.innerHTML = `<div class="grid grid-cols-5 gap-1.5">${[1,2,3,4,5].map((rk)=>`<div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-indigo-300 mb-0.5">${rk}등</div><div class="text-white font-bold">${rankCounts[rk]}</div></div>`).join("")}</div><div class="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 min-h-[46px] flex items-center">${renderLottoBestBadge(bestMeta) || '<span class="text-[11px] text-zinc-500">저장된 최고 당첨번호 기록 없음</span>'}</div>`;
      return;
    }

    if (gType === "roulette") {
      const played = records.length, hits = records.filter((r) => Boolean(r.is_win)).length;
      let points = 0, maxGain = played ? -Infinity : 0, totalBets = 0, totalHits = 0;
      for (const r of records) { const m = parseRouletteMeta(r.target_word, r.attempts, r.is_win); points += m.delta; maxGain = Math.max(maxGain, m.delta); totalBets += m.bets; totalHits += m.hits; }
      setText("stats-modal-title", "룰렛 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 총 ${played}스핀 ${hits}판 적중`);
      setText("st-wins", `${hits}판`); setText("st-winrate", formatSignedPt(points)); setText("st-metric3-lbl", "최대획득"); setText("st-metric3", played ? formatSignedPt(maxGain) : "0pt"); setText("st-metric4-lbl", "평균획득"); setText("st-metric4", played ? formatSignedFixed1(points / played) : "0.0pt");
      subCards.className = "grid grid-cols-2 gap-2 mb-3 text-xs";
      subCards.innerHTML = `<div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-emerald-400 mb-1">구역 적중</div><div class="text-white font-bold">${totalHits} / ${totalBets || "-"} (${totalBets ? getWinRate(totalHits, totalBets) : 0}%)</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-amber-300 mb-1">총 스핀</div><div class="text-white font-bold">${played}회</div></div>`;
      return;
    }

    if (gType === "seotda") {
      const played = records.length, wins = records.filter((r) => Boolean(r.is_win)).length;
      const points = records.reduce((acc, r) => acc + (SEOTDA_POINTS_MAP[Number(r.placement)] ?? -1), 0);
      const knockouts = records.reduce((acc, r) => acc + (Number(r.knockouts) || 0), 0);
      const counts = { 1: 0, 2: 0, 3: 0, 4: 0 }; for (const r of records) { const pl = Number(r.placement); if (counts[pl] !== undefined) counts[pl] += 1; }
      setText("stats-modal-title", "섯다 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 총 ${played}전 ${wins}우승`);
      setText("st-wins", `${wins}회`); setText("st-winrate", formatSignedPt(points)); setText("st-metric3-lbl", "우승률"); setText("st-metric3", `${getWinRate(wins, played)}%`); setText("st-metric4-lbl", "총 판수"); setText("st-metric4", `${played}전`);
      subCards.className = "space-y-2 mb-3 text-xs";
      subCards.innerHTML = `<div class="grid grid-cols-2 gap-2"><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-yellow-300 mb-1">1위 / 2위</div><div class="text-white font-bold">${counts[1]} / ${counts[2]}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-rose-400 mb-1">3위 / 4위</div><div class="text-white font-bold">${counts[3]} / ${counts[4]}</div></div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 flex items-center justify-between"><span class="text-[11px] font-black text-emerald-400">KO(처치)</span><span class="text-sm font-black text-white">${knockouts}회</span></div>`;
      return;
    }

    if (gType === "holdem") {
      const played = records.length, wins = records.filter((r) => Boolean(r.is_win)).length;
      const points = records.reduce((acc, r) => acc + (HOLDEM_POINTS_MAP[Number(r.placement)] ?? 0), 0);
      const knockouts = records.reduce((acc, r) => acc + (Number(r.knockouts) || 0), 0);
      const counts = { 1:0,2:0,3:0,4:0,5:0,6:0,7:0,8:0,9:0 }; let bestHandRaw = "";
      for (const r of records) { const pl = Number(r.placement); if (counts[pl] !== undefined) counts[pl] += 1; if (r.target_word && cmpHandRecord(r.target_word, bestHandRaw) > 0) bestHandRaw = r.target_word; }
      setText("stats-modal-title", "텍사스홀덤 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 총 ${played}전 ${wins}우승`);
      setText("st-wins", `${wins}회`); setText("st-winrate", formatSignedPt(points)); setText("st-metric3-lbl", "우승률"); setText("st-metric3", `${getWinRate(wins, played)}%`); setText("st-metric4-lbl", "총 판수"); setText("st-metric4", `${played}전`);
      subCards.className = "space-y-2 mb-3 text-xs";
      subCards.innerHTML = `<div class="grid grid-cols-3 gap-2"><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-yellow-300 mb-1">1·2·3위</div><div class="text-white font-bold">${counts[1]} / ${counts[2]} / ${counts[3]}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-zinc-300 mb-1">4·5·6위</div><div class="text-white font-bold">${counts[4]} / ${counts[5]} / ${counts[6]}</div></div><div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-rose-400 mb-1">7·8·9위</div><div class="text-white font-bold">${counts[7]} / ${counts[8]} / ${counts[9]}</div></div></div><div class="grid grid-cols-1 sm:grid-cols-3 gap-2"><div class="sm:col-span-2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 flex items-center min-h-[42px]">${renderHandCardsBadge(bestHandRaw) || '<span class="text-[11px] text-zinc-500">최고 족보 기록 없음</span>'}</div><div class="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 flex flex-col items-center justify-center text-center"><div class="text-[10px] font-black text-emerald-400">KO(처치)</div><div class="text-sm font-black text-white mt-0.5">${knockouts}회</div></div></div>`;
      return;
    }

    if (["word", "sudoku", "baseball", "nonogram", "crowns", "numberlink"].includes(gType)) {
      const s = summarizeRecords(records);
      const titles = { word: "단어추리", sudoku: "스도쿠", baseball: "숫자야구", nonogram: "노노그램", crowns: "크라운즈", numberlink: "넘버링크" };
      setText("stats-modal-title", `${titles[gType]} 전적 및 랭킹`); setText("stats-user-label", `${nickname} · 총 ${s.played}전 ${s.wins}승`);
      setText("st-wins", `${s.wins}승`); setText("st-winrate", `${s.winRate}%`);
      setText("st-metric3-lbl", gType === "word" ? "평균 시도" : (gType === "baseball" ? "승리 평균" : "최단 시간"));
      setText("st-metric3", gType === "word" ? `${s.avgAttempts}회` : (gType === "baseball" ? (s.wins > 0 ? `${s.avgWinAttempts}회` : "-회") : formatSec(s.bestSec)));
      setText("st-metric4-lbl", gType === "word" ? "최대 연승" : (gType === "baseball" ? "총 판수" : "평균 시간"));
      setText("st-metric4", gType === "word" ? `${s.maxStreak}연승` : (gType === "baseball" ? `${s.played}전` : formatSec(s.avgSec)));
      const modeMap = { word:[["5","5칸"],["6","6칸"],["7","7칸"]], sudoku:[["easy","쉬움"],["medium","보통"],["hard","어려움"]], baseball:[["3_nodup","3자리"],["3_dup","3자리(중복)"],["4_nodup","4자리"],["4_dup","4자리(중복)"]], nonogram:[["easy","5×5"],["medium","10×10"],["hard","15×15"]], crowns:[["easy","5×5"],["medium","7×7"],["hard","9×9"]], numberlink:[["easy","6×6"],["medium","8×8"],["hard","10×10"]] };
      subCards.className = gType === "baseball" ? "grid grid-cols-2 gap-2 mb-3 text-xs" : "grid grid-cols-3 gap-2 mb-3 text-xs";
      subCards.innerHTML = modeMap[gType].map(([id, lbl]) => { const sub = summarizeRecords(records.filter((r) => String(r.mode) === id)); return `<div class="bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-emerald-400 mb-1">${lbl}</div><div class="text-white font-bold">${sub.wins}승 / ${sub.played}전 (${sub.winRate}%)</div></div>`; }).join("");
      return;
    }

    // lobby
    const totalPlayed = records.length;
    const winCountGames = records.filter((r) => !LUCK_GAME_TYPES.has(r.game_type || "word") && r.game_type !== "reaction" && r.game_type !== "teemo");
    const totalWins = winCountGames.filter((r) => Boolean(r.is_win)).length;
    const nonPointGames = records.filter((r) => !POINT_GAME_TYPES.has(r.game_type || "word") && !LUCK_GAME_TYPES.has(r.game_type || "word") && r.game_type !== "reaction" && r.game_type !== "teemo");
    const npWins = nonPointGames.filter((r) => Boolean(r.is_win)).length;
    const byType = (t) => records.filter((r) => (r.game_type || "word") === t);
    const cntWins = (arr) => arr.filter((r) => Boolean(r.is_win)).length;
    const cards = [
      ["word","단어추리","emerald",true],["sudoku","스도쿠","sky",true],["baseball","숫자야구","amber",true],
      ["nonogram","노노그램","purple",true],["crowns","크라운즈","amber",true],["numberlink","넘버링크","cyan",true],
      ["holdem","텍사스홀덤","yellow",false],["seotda","섯다","lime",false],["roulette","룰렛","orange",false],["lotto","로또","indigo",false]
    ];
    setText("stats-modal-title", "전체 게임 전적 및 랭킹"); setText("stats-user-label", `${nickname} · 전체 ${totalPlayed}전 ${totalWins}승`);
    setText("st-wins", `${totalWins}승`); setText("st-winrate", `${getWinRate(npWins, nonPointGames.length)}%`); setText("st-metric3-lbl", "총 판수"); setText("st-metric3", `${totalPlayed}전`); setText("st-metric4-lbl", "승률대상"); setText("st-metric4", `${nonPointGames.length}전`);
    subCards.className = "grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3 text-xs";
    subCards.innerHTML = cards.map(([id, lbl, col, isWinRate]) => {
      const arr = byType(id), w = cntWins(arr);
      const pts = arr.reduce((a, r) => a + getRecordPoints(r), 0);
      return `<button type="button" data-jump-game="${id}" class="jump-stat-card bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 rounded-xl p-2 text-center"><div class="font-black text-${col}-400 mb-1">${lbl}</div><div class="text-white font-bold">${w}${isWinRate?"승":"우승"} / ${arr.length}전</div><div class="text-[11px] text-zinc-400 mt-0.5">${isWinRate?`승률 ${getWinRate(w,arr.length)}%`:formatSignedPt(pts)}</div></button>`;
    }).join("");
    subCards.querySelectorAll(".jump-stat-card").forEach((btn) => btn.addEventListener("click", () => selectStatsGameTab(btn.dataset.jumpGame)));
  }

  function renderRankingControls(gType) {
    const filterBar = document.getElementById("rank-filter-bar"), sortBar = document.getElementById("rank-sort-bar");
    if (!filterBar || !sortBar) return;
    const filters = RANKING_DEFS[gType]?.filters || [];
    if (gType === "lobby" || filters.length <= 1) { filterBar.className = "hidden"; filterBar.innerHTML = ""; }
    else {
      if (!filters.some((f) => f.id === hubState.rankFilter)) hubState.rankFilter = filters[0].id;
      filterBar.className = "flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 mb-2 text-[10px] sm:text-xs font-extrabold overflow-x-auto";
      filterBar.innerHTML = filters.map((f) => `<button type="button" data-rf="${f.id}" class="flex-1 py-1.5 px-1.5 rounded-lg whitespace-nowrap text-center ${f.id === hubState.rankFilter ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-white"}">${f.label}</button>`).join("");
      filterBar.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { hubState.rankFilter = b.dataset.rf; drawRankingForType(gType); }));
    }
    const sorts = gType === "lobby" ? [{ id: "wins", label: "승수 순" }, { id: "winrate", label: "승률 순" }, { id: "points", label: "포인트 순" }] : (RANKING_DEFS[gType]?.sorts || [{ id: "wins", label: "승수 순" }]);
    if (!sorts.some((s) => s.id === hubState.rankSort)) hubState.rankSort = sorts[0].id;
    sortBar.className = "flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 font-extrabold overflow-x-auto";
    sortBar.innerHTML = sorts.map((s) => `<button type="button" data-rs="${s.id}" class="flex-1 py-1 px-2 rounded-lg whitespace-nowrap text-[10px] text-center ${s.id === hubState.rankSort ? "bg-emerald-600/25 text-emerald-300 border border-emerald-500/40" : "text-zinc-400 hover:text-white border border-transparent"}">${s.label}</button>`).join("");
    sortBar.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { hubState.rankSort = b.dataset.rs; drawRankingForType(gType); }));
  }

  function drawRankingForType(gType) {
    renderRankingControls(gType);
    const listEl = document.getElementById("ranking-list");
    if (!listEl) return;
    const fn = RANKING_DEFS[gType]?.matchFilter;
    const filtered = hubState.cachedAllRecords.filter((r) => (gType === "lobby" || (r.game_type || "word") === gType) && (hubState.rankFilter === "all" || typeof fn !== "function" || fn(r, hubState.rankFilter)));
    const map = new Map();
    for (const r of filtered) {
      const uid = r.user_id || "unknown";
      if (!map.has(uid)) map.set(uid, { userId: uid, name: r.player_name || `플레이어 ${uid.slice(0, 5)}`, played: 0, wins: 0, nonPointPlayed: 0, nonPointWins: 0, points: 0 });
      const e = map.get(uid); if (r.player_name) e.name = r.player_name;
      const t = r.game_type || "word", isPt = POINT_GAME_TYPES.has(t), isLk = LUCK_GAME_TYPES.has(t) || t === "reaction" || t === "teemo";
      e.played += 1; if (!isPt && !isLk) e.nonPointPlayed += 1; e.points += getRecordPoints(r);
      if (r.is_win) { if (!isLk) e.wins += 1; if (!isPt && !isLk) e.nonPointWins += 1; }
    }
    const items = Array.from(map.values()).map((it) => ({ ...it, winRate: gType === "lobby" ? getWinRate(it.nonPointWins, it.nonPointPlayed) : getWinRate(it.wins, it.played) }))
      .sort((a, b) => hubState.rankSort === "points" ? (b.points - a.points || b.wins - a.wins) : (hubState.rankSort === "winrate" ? (b.winRate - a.winRate || b.wins - a.wins) : (b.wins - a.wins || b.points - a.points)));
    if (!items.length) { listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">기록된 랭킹 데이터가 없습니다.</div>'; return; }
    listEl.innerHTML = items.map((p, i) => `<div class="flex items-center justify-between gap-2 rounded-xl p-3 border ${p.userId === hubState.currentUser?.id ? "bg-emerald-950/35 border-emerald-600/50" : "bg-zinc-950 border-zinc-800"}"><div class="flex items-center gap-2.5 min-w-0"><span class="font-black text-sm w-7 text-center shrink-0">${i<3?["🥇","🥈","🥉"][i]:`${i+1}위`}</span><div class="truncate"><div class="font-extrabold text-white truncate">${p.name}</div><div class="text-[11px] text-zinc-400">${p.played}전</div></div></div><div class="font-black text-emerald-400 text-sm shrink-0">${hubState.rankSort==="points"?formatSignedPt(p.points):(hubState.rankSort==="winrate"?`${p.winRate}%`:`${p.wins}승`)}</div></div>`).join("");
  }

  async function fetchAndDrawRanking(force = true) {
    const gType = hubState.selectedStatsGame, listEl = document.getElementById("ranking-list");
    if (!sb || !hubState.currentUser) { if (listEl) listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">로그인 후 랭킹을 볼 수 있습니다.</div>'; return; }
    const seq = ++hubState.rankingFetchSeq;
    try {
      if (force || hubState.cachedAllRecords.length === 0) {
        if (listEl) listEl.innerHTML = '<div class="text-center text-zinc-500 py-6">랭킹 불러오는 중...</div>';
        const recData = await fetchAllRecordsFromDb();
        if (seq !== hubState.rankingFetchSeq) return;
        if (recData) hubState.cachedAllRecords = recData; else showToast("랭킹 조회에 실패했습니다.", 2500);
      }
      if (gType === "holdem" || gType === "seotda") {
        const { data: botData } = await sb.from("bot_stats").select("game_type, bot_id, played, wins, rank_sum, points, best_hand, knockouts").eq("game_type", gType);
        if (seq !== hubState.rankingFetchSeq) return;
        if (Array.isArray(botData)) hubState.cachedBotStats[gType] = botData;
      }
    } finally { if (seq === hubState.rankingFetchSeq) drawRankingForType(gType); }
  }

  function renderStatsGameTabs() {
    const wrap = document.getElementById("stats-game-tabs");
    if (!wrap) return;
    const items = [["lobby","전체 게임"],["word","단어추리"],["sudoku","스도쿠"],["baseball","숫자야구"],["nonogram","노노그램"],["crowns","크라운즈"],["numberlink","넘버링크"],["holdem","텍사스홀덤"],["seotda","섯다"],["roulette","룰렛"],["lotto","로또"],["reaction","반응속도"],["simon","사이먼"],["yahtzee","야찌"],["teemo","티모키우기"]];
    wrap.className = "grid grid-cols-3 sm:grid-cols-4 gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 mb-2.5 text-[10px] sm:text-xs font-extrabold";
    wrap.innerHTML = items.map(([id, lbl]) => `<button type="button" data-gt="${id}" class="py-1.5 rounded-lg transition whitespace-nowrap ${id===hubState.selectedStatsGame?"bg-zinc-700 text-white":"text-zinc-400 hover:text-white"}">${lbl}</button>`).join("");
    wrap.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => selectStatsGameTab(b.dataset.gt)));
  }

  function syncStatsSubTabButtons() {
    const isRk = hubState.activeStatsSubTab === "ranking";
    const myBtn = document.getElementById("tab-my-stats"), rkBtn = document.getElementById("tab-ranking");
    if (myBtn && rkBtn) {
      myBtn.className = isRk ? "py-2 rounded-lg text-zinc-400 hover:text-white transition" : "py-2 rounded-lg bg-zinc-700 text-white transition";
      rkBtn.className = isRk ? "py-2 rounded-lg bg-zinc-700 text-white transition" : "py-2 rounded-lg text-zinc-400 hover:text-white transition";
    }
    document.getElementById("panel-my-stats")?.classList.toggle("hidden", isRk);
    document.getElementById("panel-ranking")?.classList.toggle("hidden", !isRk);
  }

  async function selectStatsGameTab(gType) {
    hubState.selectedStatsGame = gType;
    renderStatsGameTabs();
    hubState.rankFilter = "all";
    hubState.rankSort = (gType === "holdem" || gType === "seotda" || gType === "roulette" || gType === "lotto") ? "points" : "wins";
    document.getElementById("stats-sub-tabs")?.classList.remove("hidden");
    renderMyStatsPanel(gType);
    syncStatsSubTabButtons();
    if (hubState.activeStatsSubTab === "ranking") await fetchAndDrawRanking(false);
  }

  async function openStatsModal() {
    closeAllModals();
    const initialGame = PAGE_TYPE === "lobby" ? "lobby" : PAGE_TYPE;
    hubState.activeStatsSubTab = "ranking";
    await selectStatsGameTab(initialGame);
    document.getElementById("modal-stats")?.classList.remove("hidden");
    await fetchAndDrawRanking(true);
  }

  window.__HubStats = { openHelpModal, openStatsModal, renderMyStatsPanel, drawRankingForType, fetchAndDrawRanking, syncStatsSubTabButtons };
})();
