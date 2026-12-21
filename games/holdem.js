(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const POINTS_MAP = hub.HOLDEM_POINTS_MAP || { 1: 11, 2: 5, 3: 2, 4: -3, 5: -3, 6: -3, 7: -3, 8: -3, 9: -3 };

  const SEAT_COUNT = 9;
  const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const SUITS = ["♠", "♥", "♦", "♣"];
  const POS_TABLES = {
    9: ["BTN", "SB", "BB", "UTG", "UTG+1", "LJ", "HJ", "CO", "MP"],
    8: ["BTN", "SB", "BB", "UTG", "LJ", "HJ", "CO", "MP"],
    7: ["BTN", "SB", "BB", "UTG", "HJ", "CO", "MP"],
    6: ["BTN", "SB", "BB", "UTG", "HJ", "CO"],
    5: ["BTN", "SB", "BB", "UTG", "CO"],
    4: ["BTN", "SB", "BB", "CO"],
    3: ["BTN", "SB", "BB"],
    2: ["BTN/SB", "BB"]
  };
  const AI_PROFILES = [
    { name: "YOU", style: "human" },
    { name: "BOT-1", style: "GTO" },
    { name: "BOT-2", style: "LAG" },
    { name: "BOT-3", style: "TAG" },
    { name: "BOT-4", style: "GTO" },
    { name: "BOT-5", style: "BLUFF" },
    { name: "BOT-6", style: "LAG" },
    { name: "BOT-7", style: "CALL" },
    { name: "BOT-8", style: "GTO" }
  ];

  const HANDS_PER_LEVEL = 10;
  const BLIND_LEVELS = [
    { sb: 10, bb: 20 }, { sb: 15, bb: 30 }, { sb: 25, bb: 50 }, { sb: 40, bb: 80 },
    { sb: 60, bb: 120 }, { sb: 100, bb: 200 }, { sb: 150, bb: 300 }, { sb: 200, bb: 400 }
  ];
  const START_STACK = 1500;
  const AI_STEP_DELAY_MS = 380;

  const seatCssClass = ["seat-0", "seat-1", "seat-2", "seat-3", "seat-4", "seat-5", "seat-6", "seat-7", "seat-8"];
  const BOT_STATS_CACHE = new Map();
  let aiTimerId = null;

  function clearAiTimer() {
    if (aiTimerId !== null) {
      clearTimeout(aiTimerId);
      aiTimerId = null;
    }
  }

  const G = {
    matchId: "",
    matchSettled: false,
    matchStartedAt: 0,
    hasActed: false,
    handNum: 0,
    blindLevel: 0,
    sb: BLIND_LEVELS[0].sb,
    bb: BLIND_LEVELS[0].bb,
    levelUpFlash: false,
    dealerIdx: 0,
    street: "PREFLOP",
    transitioning: false,
    openingAnimating: false,
    openingToken: 0,
    deck: [],
    board: [],
    pot: 0,
    sidePots: [],
    currentBet: 0,
    minRaise: BLIND_LEVELS[0].bb,
    streetRaiseCount: 0,
    lastRaiserId: -1,
    toAct: -1,
    sliderResetPending: true,
    handOver: false,
    matchOver: false,
    winnerIds: [],
    mainWinnerIds: [],
    sideWinnerIds: [],
    winnerHandText: "",
    bestHeroHandName: "",
    bestHeroHandRecord: "",
    highlightKeys: new Set(),
    status: "",
    heroAllInThisHand: false,
    heroAllInStreak: 0,
    heroAllInCount: 0,
    bustOrder: [],
    updatedAt: 0,
    players: AI_PROFILES.map((p, i) => ({
      id: i, name: p.name, style: p.style, stack: START_STACK,
      hole: [], streetBet: 0, handBet: 0, folded: false, allIn: false, acted: false,
      actionType: "", lastAction: "", wonAmount: 0, bestHandRecord: "", knockouts: 0
    }))
  };

  function refreshBotStatsCache() {
    if (typeof hub.getBotStatsByGame === "function") {
      const rows = hub.getBotStatsByGame("holdem");
      if (Array.isArray(rows)) {
        BOT_STATS_CACHE.clear();
        for (const row of rows) {
          if (row?.bot_id) BOT_STATS_CACHE.set(row.bot_id, row);
        }
      }
    }
  }

  function serializeHandEval(ev) {
    if (!ev) return "";
    const tieStr = Array.isArray(ev.tie) ? ev.tie.join(",") : "";
    const rawCards = Array.isArray(ev.cards) ? [...ev.cards] : [];
    const cntMap = new Map();
    for (const c of rawCards) cntMap.set(c.r, (cntMap.get(c.r) || 0) + 1);
    const sortedCards = rawCards.sort((a, b) => {
      const ca = cntMap.get(a.r) || 0;
      const cb = cntMap.get(b.r) || 0;
      if (cb !== ca) return cb - ca;
      if (b.r !== a.r) return b.r - a.r;
      return b.s - a.s;
    });
    const cardsStr = sortedCards.map((c) => `${c.rank}${c.suit}`).join(",");
    return `${ev.rank}|${tieStr}|${ev.name}|${cardsStr}`;
  }

  function parseHandEvalKey(raw) {
    if (!raw || typeof raw !== "string") return [-1];
    const [rankStr, tieStr] = raw.split("|");
    const rank = Number(rankStr);
    if (Number.isNaN(rank)) return [-1];
    const tie = tieStr ? tieStr.split(",").map(Number).filter((n) => !Number.isNaN(n)) : [];
    return [rank, ...tie];
  }

  function cmpHandKey(aRaw, bRaw) {
    const a = parseHandEvalKey(aRaw);
    const b = parseHandEvalKey(bRaw);
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const av = a[i] ?? -1;
      const bv = b[i] ?? -1;
      if (av !== bv) return av - bv;
    }
    return 0;
  }

  function recordBestHandForPlayer(p, ev) {
    if (!p || !ev) return;
    const serialized = serializeHandEval(ev);
    if (cmpHandKey(serialized, p.bestHandRecord) > 0) {
      p.bestHandRecord = serialized;
    }
    if (p.id === 0 && cmpHandKey(serialized, G.bestHeroHandRecord) > 0) {
      G.bestHeroHandRecord = serialized;
      G.bestHeroHandName = ev.name;
    }
  }

  function createDeck() {
    const d = [];
    for (let r = 0; r < 13; r++) for (let s = 0; s < 4; s++) d.push({ r, s, rank: RANKS[r], suit: SUITS[s], key: `${r}-${s}` });
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  function shuffleBotsForNewMatch() {
    const bots = AI_PROFILES.slice(1).map((p) => ({ ...p }));
    for (let i = bots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bots[i], bots[j]] = [bots[j], bots[i]];
    }
    G.players[0].name = AI_PROFILES[0].name;
    G.players[0].style = AI_PROFILES[0].style;
    for (let i = 1; i < SEAT_COUNT; i++) {
      G.players[i].name = bots[i - 1].name;
      G.players[i].style = bots[i - 1].style;
    }
  }

  function eval5(cards) {
    const rs = cards.map((c) => c.r).sort((a, b) => b - a);
    const ss = cards.map((c) => c.s);
    const flush = ss.every((s) => s === ss[0]);
    const uniq = [...new Set(rs)];
    let straightHigh = -1;
    if (uniq.length === 5) {
      if (uniq[0] - uniq[4] === 4) straightHigh = uniq[0];
      else if (uniq[0] === 12 && uniq[1] === 3 && uniq[4] === 0) straightHigh = 3;
    }
    const map = new Map();
    for (const r of rs) map.set(r, (map.get(r) || 0) + 1);
    const groups = [...map.entries()].sort((a, b) => (b[1] - a[1]) || (b[0] - a[0]));
    const cnts = groups.map((g) => g[1]);
    const gr = groups.map((g) => g[0]);
    if (flush && straightHigh !== -1) {
      if (straightHigh === 12) return { rank: 9, name: "로티플", tie: [straightHigh], cards };
      return { rank: 8, name: "스티플", tie: [straightHigh], cards };
    }
    if (cnts[0] === 4) return { rank: 7, name: "포카드", tie: gr, cards };
    if (cnts[0] === 3 && cnts[1] === 2) return { rank: 6, name: "풀하우스", tie: gr, cards };
    if (flush) return { rank: 5, name: "플러시", tie: rs, cards };
    if (straightHigh !== -1) return { rank: 4, name: "스트레이트", tie: [straightHigh], cards };
    if (cnts[0] === 3) return { rank: 3, name: "트리플", tie: gr, cards };
    if (cnts[0] === 2 && cnts[1] === 2) return { rank: 2, name: "투페어", tie: gr, cards };
    if (cnts[0] === 2) return { rank: 1, name: "원페어", tie: gr, cards };
    return { rank: 0, name: "하이카드", tie: rs, cards };
  }

  function cmpHand(a, b) {
    if (a.rank !== b.rank) return a.rank - b.rank;
    const len = Math.min(a.tie.length, b.tie.length);
    for (let i = 0; i < len; i++) if (a.tie[i] !== b.tie[i]) return a.tie[i] - b.tie[i];
    return 0;
  }

  function evalBest(cards) {
    if (!cards || cards.length < 5) return null;
    let best = null;
    const n = cards.length;
    for (let a = 0; a < n - 4; a++)
      for (let b = a + 1; b < n - 3; b++)
        for (let c = b + 1; c < n - 2; c++)
          for (let d = c + 1; d < n - 1; d++)
            for (let e = d + 1; e < n; e++) {
              const ev = eval5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
              if (!best || cmpHand(ev, best) > 0) best = ev;
            }
    return best;
  }

  function getDisplayHandText(hole, board) {
    if (!hole || hole.length < 2) return "";
    if (board.length >= 3) {
      const ev = evalBest([...hole, ...board]);
      if (ev) return ev.rank === 0 ? `${RANKS[ev.tie[0]]}하이` : ev.name;
    }
    if (hole[0].r === hole[1].r) return `원페어(${hole[0].rank})`;
    return `${hole[0].r > hole[1].r ? hole[0].rank : hole[1].rank}하이`;
  }

  function nextSeat(from, pred) {
    const n = G.players.length;
    for (let step = 1; step <= n; step++) {
      const idx = (from + step) % n;
      if (pred(G.players[idx])) return idx;
    }
    return -1;
  }

  function getActivePositionMap() {
    const aliveIds = [];
    for (let step = 0; step < SEAT_COUNT; step++) {
      const idx = (G.dealerIdx + step) % SEAT_COUNT;
      if (G.players[idx].stack > 0) aliveIds.push(idx);
    }

    const posMap = new Map();
    const count = aliveIds.length;
    if (count === 0) return posMap;

    const table = POS_TABLES[count] || POS_TABLES[9];
    aliveIds.forEach((seatIdx, order) => {
      posMap.set(seatIdx, table[order] || "");
    });
    return posMap;
  }

  function activeContenders() { return G.players.filter((p) => !p.folded); }
  function canActPlayers() { return G.players.filter((p) => !p.folded && !p.allIn); }

  function recordBustedPlayers(killerIds = []) {
    const newlyBusted = [];
    for (const p of G.players) {
      if (p.stack <= 0 && !G.bustOrder.includes(p.id)) {
        G.bustOrder.push(p.id);
        newlyBusted.push(p);
      }
    }
    if (newlyBusted.length > 0 && Array.isArray(killerIds) && killerIds.length > 0) {
      const uniqueKillers = [...new Set(killerIds)];
      for (const kid of uniqueKillers) {
        const killer = G.players[kid];
        if (!killer) continue;
        for (const busted of newlyBusted) {
          if (busted.id !== killer.id) {
            killer.knockouts = (killer.knockouts || 0) + 1;
          }
        }
      }
    }
  }

  function getCurrentRankMap() {
    const alive = G.players
      .filter((p) => p.stack > 0)
      .sort((a, b) => (b.stack - a.stack) || (a.id - b.id));
    const rankMap = new Map();
    alive.forEach((p, idx) => rankMap.set(p.id, idx + 1));

    const busted = [...G.bustOrder].reverse();
    busted.forEach((id, idx) => {
      if (!rankMap.has(id)) rankMap.set(id, alive.length + idx + 1);
    });
    return rankMap;
  }

  function computeFinalPlacements(forfeitHero = false) {
    const alive = G.players.filter((p) => p.stack > 0);
    if (forfeitHero) {
      const others = G.players.filter((p) => p.id !== 0).sort((a, b) => b.stack - a.stack);
      const out = [{ id: 0, name: "YOU", placement: 9 }];
      others.forEach((p, idx) => out.push({ id: p.id, name: p.name, placement: idx + 1 }));
      return out;
    }
    const ranked = [
      ...alive.sort((a, b) => b.stack - a.stack).map((p) => p.id),
      ...[...G.bustOrder].reverse()
    ];
    const uniq = [...new Set([...ranked, ...G.players.map((p) => p.id)])];
    return uniq.map((id, idx) => ({ id, name: G.players[id].name, placement: idx + 1 }));
  }

  function openResultModal(heroPlacement) {
    const pt = POINTS_MAP[heroPlacement] ?? 0;
    const records = typeof hub.getUserRecordsByType === "function"
      ? hub.getUserRecordsByType("holdem")
      : [];
    const totalPts = records.reduce((acc, r) => acc + (POINTS_MAP[Number(r.placement)] ?? 0), 0);

    const emojiEl = document.getElementById("result-emoji");
    const titleEl = document.getElementById("result-title");
    const subEl = document.getElementById("result-subtitle");
    const col1El = document.getElementById("res-col1");
    const col2El = document.getElementById("res-col2");
    const col3El = document.getElementById("res-col3");
    if (!emojiEl || !titleEl || !subEl || !col1El || !col2El || !col3El) return;

    emojiEl.textContent = heroPlacement === 1 ? "🏆" : heroPlacement <= 3 ? "🥈" : "♠";
    titleEl.textContent = heroPlacement === 1 ? "텍사스홀덤 우승!" : `매치 종료 (${heroPlacement}위)`;
    subEl.textContent = `총 ${G.handNum}핸드 진행 · ${heroPlacement === 1 ? "최후의 1인이 되었습니다." : "다음 판에서 다시 도전해보세요."}`;
    col1El.textContent = `${heroPlacement}위`;
    col2El.textContent = `${pt >= 0 ? "+" : ""}${pt}pt`;
    col3El.textContent = `${totalPts >= 0 ? "+" : ""}${totalPts}pt`;
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function settleMatch(forfeitHero = false) {
    if (G.matchSettled) return;
    clearAiTimer();
    G.matchSettled = true;
    G.matchOver = true;
    G.handOver = true;
    G.openingAnimating = false;
    G.openingToken += 1;
    G.hasActed = false;
    G.updatedAt = Date.now();

    const placements = computeFinalPlacements(forfeitHero);
    const heroEntry = placements.find((x) => x.id === 0);
    const heroPlacement = heroEntry ? heroEntry.placement : 9;
    const elapsedSec = G.matchStartedAt > 0 ? Math.max(1, Math.round((Date.now() - G.matchStartedAt) / 1000)) : 0;

    const hero = G.players[0];
    const heroBestRecord = hero?.bestHandRecord || G.bestHeroHandRecord || "";

    await hub.insertRecordToSupabase({
      game_type: "holdem",
      mode: "9max",
      target_word: heroBestRecord,
      attempts: G.handNum,
      placement: heroPlacement,
      is_win: heroPlacement === 1,
      clear_seconds: elapsedSec,
      knockouts: Number(hero?.knockouts) || 0
    });

    const botResults = placements
      .filter((x) => x.id !== 0)
      .map((x) => ({
        bot_id: x.name,
        placement: x.placement,
        is_win: x.placement === 1,
        points: POINTS_MAP[x.placement] ?? 0,
        best_hand: G.players[x.id]?.bestHandRecord || "",
        knockouts: Number(G.players[x.id]?.knockouts) || 0
      }));

    if (typeof hub.recordBotResults === "function") {
      await hub.recordBotResults("holdem", botResults);
    }
    refreshBotStatsCache();

    const pt = POINTS_MAP[heroPlacement] ?? 0;
    hub.showToast(`매치 종료! ${heroPlacement}위 (${pt >= 0 ? "+" : ""}${pt}pt)`, 3000);
    await hub.persistActiveBundle();
    render();
    if (!forfeitHero) {
      setTimeout(() => openResultModal(heroPlacement), 250);
    }
  }

  function updateBlindsForHand(nextHandNum) {
    const newLevel = Math.min(BLIND_LEVELS.length - 1, Math.floor((nextHandNum - 1) / HANDS_PER_LEVEL));
    const leveledUp = nextHandNum > 1 && newLevel > G.blindLevel;
    G.blindLevel = newLevel;
    G.sb = BLIND_LEVELS[newLevel].sb;
    G.bb = BLIND_LEVELS[newLevel].bb;
    G.levelUpFlash = leveledUp;
    if (leveledUp) {
      setTimeout(() => {
        G.levelUpFlash = false;
        const el = document.getElementById("table-blinds");
        if (el) el.classList.remove("level-up");
      }, 1800);
    }
  }

  function postBlind(idx, amt) {
    const p = G.players[idx];
    const pay = Math.min(p.stack, amt);
    p.stack -= pay; p.streetBet += pay; p.handBet += pay; G.pot += pay;
    if (p.stack === 0) p.allIn = true;
    p.actionType = "call";
    p.lastAction = amt === G.sb ? `SB ${pay}` : `BB ${pay}`;
    return pay;
  }

  function resetMatch(shouldPersist = true) {
    clearAiTimer();
    G.openingToken += 1;
    G.openingAnimating = false;
    G.matchId = `hm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    G.matchSettled = false;
    G.matchStartedAt = Date.now();
    G.hasActed = false;
    G.handNum = 0; G.blindLevel = 0; G.sb = BLIND_LEVELS[0].sb; G.bb = BLIND_LEVELS[0].bb;
    G.levelUpFlash = false; G.dealerIdx = 0; G.transitioning = false; G.matchOver = false;
    G.streetRaiseCount = 0; G.lastRaiserId = -1;
    G.sliderResetPending = true;
    G.heroAllInThisHand = false; G.heroAllInStreak = 0; G.heroAllInCount = 0;
    G.bustOrder = []; G.bestHeroHandName = ""; G.bestHeroHandRecord = "";
    G.players.forEach((p) => { p.stack = START_STACK; p.bestHandRecord = ""; p.knockouts = 0; });
    shuffleBotsForNewMatch();
    startHand(shouldPersist);
  }

  function runOpeningBlindsSequence(sbIdx, bbIdx, token, shouldPersist) {
    clearAiTimer();
    G.openingAnimating = true;
    G.toAct = -1;
    const handsLeft = HANDS_PER_LEVEL - ((G.handNum - 1) % HANDS_PER_LEVEL);
    G.status = G.levelUpFlash
      ? `블라인드 업! ${G.sb}/${G.bb} · SB 포스팅 중`
      : `핸드#${G.handNum} · SB 포스팅 중`;
    render();

    setTimeout(() => {
      if (token !== G.openingToken || G.handOver) return;
      const sbPaid = postBlind(sbIdx, G.sb);
      G.currentBet = Math.max(G.currentBet, sbPaid);
      G.status = `${G.players[sbIdx].name} SB ${sbPaid} · BB 포스팅 중`;
      render();

      setTimeout(() => {
        if (token !== G.openingToken || G.handOver) return;
        const bbPaid = postBlind(bbIdx, G.bb);
        G.currentBet = Math.max(G.currentBet, bbPaid);
        G.openingAnimating = false;
        G.toAct = nextSeat(bbIdx, (p) => !p.folded && !p.allIn);
        if (G.toAct === 0) G.sliderResetPending = true;
        if (G.toAct === -1) {
          queueNextStreetWithGrace(true);
          return;
        }
        G.status = G.levelUpFlash
          ? `블라인드 업! ${G.sb}/${G.bb} · ${G.players[G.toAct].name} 차례`
          : `핸드#${G.handNum} · 다음 업 ${handsLeft}핸드 · ${G.players[G.toAct].name} 차례`;
        render();
        if (shouldPersist) hub.persistActiveBundle();
        scheduleAiIfNeeded();
      }, AI_STEP_DELAY_MS);
    }, AI_STEP_DELAY_MS);
  }

  function startHand(shouldPersist = true) {
    recordBustedPlayers();
    const alive = G.players.filter((p) => p.stack > 0);
    if (alive.length <= 1) {
      const champ = alive[0] || G.players[0];
      G.handOver = true; G.matchOver = true;
      G.status = `매치 종료 — ${champ.name} 우승`;
      render();
      settleMatch(false);
      return;
    }
    if (G.handNum > 0) G.heroAllInStreak = G.heroAllInThisHand ? G.heroAllInStreak + 1 : Math.max(0, G.heroAllInStreak - 1);
    G.heroAllInThisHand = false;
    G.handNum += 1;
    updateBlindsForHand(G.handNum);
    if (G.handNum > 1) G.dealerIdx = nextSeat(G.dealerIdx, (p) => p.stack > 0);

    G.deck = createDeck(); G.board = []; G.pot = 0; G.sidePots = [];
    G.currentBet = 0; G.minRaise = G.bb; G.street = "PREFLOP"; G.handOver = false; G.transitioning = false;
    G.streetRaiseCount = 0; G.lastRaiserId = -1;
    G.sliderResetPending = true;
    G.winnerIds = []; G.mainWinnerIds = []; G.sideWinnerIds = [];
    G.winnerHandText = ""; G.highlightKeys.clear(); G.updatedAt = Date.now();

    G.players.forEach((p) => {
      p.hole = p.stack > 0 ? [G.deck.pop(), G.deck.pop()] : [];
      p.streetBet = 0; p.handBet = 0; p.folded = p.stack <= 0; p.allIn = false; p.acted = false;
      p.actionType = p.folded ? "fold" : ""; p.lastAction = p.folded ? "OUT" : ""; p.wonAmount = 0;
    });

    const sbIdx = nextSeat(G.dealerIdx, (p) => !p.folded);
    const bbIdx = nextSeat(sbIdx, (p) => !p.folded);
    const token = ++G.openingToken;
    runOpeningBlindsSequence(sbIdx, bbIdx, token, shouldPersist);
  }

  function computeSidePots() {
    const contribs = G.players.filter((p) => p.handBet > 0).map((p) => ({ id: p.id, amt: p.handBet, folded: p.folded }));
    const levels = [...new Set(contribs.map((c) => c.amt))].sort((a, b) => a - b);
    const pots = [];
    let prev = 0;
    for (const lvl of levels) {
      if (lvl - prev <= 0) continue;
      let potAmt = 0; const eligible = [];
      for (const c of contribs) {
        potAmt += Math.max(0, Math.min(c.amt, lvl) - prev);
        if (!c.folded && c.amt >= lvl) eligible.push(c.id);
      }
      if (potAmt > 0) pots.push({ amount: potAmt, eligible: eligible.length ? eligible : contribs.filter((x) => !x.folded).map((x) => x.id) });
      prev = lvl;
    }
    return pots;
  }

  function getRaiseActionLabel(raiseCount, finalBet) {
    if (G.street === "PREFLOP") {
      if (raiseCount === 1) return `레이즈 ${finalBet}`;
      if (raiseCount === 2) return `3-BET ${finalBet}`;
      if (raiseCount === 3) return `4-BET ${finalBet}`;
      return `${raiseCount + 1}-BET ${finalBet}`;
    }
    if (raiseCount === 1) return `베팅 ${finalBet}`;
    return `레이즈 ${finalBet}`;
  }

  function applyAction(idx, type, targetTotal = null) {
    if (G.handOver || G.transitioning || G.openingAnimating || idx !== G.toAct) return;
    if (idx === 0) G.hasActed = true;
    const p = G.players[idx];
    const toCall = Math.max(0, G.currentBet - p.streetBet);
    if (type === "fold" && toCall === 0) type = "call";

    if (type === "fold") {
      p.folded = true; p.acted = true; p.actionType = "fold"; p.lastAction = "폴드";
      const rem = activeContenders();
      if (rem.length === 1) { finishByFold(rem[0].id); return; }
    } else if (type === "call") {
      const pay = Math.min(p.stack, toCall);
      p.stack -= pay; p.streetBet += pay; p.handBet += pay; G.pot += pay;
      if (p.stack === 0) p.allIn = true;
      p.acted = true;
      if (toCall === 0) { p.actionType = "check"; p.lastAction = "체크"; }
      else if (p.allIn) { p.actionType = "allin"; p.lastAction = `올인 ${p.streetBet}`; }
      else { p.actionType = "call"; p.lastAction = `콜 ${pay}`; }
    } else if (type === "raise") {
      const minTarget = G.currentBet + G.minRaise;
      const maxTarget = p.streetBet + p.stack;
      const finalBet = Math.min(maxTarget, Math.max(G.currentBet + 1, targetTotal || minTarget));
      const diff = Math.max(0, finalBet - p.streetBet);
      const delta = finalBet - G.currentBet;
      p.stack -= diff; p.streetBet = finalBet; p.handBet += diff; G.pot += diff;
      if (p.stack === 0) p.allIn = true;
      if (idx === 0 && p.allIn && !G.heroAllInThisHand) { G.heroAllInThisHand = true; G.heroAllInCount += 1; }
      if (delta > 0) {
        if (delta >= G.minRaise) G.minRaise = delta;
        G.currentBet = finalBet;
        G.streetRaiseCount += 1;
        G.lastRaiserId = idx;
        G.players.forEach((other) => { if (other.id !== idx && !other.folded && !other.allIn) other.acted = false; });
        p.acted = true;
        if (p.allIn) { p.actionType = "allin"; p.lastAction = `올인 ${finalBet}`; }
        else { p.actionType = "raise"; p.lastAction = getRaiseActionLabel(G.streetRaiseCount, finalBet); }
      } else {
        p.acted = true; p.actionType = "allin"; p.lastAction = `올인 ${finalBet}`;
      }
    }
    stepTurnOrStreet(idx);
  }

  function queueNextStreetWithGrace(isAllInRunout) {
    clearAiTimer();
    G.transitioning = true; G.toAct = -1;
    G.status = `${G.street} 종료 · 다음 단계 이동 중`;
    render();
    setTimeout(() => {
      G.transitioning = false;
      if (G.handOver) return;
      if (isAllInRunout) runOutShowdown();
      else nextStreet();
    }, 650);
  }

  function stepTurnOrStreet(lastIdx) {
    G.updatedAt = Date.now();
    const canAct = canActPlayers();
    if (canAct.every((p) => p.acted && p.streetBet === G.currentBet)) {
      queueNextStreetWithGrace(canAct.length <= 1);
      hub.persistActiveBundle();
      return;
    }
    const nextIdx = nextSeat(lastIdx, (p) => !p.folded && !p.allIn && (!p.acted || p.streetBet < G.currentBet));
    G.toAct = nextIdx;
    if (G.toAct === 0) G.sliderResetPending = true;
    if (nextIdx === -1) {
      queueNextStreetWithGrace(true);
      hub.persistActiveBundle();
      return;
    }
    G.status = `${G.players[nextIdx].name} 차례`;
    render();
    hub.persistActiveBundle();
    scheduleAiIfNeeded();
  }

  function nextStreet() {
    G.updatedAt = Date.now();
    G.players.forEach((p) => { p.streetBet = 0; p.acted = false; if (!p.folded && !p.allIn) { p.actionType = ""; p.lastAction = ""; } });
    G.currentBet = 0; G.minRaise = G.bb;
    G.streetRaiseCount = 0; G.lastRaiserId = -1;
    if (G.street === "PREFLOP") { G.street = "FLOP"; G.board.push(G.deck.pop(), G.deck.pop(), G.deck.pop()); }
    else if (G.street === "FLOP") { G.street = "TURN"; G.board.push(G.deck.pop()); }
    else if (G.street === "TURN") { G.street = "RIVER"; G.board.push(G.deck.pop()); }
    else { doShowdown(); return; }
    G.toAct = nextSeat(G.dealerIdx, (p) => !p.folded && !p.allIn);
    if (G.toAct === 0) G.sliderResetPending = true;
    if (G.toAct === -1) { runOutShowdown(); return; }
    G.status = `${G.street} · ${G.players[G.toAct].name} 차례`;
    render();
    hub.persistActiveBundle();
    scheduleAiIfNeeded();
  }

  function runOutShowdown() {
    while (G.board.length < 5) G.board.push(G.deck.pop());
    G.street = "SHOWDOWN"; doShowdown();
  }

  function finishByFold(winnerId) {
    clearAiTimer();
    G.handOver = true; G.street = "SHOWDOWN"; G.updatedAt = Date.now();
    const w = G.players[winnerId];
    w.stack += G.pot; w.wonAmount = G.pot;
    G.winnerIds = [winnerId]; G.mainWinnerIds = [winnerId]; G.sideWinnerIds = [];
    G.winnerHandText = `폴드 승리 (+${G.pot})`;
    G.pot = 0; G.status = `${w.name} 폴드 승리`;
    recordBustedPlayers([winnerId]);
    render();
    hub.persistActiveBundle();
  }

  function doShowdown() {
    clearAiTimer();
    G.handOver = true; G.street = "SHOWDOWN"; G.updatedAt = Date.now();
    const pots = computeSidePots();
    G.sidePots = pots;
    const evalMap = new Map();
    for (const p of G.players) {
      if (!p.folded && p.hole.length === 2) {
        const ev = evalBest([...p.hole, ...G.board]);
        evalMap.set(p.id, ev);
        recordBestHandForPlayer(p, ev);
      }
    }

    const summaries = [];
    const potWinnerIds = new Set();
    const mainWinnerSet = new Set();
    const sideWinnerSet = new Set();
    pots.forEach((pot, potIdx) => {
      let bestEv = null; let winners = [];
      for (const id of pot.eligible) {
        const ev = evalMap.get(id); if (!ev) continue;
        if (!bestEv || cmpHand(ev, bestEv) > 0) { bestEv = ev; winners = [id]; }
        else if (cmpHand(ev, bestEv) === 0) winners.push(id);
      }
      if (!winners.length) return;
      winners.forEach((id) => {
        potWinnerIds.add(id);
        if (potIdx === 0) mainWinnerSet.add(id);
        else sideWinnerSet.add(id);
      });
      const share = Math.floor(pot.amount / winners.length);
      let rem = pot.amount - share * winners.length;
      for (const wid of winners) {
        const gain = share + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
        G.players[wid].stack += gain; G.players[wid].wonAmount += gain;
      }
      if (bestEv) {
        bestEv.cards.forEach((c) => G.highlightKeys.add(c.key));
        const tag = potIdx === 0 ? "메인" : `사이드${potIdx}`;
        summaries.push(`${tag} ${winners.map((id) => G.players[id].name).join(",")} (${bestEv.name}·${pot.amount})`);
      }
    });

    G.mainWinnerIds = [...mainWinnerSet];
    G.sideWinnerIds = [...sideWinnerSet].filter((id) => !mainWinnerSet.has(id));
    G.winnerIds = [...potWinnerIds];
    G.winnerHandText = summaries.join(" / ");
    G.pot = 0; G.status = `쇼다운: ${G.winnerHandText}`;
    recordBustedPlayers(G.winnerIds);
    render();
    const alive = G.players.filter((p) => p.stack > 0);
    if (alive.length <= 1) settleMatch(false);
    else hub.persistActiveBundle();
  }

  function preflopStrength(hole) {
    const hi = Math.max(hole[0].r, hole[1].r), lo = Math.min(hole[0].r, hole[1].r);
    const suited = hole[0].s === hole[1].s, pair = hi === lo, gap = hi - lo;
    if (pair) return hi >= 10 ? 0.92 + (hi - 10) * 0.03 : hi >= 8 ? 0.80 + (hi - 8) * 0.04 : hi >= 5 ? 0.64 + (hi - 5) * 0.04 : 0.50 + hi * 0.02;
    if (hi === 12) {
      if (lo >= 11) return suited ? 0.93 : 0.88;
      if (lo >= 10) return suited ? 0.85 : 0.79;
      if (lo >= 9) return suited ? 0.78 : 0.66;
      if (lo >= 7) return suited ? 0.66 : 0.52;
      return (suited ? 0.52 : 0.38) + lo * 0.01;
    }
    if (hi === 11 && lo >= 10) return suited ? 0.76 : 0.67;
    return Math.min(0.72, (hi + 2) * 0.028 + (lo + 2) * 0.014 + (suited ? 0.06 : 0) + (gap === 1 ? 0.04 : 0));
  }

  function classifyHandBucket(hole, board) {
    const hasBlocker = hole.some((c) => c.r >= 11);
    if (board.length < 3) {
      const s = preflopStrength(hole);
      const hi = Math.max(hole[0].r, hole[1].r), lo = Math.min(hole[0].r, hole[1].r);
      const suited = hole[0].s === hole[1].s;
      const connected = (hi - lo) === 1 && lo >= 4;
      const playableSuited = suited && (hi >= 8 || (hi - lo) <= 2 && lo >= 4);
      if (s >= 0.86) return { bucket: "MONSTER", strength: s, hasBlocker, ownContribution: 2 };
      if (s >= 0.75) return { bucket: "STRONG", strength: s, hasBlocker, ownContribution: 2 };
      if (s >= 0.56) return { bucket: "CATCHER", strength: s, hasBlocker, ownContribution: 1 };
      if (playableSuited || connected) return { bucket: "DRAW", strength: s, hasBlocker, ownContribution: 1 };
      return { bucket: "AIR", strength: s, hasBlocker, ownContribution: 0 };
    }
    const holeKeys = new Set(hole.map((c) => c.key));
    const ev = evalBest([...hole, ...board]);
    const boardEv = board.length >= 5 ? evalBest(board) : null;
    const r = ev ? ev.rank : 0;
    const holeUsed = ev ? ev.cards.filter((c) => holeKeys.has(c.key)).length : 0;
    const allCards = [...hole, ...board];
    const flushDraw = [0, 1, 2, 3].some((s) => { const sc = allCards.filter((c) => c.s === s); return sc.length >= 4 && sc.some((c) => holeKeys.has(c.key)); });
    const boardMax = Math.max(...board.map((c) => c.r));
    const boardRankCounts = new Map();
    for (const c of board) boardRankCounts.set(c.r, (boardRankCounts.get(c.r) || 0) + 1);
    const boardIsPaired = [...boardRankCounts.values()].some((cnt) => cnt >= 2);

    const isBoardDominated = boardEv && cmpHand(ev, boardEv) <= 0;
    if (isBoardDominated && r >= 4) {
      return { bucket: "CATCHER", strength: 0.42, hasBlocker, ownContribution: 0 };
    }

    if (r >= 6 && holeUsed >= 2) return { bucket: "MONSTER", strength: 0.96, hasBlocker, ownContribution: 2 };
    if (r >= 6 && holeUsed === 1) return { bucket: "STRONG", strength: 0.80, hasBlocker, ownContribution: 1 };
    if ((r === 5 || r === 4) && holeUsed >= 2) return { bucket: "MONSTER", strength: 0.91, hasBlocker, ownContribution: 2 };
    if ((r === 5 || r === 4) && holeUsed === 1) return { bucket: "STRONG", strength: 0.75, hasBlocker, ownContribution: 1 };
    if (r === 3 && holeUsed >= 2) return { bucket: "MONSTER", strength: 0.93, hasBlocker, ownContribution: 2 };
    if (r === 3 && holeUsed === 1) return { bucket: "STRONG", strength: 0.82, hasBlocker, ownContribution: 1 };
    if (r === 2) {
      if (boardIsPaired) {
        return { bucket: "CATCHER", strength: holeUsed >= 2 ? 0.62 : 0.48, hasBlocker, ownContribution: holeUsed };
      }
      if (holeUsed >= 2) return { bucket: "STRONG", strength: 0.82, hasBlocker, ownContribution: 2 };
      if (holeUsed === 1) return { bucket: "CATCHER", strength: 0.64, hasBlocker, ownContribution: 1 };
    }
    if (r === 1) {
      if (holeUsed === 0) return { bucket: "AIR", strength: 0.16, hasBlocker, ownContribution: 0 };
      const isTop = ev.tie[0] >= boardMax;
      return { bucket: isTop ? "STRONG" : "CATCHER", strength: isTop ? 0.69 : 0.46, hasBlocker, ownContribution: 1 };
    }
    if (flushDraw) return { bucket: "DRAW", strength: 0.50, hasBlocker, ownContribution: 1 };
    return { bucket: "AIR", strength: 0.16, hasBlocker, ownContribution: 0 };
  }

  function getBotStyleMods(style) {
    switch (style) {
      case "LAG": return { aggro: 0.08, callBoost: 0.04, bluffBoost: 0.05 };
      case "TAG": return { aggro: -0.06, callBoost: -0.08, bluffBoost: -0.04 };
      case "BLUFF": return { aggro: 0.05, callBoost: 0.0, bluffBoost: 0.08 };
      case "CALL": return { aggro: -0.08, callBoost: 0.06, bluffBoost: -0.05 };
      default: return { aggro: 0.0, callBoost: 0.0, bluffBoost: 0.0 };
    }
  }

  function getAdaptiveBotStyleMods(player) {
    const base = getBotStyleMods(player.style);
    const stat = BOT_STATS_CACHE.get(player.name);
    const matches = Number(stat?.matches ?? stat?.games ?? 0);
    if (!stat || matches < 10) return base;

    const avgPts = Number(stat.total_points ?? stat.points ?? 0) / matches;
    const rawDelta = -avgPts * 0.008;
    const callOffset = Math.max(-0.03, Math.min(0.03, rawDelta));

    return {
      ...base,
      callBoost: Math.max(-0.12, Math.min(0.10, base.callBoost + callOffset))
    };
  }

  function getPreflopPositionMod(seatId) {
    const posMap = getActivePositionMap();
    const pos = posMap.get(seatId) || "";
    switch (pos) {
      case "UTG": return -0.08;
      case "UTG+1": return -0.06;
      case "LJ": return -0.04;
      case "MP": return -0.02;
      case "HJ": return 0.01;
      case "CO": return 0.05;
      case "BTN":
      case "BTN/SB": return 0.10;
      case "SB": return 0.03;
      case "BB": return 0.02;
      default: return 0.0;
    }
  }

  function getPreflopLimperCount() {
    if (G.street !== "PREFLOP" || (G.streetRaiseCount || 0) > 0) return 0;
    return G.players.filter((x) => !x.folded && x.acted && x.streetBet === G.bb).length;
  }

  function getPreflopOpenTarget(p) {
    const limpers = getPreflopLimperCount();
    const baseMult = 2.3 + Math.random() * 0.6;
    return Math.round(G.bb * (baseMult + limpers));
  }

  function gtoCallFrequency(toCall, pot, heroAllInRate, bucket, styleMods, isShortStack, isBigStack) {
    const mdf = 1 / (1 + (toCall / Math.max(1, pot)));
    const cappedCallBoost = Math.min(0.06, Math.max(-0.10, styleMods.callBoost));
    const exploitBoost = Math.min(0.16, Math.max(0, heroAllInRate - 0.35) * 0.36 + G.heroAllInStreak * 0.03);
    const isDeepAllIn = !isShortStack && toCall >= Math.max(1, G.bb) * 15;
    if (bucket === "MONSTER") return 1.0;
    if (bucket === "STRONG") {
      const base = Math.min(0.88, mdf * 0.85 + 0.12 + exploitBoost + cappedCallBoost);
      const deepFactor = isDeepAllIn ? 0.72 : 1.0;
      return isBigStack ? Math.min(0.75, base * 0.88 * deepFactor) : base * deepFactor;
    }
    if (bucket === "CATCHER") {
      if (isDeepAllIn) return 0.0;
      const base = Math.min(0.45, mdf * 0.40 + exploitBoost * 0.5 + cappedCallBoost);
      return isBigStack ? base * 0.65 : base;
    }
    if (bucket === "DRAW") return isShortStack ? Math.min(0.30, mdf * 0.28) : 0.0;
    return 0.0;
  }

  function clampRaiseTarget(p, rawTarget, pot) {
    const maxStackTarget = p.streetBet + p.stack;
    const minTarget = Math.min(maxStackTarget, G.currentBet + G.minRaise);

    if (G.street === "PREFLOP") {
      const raiseCnt = G.streetRaiseCount || 0;
      const bbCapTarget =
        raiseCnt === 0 ? G.bb * 4.5 :
        raiseCnt === 1 ? G.bb * 9 :
        G.bb * 20;
      const capped = Math.min(rawTarget, bbCapTarget, maxStackTarget);
      return Math.max(minTarget, Math.round(capped));
    }

    const streetCapMult = G.street === "FLOP" ? 1.5 : 1.25;
    const potCapTarget = G.currentBet + Math.max(G.minRaise, Math.round(pot * streetCapMult));
    const bbCapTarget = G.currentBet + G.bb * 10;
    const capped = Math.min(rawTarget, potCapTarget, bbCapTarget, maxStackTarget);
    return Math.max(minTarget, Math.round(capped));
  }

  function decideGtoAction(p, info, toCall, pot, heroAllInRate) {
    const roll = Math.random();
    const styleMods = getAdaptiveBotStyleMods(p);
    const bbLeft = p.stack / Math.max(1, G.bb);
    const aliveCount = G.players.filter((x) => x.stack > 0).length;
    const activeCount = activeContenders().length;
    const isShortHanded = aliveCount <= 3;
    const isHeadsUp = aliveCount <= 2;
    const isMultiway = activeCount >= 3;
    const isEarlyLevel = G.blindLevel <= 1;
    const isShortStack = bbLeft <= (isHeadsUp ? 15 : 12);
    const isBigStack = bbLeft > 25 || p.stack > pot * 4;
    const isMegaStack = p.stack >= START_STACK * 3.5;
    const posMap = getActivePositionMap();
    const pos = posMap.get(p.id) || "";
    const posMod = G.street === "PREFLOP" ? getPreflopPositionMod(p.id) : 0.0;
    const effStrength = info.strength + posMod;
    const hasOwnHand = (info.ownContribution ?? 1) >= 1;
    const raiseCnt = G.streetRaiseCount || 0;

    if (G.street === "PREFLOP") {
      const isHeadsUpSb = isHeadsUp && (pos === "BTN/SB" || pos === "SB");
      const inPosition = isHeadsUpSb || pos === "BTN" || pos === "CO" || pos === "HJ";
      const effAggro = isHeadsUpSb ? Math.max(0, styleMods.aggro) : styleMods.aggro;
      const minOpenStrength =
        isHeadsUpSb ? 0.24 :
        pos === "UTG" ? 0.54 :
        pos === "UTG+1" ? 0.51 :
        pos === "LJ" ? 0.48 :
        pos === "MP" ? 0.46 :
        pos === "HJ" ? 0.43 :
        pos === "CO" ? 0.39 :
        pos === "BTN" ? 0.35 : 0.38;
      const openFloor = isShortHanded ? minOpenStrength - 0.06 : minOpenStrength;

      if (raiseCnt === 0) {
        const isUnopened = toCall > 0 && toCall <= G.bb;

        if (toCall === 0) {
          return { type: "call" };
        }

        if (isUnopened) {
          if (isShortStack) {
            const pushThreshold = isHeadsUp ? 0.30 : bbLeft <= 6 ? 0.42 : bbLeft <= 9 ? 0.50 : 0.56;
            const pushProb = isHeadsUp ? (bbLeft <= 8 ? 0.92 : 0.72) : (bbLeft <= 6 ? 1.0 : bbLeft <= 9 ? 0.75 : 0.45);
            const canPush =
              info.bucket === "MONSTER" ||
              info.bucket === "STRONG" ||
              effStrength >= pushThreshold;
            if (canPush && roll < pushProb) {
              return { type: "raise", target: p.streetBet + p.stack };
            }
          }

          if (info.bucket === "MONSTER" || info.bucket === "STRONG") {
            return { type: "raise", target: clampRaiseTarget(p, getPreflopOpenTarget(p), pot) };
          }

          const baseOpenProb =
            info.bucket === "CATCHER" ? (isHeadsUp ? 0.88 : (isShortHanded ? 0.80 : 0.65)) :
            info.bucket === "DRAW" ? (isHeadsUp ? 0.82 : (isShortHanded ? 0.68 : 0.50)) :
            (isHeadsUpSb ? 0.55 : 0.0);
          const posOpenProb = Math.min(0.95, Math.max(0, baseOpenProb + effAggro + posMod));
          if (effStrength >= openFloor && roll < posOpenProb) {
            return { type: "raise", target: clampRaiseTarget(p, getPreflopOpenTarget(p), pot) };
          }

          if (isHeadsUpSb && roll < 0.45) return { type: "call" };
          if (pos === "SB" && effStrength >= 0.40 && roll < 0.20) return { type: "call" };
          return { type: "fold" };
        }

        const stackRatio = toCall / Math.max(1, p.stack);
        if (!isShortStack && stackRatio >= 0.35) {
          if (info.bucket === "AIR") return { type: "fold" };
          if (info.bucket === "DRAW" && effStrength < 0.56) return { type: "fold" };
          if (info.bucket === "CATCHER" && effStrength < 0.62) return { type: "fold" };
          if (stackRatio >= 0.75 && info.bucket !== "MONSTER" && effStrength < 0.68) {
            return { type: "fold" };
          }
        }
        if (toCall < p.stack * 0.8) {
          const callBb = toCall / Math.max(1, G.bb);
          const callFloor = callBb >= 12 ? 0.68 : (callBb >= 6 ? 0.52 : 0.34);
          if (info.bucket === "AIR" && callBb >= 5 && roll < 0.65) return { type: "fold" };
          if (effStrength < callFloor && roll < (callBb >= 6 ? 0.55 : 0.32)) return { type: "fold" };
        }
      }

      if (raiseCnt === 1 && toCall > 0 && toCall < p.stack * 0.8) {
        const canLightThreeBet = info.bucket === "DRAW" && info.hasBlocker && !isEarlyLevel && bbLeft >= 12;
        const threeBetProb =
          info.bucket === "MONSTER" ? 0.72 + styleMods.aggro :
          info.bucket === "STRONG" ? 0.34 + styleMods.aggro + Math.max(0, posMod) :
          canLightThreeBet ? 0.12 + styleMods.bluffBoost : 0;

        if (threeBetProb > 0 && roll < Math.min(0.90, Math.max(0, threeBetProb))) {
          const raw3Bet = Math.round(G.currentBet * (inPosition ? 2.6 : 3.0));
          return { type: "raise", target: clampRaiseTarget(p, raw3Bet, pot) };
        }
        if (info.bucket === "AIR" && roll < 0.78) return { type: "fold" };
        if (effStrength < 0.48 && roll < 0.55) return { type: "fold" };
        return { type: "call" };
      }

      if (raiseCnt === 2 && toCall > 0 && toCall < p.stack * 0.8) {
        const isPremiumFourBet =
          G.street !== "PREFLOP" ||
          info.bucket === "MONSTER" ||
          (info.bucket === "STRONG" && info.strength >= 0.85 && info.hasBlocker);

        if (isPremiumFourBet) {
          const fourBetProb =
            info.bucket === "MONSTER" ? 0.65 + styleMods.aggro :
            0.18 + styleMods.bluffBoost;
          if (roll < Math.min(0.85, Math.max(0, fourBetProb))) {
            if (bbLeft <= 22 && info.bucket === "MONSTER") {
              return { type: "raise", target: p.streetBet + p.stack };
            }
            const raw4Bet = Math.round(G.currentBet * 2.1);
            return { type: "raise", target: clampRaiseTarget(p, raw4Bet, pot) };
          }
        }
        if (info.bucket === "MONSTER") return { type: "call" };
        if (info.bucket === "STRONG" && info.strength >= 0.78 && roll < 0.55 + styleMods.callBoost) {
          return { type: "call" };
        }
        return { type: "fold" };
      }

      if (raiseCnt >= 3 && toCall > 0) {
        if (info.bucket === "MONSTER") {
          return roll < 0.62 ? { type: "raise", target: p.streetBet + p.stack } : { type: "call" };
        }
        if (info.bucket === "STRONG" && info.strength >= 0.80 && roll < 0.35 + styleMods.callBoost) {
          return { type: "call" };
        }
        return { type: "fold" };
      }
    }

    if (toCall === 0) {
      const checkMonsterProb = isShortHanded ? (isHeadsUp ? 0.28 : 0.34) : (isMegaStack ? 0.55 : 0.36);
      const checkStrongProb = isShortHanded ? (isHeadsUp ? 0.36 : 0.42) : (isMegaStack ? 0.70 : 0.52);

      if (info.bucket === "MONSTER" && roll < checkMonsterProb) return { type: "call" };
      if (info.bucket === "STRONG" && roll < checkStrongProb - styleMods.aggro - posMod) return { type: "call" };

      if (info.bucket === "DRAW" && !isEarlyLevel && roll < Math.max(0.08, (isShortHanded ? 0.24 : 0.20) + styleMods.aggro + posMod)) {
        const sizeMult = 0.50;
        const rawTarget = p.streetBet + Math.max(G.bb, Math.round(pot * sizeMult));
        return { type: "raise", target: clampRaiseTarget(p, rawTarget, pot) };
      }
      if (!isMultiway && hasOwnHand && roll < Math.max(0.04, (isShortHanded ? 0.14 : 0.08) + styleMods.bluffBoost + Math.max(0, posMod)) && (info.hasBlocker || isShortHanded)) {
        const sizeMult = 0.55;
        const rawTarget = p.streetBet + Math.max(G.bb, Math.round(pot * sizeMult));
        return { type: "raise", target: clampRaiseTarget(p, rawTarget, pot) };
      }
      if ((info.bucket === "MONSTER" || info.bucket === "STRONG") && hasOwnHand) {
        const mult = isShortHanded
          ? (roll < 0.5 ? 0.45 : 0.65)
          : (isMegaStack ? 0.38 : (isBigStack ? 0.48 : (roll < 0.5 ? 0.45 : 0.68)));
        const capRatio = isShortHanded ? 0.40 : (isMegaStack ? 0.22 : 0.35);
        const capTarget = (isBigStack && !isShortHanded)
          ? Math.min(p.streetBet + p.stack, p.streetBet + Math.round(p.stack * capRatio))
          : p.streetBet + Math.max(G.bb, Math.round(pot * mult));
        return { type: "raise", target: clampRaiseTarget(p, capTarget, pot) };
      }
      if (isShortHanded && info.bucket !== "AIR" && roll < (isHeadsUp ? 0.18 : 0.12)) {
        const rawTarget = p.streetBet + Math.max(G.bb * 2, Math.round(pot * 0.45));
        return { type: "raise", target: clampRaiseTarget(p, rawTarget, pot) };
      }
      return { type: "call" };
    }

    const isAllInFacing = G.players.some((x) => x.id !== p.id && !x.folded && x.allIn) || toCall >= p.stack * 0.8;
    if (isAllInFacing) {
      if (G.street === "PREFLOP") {
        const isPushSpot = bbLeft <= (isHeadsUp ? 15 : 10);
        const committed = p.streetBet > G.bb && toCall <= pot * 1.1;

        if (!isPushSpot && !committed) {
          if (info.bucket === "AIR" || info.bucket === "DRAW") return { type: "fold" };
          if (info.bucket === "CATCHER" && effStrength < (isHeadsUp ? 0.62 : 0.74)) return { type: "fold" };
          if (info.bucket === "STRONG" && effStrength < (isHeadsUp ? 0.72 : 0.80) && roll < (isHeadsUp ? 0.35 : 0.65)) {
            return { type: "fold" };
          }
        }
      } else {
        if (G.street === "RIVER" && (info.bucket === "AIR" || info.bucket === "DRAW")) {
          return { type: "fold" };
        }
        if ((info.ownContribution ?? 0) === 0 && info.bucket !== "MONSTER") {
          return { type: "fold" };
        }
      }

      const callFreq = gtoCallFrequency(toCall, pot, heroAllInRate, info.bucket, styleMods, isShortStack, isBigStack && !isShortHanded);
      const earlyPenalty = isEarlyLevel && info.bucket !== "MONSTER" ? 0.65 : 1.0;
      const huCallBonus = isHeadsUp ? 0.14 : 0.0;
      if (!isBigStack && info.bucket === "MONSTER" && hasOwnHand && p.stack > toCall && roll < 0.15) {
        return { type: "raise", target: p.streetBet + p.stack };
      }
      return roll < Math.min(1.0, callFreq * earlyPenalty + huCallBonus) ? { type: "call" } : { type: "fold" };
    }

    if (isShortStack && info.bucket === "MONSTER" && hasOwnHand) {
      return { type: "raise", target: p.streetBet + p.stack };
    }

    const isCheckRaiseSpot = G.street !== "PREFLOP" && p.acted && p.actionType === "check" && raiseCnt < 3 && p.stack > toCall * 1.8;
    if (isCheckRaiseSpot && hasOwnHand) {
      const checkRaiseProb =
        info.bucket === "MONSTER" ? (isShortHanded ? 0.58 : 0.42) :
        info.bucket === "STRONG" ? (isShortHanded ? 0.34 : 0.22) :
        (info.bucket === "DRAW" && G.street !== "RIVER" && !isEarlyLevel) ? (isShortHanded ? 0.22 : 0.14) :
        0;
      if (checkRaiseProb > 0 && roll < Math.min(0.80, checkRaiseProb + Math.max(0, styleMods.aggro))) {
        const xrSizeMult = isShortHanded ? 0.78 : 0.68;
        const desiredXr = G.currentBet + Math.max(G.minRaise, Math.round(pot * xrSizeMult));
        const xrTarget = clampRaiseTarget(p, desiredXr, pot);
        if (xrTarget > G.currentBet) return { type: "raise", target: xrTarget };
      }
    }

    if ((info.bucket === "MONSTER" || (info.bucket === "DRAW" && info.hasBlocker && !isEarlyLevel)) && hasOwnHand && p.stack > toCall * 2.5 && raiseCnt < 3 && roll < Math.max(0.08, (isShortHanded ? 0.26 : 0.18) + styleMods.aggro + posMod)) {
      const desired = G.currentBet + Math.max(G.minRaise, Math.round(pot * (isShortHanded ? 0.72 : (isMegaStack ? 0.42 : (isBigStack ? 0.55 : 0.65)))));
      const bigCap = p.streetBet + Math.round(p.stack * (isShortHanded ? 0.60 : (isMegaStack ? 0.28 : 0.40)));
      const rawTarget = (isBigStack && !isShortHanded) ? Math.min(desired, bigCap) : desired;
      const target = clampRaiseTarget(p, rawTarget, pot);
      if (target > G.currentBet) return { type: "raise", target };
    }

    const potOdds = toCall / (pot + toCall);
    const shortCallBonus = isShortStack ? 0.06 : 0;
    const toCallBb = toCall / Math.max(1, G.bb);
    const isLateStreetHeavyBet = (G.street === "TURN" || G.street === "RIVER") && toCallBb >= 25;

    if (isLateStreetHeavyBet) {
      const canHeroCall =
        info.bucket === "MONSTER" ||
        (info.bucket === "STRONG" && (info.ownContribution ?? 0) >= 2 && potOdds <= 0.28);
      if (!canHeroCall) return { type: "fold" };
    }

    const isLateStreet = G.street === "TURN" || G.street === "RIVER";
    const multiwayPenalty = isMultiway ? (isShortHanded ? 0.02 : 0.08) : 0;
    const shortHandedCallRelief = isShortHanded ? 0.08 : 0;
    const lateRaisePenalty = isLateStreet && toCall < pot * 0.25 && info.bucket === "CATCHER" ? 0.14 : 0;

    if (
      effStrength >= potOdds + 0.08 + multiwayPenalty - styleMods.callBoost - shortCallBonus - shortHandedCallRelief ||
      (info.bucket === "DRAW" && isShortHanded && !isLateStreetHeavyBet && potOdds <= 0.36 && roll < 0.45) ||
      (info.bucket === "CATCHER" && hasOwnHand && !isLateStreetHeavyBet && potOdds <= (isMultiway ? 0.34 : 0.42) && roll < Math.max(0.12, 0.56 - lateRaisePenalty + heroAllInRate * 0.15 + styleMods.callBoost + posMod))
    ) {
      return { type: "call" };
    }
    return { type: "fold" };
  }

  async function simulateRemainingMatch() {
    if (G.matchSettled || G.matchOver) return;
    const hero = G.players[0];
    if (!hero || hero.stack > 0) return;

    clearAiTimer();
    G.openingToken += 1;
    G.openingAnimating = false;
    G.transitioning = false;
    G.toAct = -1;

    let guard = 0;
    while (guard < 500) {
      guard += 1;
      recordBustedPlayers();
      const alive = G.players.filter((p) => p.stack > 0);
      if (alive.length <= 1) break;

      if (G.handNum > 0) G.heroAllInStreak = G.heroAllInThisHand ? G.heroAllInStreak + 1 : Math.max(0, G.heroAllInStreak - 1);
      G.heroAllInThisHand = false;
      G.handNum += 1;
      updateBlindsForHand(G.handNum);
      if (G.handNum > 1) G.dealerIdx = nextSeat(G.dealerIdx, (p) => p.stack > 0);

      G.deck = createDeck(); G.board = []; G.pot = 0; G.sidePots = [];
      G.currentBet = 0; G.minRaise = G.bb; G.street = "PREFLOP"; G.handOver = false;
      G.streetRaiseCount = 0; G.lastRaiserId = -1;
      G.winnerIds = []; G.mainWinnerIds = []; G.sideWinnerIds = [];
      G.winnerHandText = ""; G.highlightKeys.clear();

      G.players.forEach((p) => {
        p.hole = p.stack > 0 ? [G.deck.pop(), G.deck.pop()] : [];
        p.streetBet = 0; p.handBet = 0; p.folded = p.stack <= 0; p.allIn = false; p.acted = false;
        p.actionType = p.folded ? "fold" : ""; p.lastAction = p.folded ? "OUT" : ""; p.wonAmount = 0;
      });

      const sbIdx = nextSeat(G.dealerIdx, (p) => !p.folded);
      const bbIdx = nextSeat(sbIdx, (p) => !p.folded);
      const sbPaid = postBlind(sbIdx, G.sb);
      const bbPaid = postBlind(bbIdx, G.bb);
      G.currentBet = Math.max(sbPaid, bbPaid);

      let turnGuard = 0;
      while (turnGuard < 400) {
        turnGuard += 1;
        const contenders = activeContenders();
        if (contenders.length <= 1) {
          const w = contenders[0];
          if (w) {
            w.stack += G.pot; w.wonAmount = G.pot;
            G.winnerIds = [w.id]; G.mainWinnerIds = [w.id]; G.sideWinnerIds = [];
            G.winnerHandText = `폴드 승리 (+${G.pot})`;
          }
          G.pot = 0; G.handOver = true; G.street = "SHOWDOWN";
          recordBustedPlayers(w ? [w.id] : []);
          break;
        }
        const canAct = canActPlayers();
        if (canAct.length <= 1 || canAct.every((p) => p.acted && p.streetBet === G.currentBet)) {
          if (G.street === "PREFLOP") { G.street = "FLOP"; G.board.push(G.deck.pop(), G.deck.pop(), G.deck.pop()); }
          else if (G.street === "FLOP") { G.street = "TURN"; G.board.push(G.deck.pop()); }
          else if (G.street === "TURN") { G.street = "RIVER"; G.board.push(G.deck.pop()); }
          else {
            const pots = computeSidePots();
            G.sidePots = pots;
            const evalMap = new Map();
            for (const p of G.players) {
              if (!p.folded && p.hole.length === 2) {
                const ev = evalBest([...p.hole, ...G.board]);
                evalMap.set(p.id, ev);
                recordBestHandForPlayer(p, ev);
              }
            }
            const summaries = [];
            const potWinnerIds = new Set();
            const mainWinnerSet = new Set();
            const sideWinnerSet = new Set();
            pots.forEach((pot, potIdx) => {
              let bestEv = null; let winners = [];
              for (const id of pot.eligible) {
                const ev = evalMap.get(id); if (!ev) continue;
                if (!bestEv || cmpHand(ev, bestEv) > 0) { bestEv = ev; winners = [id]; }
                else if (cmpHand(ev, bestEv) === 0) winners.push(id);
              }
              if (!winners.length) return;
              winners.forEach((id) => {
                potWinnerIds.add(id);
                if (potIdx === 0) mainWinnerSet.add(id);
                else sideWinnerSet.add(id);
              });
              const share = Math.floor(pot.amount / winners.length);
              let rem = pot.amount - share * winners.length;
              for (const wid of winners) {
                const gain = share + (rem > 0 ? 1 : 0);
                if (rem > 0) rem--;
                G.players[wid].stack += gain; G.players[wid].wonAmount += gain;
              }
              if (bestEv) {
                bestEv.cards.forEach((c) => G.highlightKeys.add(c.key));
                const tag = potIdx === 0 ? "메인" : `사이드${potIdx}`;
                summaries.push(`${tag} ${winners.map((id) => G.players[id].name).join(",")} (${bestEv.name}·${pot.amount})`);
              }
            });
            G.mainWinnerIds = [...mainWinnerSet];
            G.sideWinnerIds = [...sideWinnerSet].filter((id) => !mainWinnerSet.has(id));
            G.winnerIds = [...potWinnerIds];
            G.winnerHandText = summaries.join(" / ");
            G.pot = 0; G.handOver = true; G.street = "SHOWDOWN";
            recordBustedPlayers(G.winnerIds);
            break;
          }
          G.players.forEach((p) => { p.streetBet = 0; p.acted = false; });
          G.currentBet = 0; G.minRaise = G.bb;
          G.streetRaiseCount = 0; G.lastRaiserId = -1;
          continue;
        }
        const actorIdx = nextSeat(G.dealerIdx, (p) => !p.folded && !p.allIn && (!p.acted || p.streetBet < G.currentBet));
        if (actorIdx === -1) break;
        const actor = G.players[actorIdx];
        const toCall = Math.max(0, G.currentBet - actor.streetBet);
        const heroAllInRate = G.handNum > 0 ? (G.heroAllInCount / G.handNum) : 0;
        const info = classifyHandBucket(actor.hole, G.board);
        const act = decideGtoAction(actor, info, toCall, Math.max(G.bb, G.pot), heroAllInRate);
        if (act.type === "fold") { actor.folded = true; actor.acted = true; }
        else if (act.type === "raise") {
          const minTarget = G.currentBet + G.minRaise;
          const maxTarget = actor.streetBet + actor.stack;
          const finalBet = Math.min(maxTarget, Math.max(G.currentBet + 1, act.target || minTarget));
          const diff = Math.max(0, finalBet - actor.streetBet);
          const delta = finalBet - G.currentBet;
          actor.stack -= diff; actor.streetBet = finalBet; actor.handBet += diff; G.pot += diff;
          if (actor.stack === 0) actor.allIn = true;
          if (delta > 0) {
            if (delta >= G.minRaise) G.minRaise = delta;
            G.currentBet = finalBet;
            G.streetRaiseCount += 1;
            G.lastRaiserId = actorIdx;
            G.players.forEach((other) => { if (other.id !== actorIdx && !other.folded && !other.allIn) other.acted = false; });
          }
          actor.acted = true;
        } else {
          const pay = Math.min(actor.stack, toCall);
          actor.stack -= pay; actor.streetBet += pay; actor.handBet += pay; G.pot += pay;
          if (actor.stack === 0) actor.allIn = true;
          actor.acted = true;
        }
      }
      recordBustedPlayers();
    }

    const champ = G.players.slice().sort((a, b) => b.stack - a.stack)[0] || G.players[0];
    G.handOver = true; G.matchOver = true; G.street = "SHOWDOWN";
    G.status = `스킵 완료 — 최종 우승 ${champ.name}`;
    render();
    await settleMatch(false);
  }

  function scheduleAiIfNeeded() {
    clearAiTimer();
    if (hub.pageType !== "holdem" || G.handOver || G.transitioning || G.openingAnimating || G.toAct <= 0) return;
    const token = G.openingToken;
    const actorId = G.toAct;
    aiTimerId = setTimeout(() => {
      aiTimerId = null;
      if (hub.pageType !== "holdem" || G.handOver || G.transitioning || G.openingAnimating || G.toAct !== actorId) return;
      if (token !== G.openingToken) return;
      const p = G.players[G.toAct];
      if (!p || p.folded || p.allIn) return;
      const toCall = Math.max(0, G.currentBet - p.streetBet);
      const heroAllInRate = G.handNum > 0 ? (G.heroAllInCount / G.handNum) : 0;
      const info = classifyHandBucket(p.hole, G.board);
      const act = decideGtoAction(p, info, toCall, Math.max(G.bb, G.pot), heroAllInRate);
      applyAction(p.id, act.type, act.target || null);
    }, AI_STEP_DELAY_MS);
  }

  function renderCard(card, hidden, glow) {
    const el = document.createElement("div");
    if (!card) { el.className = "card empty"; return el; }
    if (hidden) { el.className = "card back"; return el; }
    const red = card.suit === "♥" || card.suit === "♦";
    el.className = `card${red ? " red" : ""}${glow ? " glow" : ""}`;
    el.innerHTML = `<span class="c-r">${card.rank}</span><span class="c-s">${card.suit}</span>`;
    return el;
  }

  function syncSlider() {
    const me = G.players[0];
    const slider = document.getElementById("bet-slider");
    const betVal = document.getElementById("bet-val");
    if (!slider || !betVal) return;

    const maxTarget = me.streetBet + me.stack;
    const rawMin = G.currentBet === 0 ? G.bb : (G.currentBet + G.minRaise);
    const minTarget = Math.min(maxTarget, rawMin);
    const step = Math.max(10, Math.round(G.bb / 2));

    slider.min = String(minTarget);
    slider.max = String(Math.max(minTarget, maxTarget));
    slider.step = String(step);

    const cur = Number(slider.value);
    if (G.sliderResetPending || Number.isNaN(cur) || cur < minTarget || cur > maxTarget) {
      slider.value = String(minTarget);
      if (G.toAct === 0) G.sliderResetPending = false;
    }

    betVal.textContent = Number(slider.value).toLocaleString();
  }

  function render() {
    if (hub.pageType !== "holdem") return;
    const blindsEl = document.getElementById("table-blinds");
    if (!blindsEl) return;
    blindsEl.textContent = `LV.${G.blindLevel + 1} · BB ${G.sb}/${G.bb}`;
    blindsEl.classList.toggle("level-up", G.levelUpFlash);
    document.getElementById("hand-badge").textContent = `핸드#${G.handNum}`;
    document.getElementById("pot-amt").textContent = G.pot.toLocaleString();

    const sideEl = document.getElementById("side-pots");
    if (G.sidePots.length > 1) {
      sideEl.style.display = "inline-block";
      sideEl.textContent = "사이드팟 " + G.sidePots.map((sp) => sp.amount.toLocaleString()).join("/");
    } else sideEl.style.display = "none";

    const boardEl = document.getElementById("board-row");
    boardEl.innerHTML = "";
    for (let i = 0; i < 5; i++) { const c = G.board[i] || null; boardEl.appendChild(renderCard(c, false, c && G.highlightKeys.has(c.key))); }

    const me = G.players[0];
    document.getElementById("status-text").textContent = G.status;
    document.getElementById("showdown-hand-label").textContent = G.winnerHandText;

    const nextWrap = document.getElementById("center-next-wrap");
    const alive = G.players.filter((p) => p.stack > 0).length;
    const heroEliminated = me.stack <= 0;
    const skipBtn = document.getElementById("btn-skip-match");
    document.getElementById("btn-next-hand").style.display = (alive > 1 && !G.matchOver && !heroEliminated) ? "inline-block" : "none";
    if (skipBtn) skipBtn.style.display = (heroEliminated && alive > 1 && !G.matchSettled) ? "inline-block" : "none";
    nextWrap.classList.toggle("visible", G.handOver || (heroEliminated && alive > 1 && !G.matchSettled));

    const seatsLayer = document.getElementById("seats-layer");
    seatsLayer.innerHTML = "";
    const rankMap = getCurrentRankMap();
    const posMap = getActivePositionMap();

    G.players.forEach((p, idx) => {
      const seat = document.createElement("div");
      const isMainWin = G.mainWinnerIds.includes(p.id);
      const isSideWin = G.sideWinnerIds.includes(p.id);
      const isWin = isMainWin || isSideWin;
      seat.className = `seat ${seatCssClass[idx]}${p.folded ? " folded" : ""}${G.toAct === p.id && !G.handOver ? " active" : ""}${isMainWin ? " winner" : isSideWin ? " side-winner" : ""}`;
      if (isMainWin || isSideWin) {
        const wb = document.createElement("div");
        wb.className = isMainWin ? "winner-banner" : "winner-banner side";
        wb.textContent = isMainWin ? "WINNER!" : "SIDE POT";
        seat.appendChild(wb);
      }
      const cardsRow = document.createElement("div"); cardsRow.className = "seat-cards-row";
      const cardsEl = document.createElement("div"); cardsEl.className = "seat-cards";
      const reveal = G.street === "SHOWDOWN" && !p.folded;
      p.hole.forEach((c) => { const show = idx === 0 || reveal; cardsEl.appendChild(renderCard(c, !show, show && G.highlightKeys.has(c.key))); });
      cardsRow.appendChild(cardsEl);
      if ((idx === 0 || reveal) && p.hole.length === 2) {
        const t = document.createElement("div");
        t.className = `seat-hand-tag${idx === 0 ? " hero" : ""}${isWin ? " win" : ""}`;
        t.textContent = getDisplayHandText(p.hole, G.board);
        cardsRow.appendChild(t);
      }
      seat.appendChild(cardsRow);
      const posLabel = p.stack > 0 ? (posMap.get(idx) || "") : "OUT";
      const rankNum = rankMap.get(p.id);
      const rankBadge = rankNum ? `<span style="color:#facc15;font-weight:900;margin-right:2px;">${rankNum}위</span>` : "";
      const actionText = p.lastAction || (p.streetBet ? `베팅 ${p.streetBet}` : "대기");
      const box = document.createElement("div"); box.className = "seat-box";
      box.innerHTML = `
        ${G.dealerIdx === idx ? '<div class="dealer-btn">D</div>' : ''}
        <div class="seat-top"><span>${rankBadge}${p.name}</span><span class="seat-pos">${posLabel}</span></div>
        <div class="seat-action ${p.actionType || ""}">${actionText}</div>
        <div class="seat-stack">${p.stack.toLocaleString()}</div>
      `;
      seat.appendChild(box); seatsLayer.appendChild(seat);
    });

    const canAct = !G.handOver && !G.transitioning && !G.openingAnimating && G.toAct === 0;
    const toCall = Math.max(0, G.currentBet - me.streetBet);
    syncSlider();
    const checkCallBtn = document.getElementById("btn-check-call");
    document.getElementById("btn-fold").innerHTML = `폴드<span class="key-inline">A</span>`;
    document.getElementById("btn-fold").disabled = !canAct;
    checkCallBtn.disabled = !canAct;
    checkCallBtn.innerHTML = `${toCall === 0 ? "체크" : `콜 ${Math.min(me.stack, toCall)}`}<span class="key-inline">S</span>`;
    checkCallBtn.className = toCall === 0 ? "check-btn" : "call-btn";
    const betRaiseBtn = document.getElementById("btn-bet-raise");
    betRaiseBtn.disabled = !canAct || me.stack <= toCall;
    betRaiseBtn.innerHTML = `${G.currentBet === 0 ? "베팅" : "레이즈"}<span class="key-inline">D</span>`;
    const allInBtn = document.getElementById("btn-all-in");
    allInBtn.innerHTML = `올인<span class="key-inline">F</span>`;
    allInBtn.disabled = !canAct || me.stack <= 0;
    const decBtn = document.getElementById("btn-bet-dec");
    const incBtn = document.getElementById("btn-bet-inc");
    if (decBtn) decBtn.disabled = !canAct || me.stack <= toCall;
    if (incBtn) incBtn.disabled = !canAct || me.stack <= toCall;
    ensureHandRankingsUi();
  }

  function applySavedState(saved) {
    if (saved && Array.isArray(saved.players) && saved.players.length === 9 && !saved.matchOver && saved.handNum > 0) {
      clearAiTimer();
      G.openingToken += 1;
      G.openingAnimating = false;
      G.matchId = saved.matchId || "";
      G.matchSettled = Boolean(saved.matchSettled);
      G.matchStartedAt = saved.matchStartedAt || Date.now();
      G.hasActed = Boolean(saved.hasActed);
      G.handNum = saved.handNum || 0;
      G.blindLevel = saved.blindLevel || 0;
      G.sb = BLIND_LEVELS[G.blindLevel]?.sb || 10;
      G.bb = BLIND_LEVELS[G.blindLevel]?.bb || 20;
      G.dealerIdx = saved.dealerIdx || 0;
      G.bustOrder = Array.isArray(saved.bustOrder) ? saved.bustOrder : [];
      G.heroAllInCount = saved.heroAllInCount || 0;
      G.heroAllInStreak = saved.heroAllInStreak || 0;
      G.heroAllInThisHand = Boolean(saved.heroAllInThisHand);
      G.bestHeroHandName = saved.bestHeroHandName || "";
      G.bestHeroHandRecord = saved.bestHeroHandRecord || "";
      G.street = saved.street || "PREFLOP";
      G.deck = Array.isArray(saved.deck) ? saved.deck : createDeck();
      G.board = Array.isArray(saved.board) ? saved.board : [];
      G.pot = Number(saved.pot) || 0;
      G.sidePots = Array.isArray(saved.sidePots) ? saved.sidePots : [];
      G.currentBet = Number(saved.currentBet) || 0;
      G.minRaise = Number(saved.minRaise) || G.bb;
      G.streetRaiseCount = Number(saved.streetRaiseCount) || 0;
      G.lastRaiserId = typeof saved.lastRaiserId === "number" ? saved.lastRaiserId : -1;
      G.toAct = typeof saved.toAct === "number" ? saved.toAct : -1;
      G.sliderResetPending = G.toAct === 0;
      G.handOver = Boolean(saved.handOver);
      G.matchOver = Boolean(saved.matchOver);
      G.transitioning = false;
      G.winnerIds = Array.isArray(saved.winnerIds) ? saved.winnerIds : [];
      G.mainWinnerIds = Array.isArray(saved.mainWinnerIds) ? saved.mainWinnerIds : G.winnerIds;
      G.sideWinnerIds = Array.isArray(saved.sideWinnerIds) ? saved.sideWinnerIds : [];
      G.winnerHandText = saved.winnerHandText || "";
      G.highlightKeys = new Set(Array.isArray(saved.highlightKeys) ? saved.highlightKeys : []);
      G.status = saved.status || `핸드#${G.handNum} 복원됨`;
      G.updatedAt = saved.updatedAt || Date.now();

      saved.players.forEach((sp, i) => {
        Object.assign(G.players[i], {
          name: sp.name || AI_PROFILES[i].name,
          style: sp.style || AI_PROFILES[i].style,
          stack: typeof sp.stack === "number" ? sp.stack : START_STACK,
          hole: Array.isArray(sp.hole) ? sp.hole : [],
          streetBet: Number(sp.streetBet) || 0,
          handBet: Number(sp.handBet) || 0,
          folded: Boolean(sp.folded),
          allIn: Boolean(sp.allIn),
          acted: Boolean(sp.acted),
          actionType: sp.actionType || "",
          lastAction: sp.lastAction || "",
          wonAmount: Number(sp.wonAmount) || 0,
          bestHandRecord: sp.bestHandRecord || "",
          knockouts: Number(sp.knockouts) || 0
        });
      });

      const hasAnyBlindOrBet = G.pot > 0 || G.players.some((p) => p.handBet > 0 || p.streetBet > 0);
      if (!G.handOver && !hasAnyBlindOrBet) {
        const sbIdx = nextSeat(G.dealerIdx, (p) => !p.folded);
        const bbIdx = nextSeat(sbIdx, (p) => !p.folded);
        if (sbIdx !== -1 && bbIdx !== -1) {
          const token = ++G.openingToken;
          runOpeningBlindsSequence(sbIdx, bbIdx, token, false);
          return;
        }
      }

      render();
      if (!G.handOver && G.toAct > 0) scheduleAiIfNeeded();
      return;
    }
    resetMatch(false);
  }

  function adjustSliderByStep(direction) {
    const slider = document.getElementById("bet-slider");
    const betVal = document.getElementById("bet-val");
    const raiseBtn = document.getElementById("btn-bet-raise");
    if (!slider || !betVal || raiseBtn?.disabled) return;

    const minVal = Number(slider.min) || 0;
    const maxVal = Number(slider.max) || minVal;
    const stepVal = Number(slider.step) || 10;
    const curVal = Number(slider.value) || minVal;
    const nextVal = Math.max(minVal, Math.min(maxVal, curVal + direction * stepVal));

    slider.value = String(nextVal);
    betVal.textContent = nextVal.toLocaleString();
  }

  function applyPreset(preset) {
    const me = G.players[0];
    const slider = document.getElementById("bet-slider");
    const betVal = document.getElementById("bet-val");
    const raiseBtn = document.getElementById("btn-bet-raise");
    if (!slider || !betVal || raiseBtn?.disabled) return;

    const maxT = me.streetBet + me.stack;
    const minT = Math.min(maxT, G.currentBet === 0 ? G.bb : (G.currentBet + G.minRaise));
    let target = minT;
    if (preset === "33") target = G.currentBet + Math.round(G.pot * 0.33);
    else if (preset === "50") target = G.currentBet + Math.round(G.pot * 0.5);
    else if (preset === "75") target = G.currentBet + Math.round(G.pot * 0.75);
    else if (preset === "100") target = G.currentBet + G.pot;
    target = Math.max(minT, Math.min(maxT, target));
    slider.value = String(target);
    betVal.textContent = target.toLocaleString();
  }

  function ensureSliderStepButtons() {
    const slider = document.getElementById("bet-slider");
    const parent = slider?.parentElement;
    if (!slider || !parent) return;

    if (!document.getElementById("btn-bet-dec")) {
      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.id = "btn-bet-dec";
      decBtn.className = "preset-btn";
      decBtn.title = "레이즈 감소 (E)";
      decBtn.innerHTML = `-<span class="key-inline">E</span>`;
      parent.insertBefore(decBtn, slider);
    }
    if (!document.getElementById("btn-bet-inc")) {
      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.id = "btn-bet-inc";
      incBtn.className = "preset-btn";
      incBtn.title = "레이즈 증가 (R)";
      incBtn.innerHTML = `+<span class="key-inline">R</span>`;
      parent.insertBefore(incBtn, slider.nextSibling);
    }
  }

  function ensureHandRankingsUi() {
    if (hub.pageType !== "holdem") return;

    const seatsLayer = document.getElementById("seats-layer");
    const tableHost = seatsLayer?.parentElement || document.body;
    if (tableHost !== document.body && getComputedStyle(tableHost).position === "static") {
      tableHost.style.position = "relative";
    }

    if (!document.getElementById("holdem-rankings-style")) {
      const style = document.createElement("style");
      style.id = "holdem-rankings-style";
      style.textContent = `
        #btn-hand-rankings {
          position: absolute;
          right: 6px;
          bottom: 6px;
          z-index: 40;
          padding: 5px 8px;
          border-radius: 7px;
          border: 1px solid rgba(250, 204, 21, 0.45);
          background: rgba(17, 24, 39, 0.92);
          color: #fde047;
          font-size: 11px;
          font-weight: 800;
          line-height: 1.1;
          cursor: pointer;
          backdrop-filter: blur(4px);
        }
        #btn-hand-rankings:hover {
          background: rgba(31, 41, 55, 0.98);
        }
        #modal-hand-rankings {
          position: fixed;
          inset: 0;
          z-index: 60;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.65);
          padding: 16px;
        }
        #modal-hand-rankings.hidden {
          display: none;
        }
        .hr-card {
          width: 100%;
          max-width: 380px;
          max-height: 85vh;
          overflow-y: auto;
          background: #111827;
          border: 1px solid #374151;
          border-radius: 14px;
          padding: 16px;
          color: #f3f4f6;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
        }
        .hr-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }
        .hr-title {
          font-size: 15px;
          font-weight: 900;
          color: #facc15;
        }
        .hr-close {
          background: #1f2937;
          color: #e5e7eb;
          border: 1px solid #374151;
          border-radius: 6px;
          padding: 3px 8px;
          font-size: 12px;
          cursor: pointer;
        }
        .hr-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          padding: 7px 0;
          border-bottom: 1px solid #1f2937;
          font-size: 12px;
        }
        .hr-row:last-child {
          border-bottom: none;
        }
        .hr-name {
          font-weight: 800;
          color: #fff;
          white-space: nowrap;
        }
        .hr-rank {
          color: #9ca3af;
          font-size: 11px;
          margin-right: 4px;
        }
        .hr-desc {
          color: #d1d5db;
          font-size: 11px;
          text-align: right;
        }
        .hr-ex {
          color: #fde047;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11px;
          margin-top: 2px;
          text-align: right;
        }
        .hr-red { color: #f87171; }
      `;
      document.head.appendChild(style);
    }

    let btn = document.getElementById("btn-hand-rankings");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "btn-hand-rankings";
      btn.title = "족보 보기 (H)";
      btn.innerHTML = `족보<span class="key-inline">H</span>`;
    }
    if (btn.parentElement !== tableHost) {
      tableHost.appendChild(btn);
    }

    if (!document.getElementById("modal-hand-rankings")) {
      const modal = document.createElement("div");
      modal.id = "modal-hand-rankings";
      modal.className = "hidden";
      modal.innerHTML = `
        <div class="hr-card" role="dialog" aria-modal="true" aria-label="포커 족보">
          <div class="hr-head">
            <div class="hr-title">텍사스홀덤 족보 (높은 순)</div>
            <button type="button" class="hr-close" id="btn-close-hand-rankings">닫기</button>
          </div>
          <div class="hr-list">
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">1.</span>로티플</div>
              <div><div class="hr-desc">같은 무늬 A·K·Q·J·10</div><div class="hr-ex">A♠ K♠ Q♠ J♠ 10♠</div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">2.</span>스티플</div>
              <div><div class="hr-desc">같은 무늬 연속 5장</div><div class="hr-ex"><span class="hr-red">9♥ 8♥ 7♥ 6♥ 5♥</span></div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">3.</span>포카드</div>
              <div><div class="hr-desc">같은 숫자 4장</div><div class="hr-ex">Q♠ <span class="hr-red">Q♥ Q♦</span> Q♣ 7♠</div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">4.</span>풀하우스</div>
              <div><div class="hr-desc">트리플 + 원페어</div><div class="hr-ex">J♠ <span class="hr-red">J♥</span> J♣ <span class="hr-red">4♦</span> 4♠</div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">5.</span>플러시</div>
              <div><div class="hr-desc">무늬가 같은 5장</div><div class="hr-ex"><span class="hr-red">K♦ J♦ 9♦ 6♦ 2♦</span></div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">6.</span>스트레이트</div>
              <div><div class="hr-desc">연속된 숫자 5장 (A~5 가능)</div><div class="hr-ex">10♠ <span class="hr-red">9♥</span> 8♣ <span class="hr-red">7♦</span> 6♠</div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">7.</span>트리플</div>
              <div><div class="hr-desc">같은 숫자 3장</div><div class="hr-ex">8♠ <span class="hr-red">8♥</span> 8♣ K♠ <span class="hr-red">3♦</span></div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">8.</span>투페어</div>
              <div><div class="hr-desc">같은 숫자 2장 × 2쌍</div><div class="hr-ex">A♠ <span class="hr-red">A♦</span> 5♣ <span class="hr-red">5♥</span> 9♠</div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">9.</span>원페어</div>
              <div><div class="hr-desc">같은 숫자 2장</div><div class="hr-ex">10♠ <span class="hr-red">10♥</span> K♣ <span class="hr-red">7♦</span> 2♠</div></div>
            </div>
            <div class="hr-row">
              <div class="hr-name"><span class="hr-rank">10.</span>하이카드</div>
              <div><div class="hr-desc">위 족보에 해당 없을 때 (높은 카드 순)</div><div class="hr-ex">A♣ <span class="hr-red">Q♦</span> 9♠ <span class="hr-red">6♥</span> 3♣</div></div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const modalEl = document.getElementById("modal-hand-rankings");
    const openBtn = document.getElementById("btn-hand-rankings");
    const closeBtn = document.getElementById("btn-close-hand-rankings");

    if (openBtn && !openBtn.dataset.bound) {
      openBtn.dataset.bound = "1";
      openBtn.addEventListener("click", () => modalEl?.classList.remove("hidden"));
    }
    if (closeBtn && !closeBtn.dataset.bound) {
      closeBtn.dataset.bound = "1";
      closeBtn.addEventListener("click", () => modalEl?.classList.add("hidden"));
    }
    if (modalEl && !modalEl.dataset.bound) {
      modalEl.dataset.bound = "1";
      modalEl.addEventListener("click", (e) => {
        if (e.target === modalEl) modalEl.classList.add("hidden");
      });
    }
  }

  function bindHoldemEvents() {
    if (hub.pageType !== "holdem") return;
    ensureSliderStepButtons();
    ensureHandRankingsUi();
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
    });
    document.getElementById("btn-bet-dec")?.addEventListener("click", () => adjustSliderByStep(-1));
    document.getElementById("btn-bet-inc")?.addEventListener("click", () => adjustSliderByStep(1));
    document.getElementById("bet-slider")?.addEventListener("input", (e) => {
      document.getElementById("bet-val").textContent = Number(e.target.value).toLocaleString();
    });
    document.getElementById("btn-fold")?.addEventListener("click", () => applyAction(0, "fold"));
    document.getElementById("btn-check-call")?.addEventListener("click", () => applyAction(0, "call"));
    document.getElementById("btn-bet-raise")?.addEventListener("click", () => applyAction(0, "raise", Number(document.getElementById("bet-slider").value)));
    document.getElementById("btn-all-in")?.addEventListener("click", () => { const me = G.players[0]; applyAction(0, "raise", me.streetBet + me.stack); });
    document.getElementById("btn-next-hand")?.addEventListener("click", () => startHand(true));
    document.getElementById("btn-skip-match")?.addEventListener("click", () => simulateRemainingMatch());

    window.addEventListener("keydown", (e) => {
      if (hub.pageType !== "holdem") return;

      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const key = e.key.toLowerCase();
      if (key === "h") {
        e.preventDefault();
        document.getElementById("modal-hand-rankings")?.classList.toggle("hidden");
        return;
      }
      if (key === "escape") {
        document.getElementById("modal-hand-rankings")?.classList.add("hidden");
        return;
      }

      const modalOpen = ["modal-forfeit", "modal-help", "modal-stats", "modal-result", "modal-hand-rankings"].some(
        (id) => !document.getElementById(id)?.classList.contains("hidden")
      );
      if (modalOpen) return;

      const canAct = !G.handOver && !G.transitioning && !G.openingAnimating && G.toAct === 0;
      const nextBtn = document.getElementById("btn-next-hand");
      const canNext = G.handOver && nextBtn && nextBtn.style.display !== "none";

      if ((key === "n" || e.code === "Space") && canNext) {
        e.preventDefault();
        startHand(true);
        return;
      }

      if (key === "r" || e.key === "ArrowUp" || e.key === "+") {
        if (!canAct) return;
        e.preventDefault();
        adjustSliderByStep(1);
        return;
      }

      if (key === "e" || e.key === "ArrowDown" || e.key === "-") {
        if (!canAct) return;
        e.preventDefault();
        adjustSliderByStep(-1);
        return;
      }

      if (!canAct) return;

      const presetKeyMap = { "1": "min", "2": "33", "3": "50", "4": "75", "5": "100" };
      if (presetKeyMap[key]) {
        e.preventDefault();
        applyPreset(presetKeyMap[key]);
        return;
      }

      if (key === "a") {
        e.preventDefault();
        applyAction(0, "fold");
      } else if (key === "s") {
        e.preventDefault();
        applyAction(0, "call");
      } else if (key === "d") {
        const raiseBtn = document.getElementById("btn-bet-raise");
        if (raiseBtn?.disabled) return;
        e.preventDefault();
        applyAction(0, "raise", Number(document.getElementById("bet-slider").value));
      } else if (key === "f") {
        const allInBtn = document.getElementById("btn-all-in");
        if (allInBtn?.disabled) return;
        e.preventDefault();
        const me = G.players[0];
        applyAction(0, "raise", me.streetBet + me.stack);
      }
    });
  }

  bindHoldemEvents();

  hub.registerGame("holdem", {
    onUserDataLoaded({ savedGame }) {
      refreshBotStatsCache();
      applySavedState(savedGame);
    },
    applySavedState,
    getSnapshot() {
      return {
        matchId: G.matchId,
        matchSettled: G.matchSettled,
        matchStartedAt: G.matchStartedAt,
        hasActed: G.hasActed,
        handNum: G.handNum,
        blindLevel: G.blindLevel,
        dealerIdx: G.dealerIdx,
        bustOrder: G.bustOrder,
        heroAllInCount: G.heroAllInCount,
        heroAllInStreak: G.heroAllInStreak,
        heroAllInThisHand: G.heroAllInThisHand,
        bestHeroHandName: G.bestHeroHandName,
        bestHeroHandRecord: G.bestHeroHandRecord,
        street: G.street,
        deck: G.deck,
        board: G.board,
        pot: G.pot,
        sidePots: G.sidePots,
        currentBet: G.currentBet,
        minRaise: G.minRaise,
        streetRaiseCount: G.streetRaiseCount,
        lastRaiserId: G.lastRaiserId,
        toAct: G.toAct,
        handOver: G.handOver,
        matchOver: G.matchOver,
        winnerIds: G.winnerIds,
        mainWinnerIds: G.mainWinnerIds,
        sideWinnerIds: G.sideWinnerIds,
        winnerHandText: G.winnerHandText,
        highlightKeys: Array.from(G.highlightKeys),
        status: G.status,
        updatedAt: G.updatedAt,
        players: G.players.map((p) => ({
          id: p.id,
          name: p.name,
          style: p.style,
          stack: p.stack,
          hole: p.hole,
          streetBet: p.streetBet,
          handBet: p.handBet,
          folded: p.folded,
          allIn: p.allIn,
          acted: p.acted,
          actionType: p.actionType,
          lastAction: p.lastAction,
          wonAmount: p.wonAmount,
          bestHandRecord: p.bestHandRecord,
          knockouts: p.knockouts || 0
        }))
      };
    },
    updateLobbyBadge(saved) {
      const badge = document.getElementById("badge-holdem");
      if (!badge) return;
      const isPlaying = Boolean(saved && !saved.matchOver && (saved.hasActed || (saved.handNum || 0) > 1));
      if (isPlaying) {
        badge.textContent = `진행 중 (핸드#${saved.handNum})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-yellow-500/25 text-yellow-300 font-bold mb-1.5";
      } else {
        badge.textContent = "새 판 (9인)";
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    },
    renderAll: render,
    needsForfeit() {
      return !G.matchOver && G.handNum > 0 && !G.matchSettled;
    },
    getForfeitMessage(actionLabel) {
      return `텍사스홀덤 매치가 진행 중입니다. ${actionLabel}하면 현재 매치는 <strong>9위(-3pt)</strong>로 기록됩니다.`;
    },
    async onForfeitConfirmed() {
      await settleMatch(true);
    },
    async startNewGame() {
      resetMatch(true);
    },
    getHelpContent() {
      return {
        title: "텍사스홀덤 규칙 및 포인트",
        html: `
          <p><strong>9인 텍사스홀덤:</strong> 최후의 1인이 남을 때까지 진행하며, <strong>10핸드마다 블라인드 업</strong>이 적용됩니다.</p>
          <p><strong>포인트 배점(참가비 -3 · 상금 지급):</strong> 1위 <strong>+11</strong> · 2위 +5 · 3위 +2 · 4~9위 -3</p>
          <p><strong>단축키:</strong> 1~5 프리셋 · A 폴드 · S 체크/콜 · D 레이즈 · F 올인 · E/↓/- 감소 · R/↑/+ 증가 · H 족보 · N/Space 다음 핸드</p>
          <p><strong>전체 랭킹 연동:</strong> 1위 우승만 전체 승수에 합산되며, 승률에는 포함되지 않습니다.</p>
        `
      };
    }
  });
})();
