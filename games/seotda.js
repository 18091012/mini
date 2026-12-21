(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const POINTS_MAP = hub.SEOTDA_POINTS_MAP || { 1: 3, 2: -1, 3: -1, 4: -1 };
  const ALL_BOTS = ["BOT-1", "BOT-2", "BOT-3", "BOT-4", "BOT-5", "BOT-6", "BOT-7", "BOT-8"];
  const START_STACK = 1000;
  const RAISE_CAP = 2;
  const AI_TURN_DELAY_MS = 820;
  const SEAT_ARROW = { 0: "▼", 1: "◀", 2: "▲", 3: "▶" };
  const HWATU_ASSET_BASE = "./assets/hwatu";
  const HWATU_ASSET_VERSION = "v1";
  const MONTH_COLORS = {
    1: "#1f6f43", 2: "#b91c1c", 3: "#e11d48", 4: "#5b21b6", 5: "#15803d",
    6: "#be123c", 7: "#991b1b", 8: "#d97706", 9: "#ca8a04", 10: "#c2410c"
  };

  let aiTimerId = null;
  let bound = false;

  const S = {
    matchId: "",
    matchSettled: false,
    matchStartedAt: 0,
    hasActed: false,
    handNum: 0,
    leadSeat: 0,
    ante: 20,
    carryPot: 0,
    stage: 1, // 1: 1장 배팅, 2: 2장째 배팅, 3: 핸드 종료, 4: 세션 종료
    deck: [],
    pot: 0,
    currentBet: 0,
    raiseCount: 0,
    toAct: 0,
    lastActorId: -1,
    lastBetKind: "",
    winnerIds: [],
    bustOrder: [],
    placements: [],
    status: "",
    updatedAt: 0,
    players: [],
    heroIntel: { hands: 0, opens: 0, raises: 0, calls: 0, folds: 0 }
  };

  function clearTimer() {
    if (aiTimerId !== null) {
      clearTimeout(aiTimerId);
      aiTimerId = null;
    }
  }

  function createDeck() {
    const deck = [];
    for (let m = 1; m <= 10; m++) {
      const aKind = (m === 1 || m === 3 || m === 8) ? "광" : "열";
      const bKind = (m === 8) ? "피" : "띠";
      deck.push({ month: m, slot: "a", kind: aKind });
      deck.push({ month: m, slot: "b", kind: bKind });
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  // 추후 3장 섯다 확장 시 이 평가기/라운드 규칙만 분리 확장
  function evalHand(tiles) {
    if (!tiles || tiles.length < 2) {
      return { type: "partial", score: tiles?.[0]?.month || 0, name: `${tiles?.[0]?.month || 0}월` };
    }
    const [a, b] = tiles;
    const ms = [a.month, b.month].sort((x, y) => x - y);
    const pairKey = ms.join(",");
    if (a.kind === "광" && b.kind === "광") {
      if (pairKey === "3,8") return { type: "gwang", score: 4038, name: "38광땡" };
      if (pairKey === "1,3") return { type: "gwang", score: 4013, name: "13광땡" };
      if (pairKey === "1,8") return { type: "gwang", score: 4018, name: "18광땡" };
      return { type: "gwang", score: 4000, name: "광땡" };
    }
    if (pairKey === "3,7") return { type: "ttangjabi", score: 1000, name: "땡잡이" };
    if (pairKey === "4,7") return { type: "eosa", score: 1000, name: "암행어사" };
    if (pairKey === "4,9") {
      const hasGwang = a.kind === "광" || b.kind === "광";
      return { type: hasGwang ? "meong_gusa" : "gusa", score: hasGwang ? 1550 : 1500, name: hasGwang ? "멍텅구리구사" : "구사" };
    }
    if (a.month === b.month) {
      return { type: "ttang", score: a.month === 10 ? 3010 : 3000 + a.month, name: a.month === 10 ? "장땡" : `${a.month}땡` };
    }
    const jokbo = {
      "1,2": [2009, "알리"],
      "1,4": [2008, "독사"],
      "1,9": [2007, "구삥"],
      "1,10": [2006, "장삥"],
      "4,10": [2005, "장사"],
      "4,6": [2004, "세륙"]
    };
    if (jokbo[pairKey]) return { type: "pair", score: jokbo[pairKey][0], name: jokbo[pairKey][1] };
    const k = (a.month + b.month) % 10;
    return { type: "kkeut", score: 1000 + k, name: k === 9 ? "갑오" : k === 0 ? "망통" : `${k}끗` };
  }

  function pickBots() {
    const pool = [...ALL_BOTS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 3);
  }

  function nextAliveSeat(from) {
    for (let s = 1; s <= 4; s++) {
      const idx = (from + s) % 4;
      if (S.players[idx]?.stack > 0) return idx;
    }
    return 0;
  }

  function recordBusts(killerIds = []) {
    const newlyBusted = [];
    for (const p of S.players) {
      if (p.stack <= 0 && !S.bustOrder.includes(p.id)) {
        S.bustOrder.push(p.id);
        newlyBusted.push(p);
      }
    }
    if (newlyBusted.length > 0 && killerIds.length > 0) {
      for (const kid of [...new Set(killerIds)]) {
        const killer = S.players[kid];
        if (!killer) continue;
        for (const busted of newlyBusted) {
          if (busted.id !== killer.id) killer.knockouts = (killer.knockouts || 0) + 1;
        }
      }
    }
  }

  function initSeatsDom() {
    for (const p of S.players) {
      const el = document.getElementById(`seat-${p.id}`);
      if (!el) continue;
      el.innerHTML = `
        <div class="win-badge" style="display:none;">WIN</div>
        <div class="seat-head">
          <span class="seat-name"></span>
          <span class="seat-stack"></span>
        </div>
        <div class="seat-meta"></div>
        <div class="tiles" data-sig=""></div>
        <div class="bet-chip"></div>
      `;
    }
  }

  function setupBetRound(stageNum, label) {
    S.stage = stageNum;
    S.currentBet = 0;
    S.raiseCount = 0;
    for (const p of S.players) {
      p.streetBet = 0;
      p.acted = p.folded || p.stack <= 0;
    }
    const start = (!S.players[S.leadSeat].folded && S.players[S.leadSeat].stack > 0)
      ? S.leadSeat
      : findNextActor(S.leadSeat);
    S.toAct = start;
    S.status = start === -1 ? "쇼다운" : `${label} · ${SEAT_ARROW[start]} ${S.players[start].name} 선`;
  }

  function startSession(shouldPersist = true) {
    clearTimer();
    S.matchId = `sd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    S.matchSettled = false;
    S.matchStartedAt = Date.now();
    S.hasActed = false;
    S.handNum = 0;
    S.leadSeat = 0;
    S.ante = 20;
    S.carryPot = 0;
    S.stage = 1;
    S.lastActorId = -1;
    S.lastBetKind = "";
    S.bustOrder = [];
    S.placements = [];
    S.heroIntel = { hands: 0, opens: 0, raises: 0, calls: 0, folds: 0 };
    S.players = ["YOU", ...pickBots()].map((name, id) => ({
      id,
      name,
      isBot: id !== 0,
      stack: START_STACK,
      tiles: [],
      streetBet: 0,
      folded: false,
      acted: false,
      lastAction: "대기",
      knockouts: 0
    }));
    S.updatedAt = Date.now();
    initSeatsDom();
    startHand(shouldPersist);
  }

  function startHand(shouldPersist = true) {
    clearTimer();
    recordBusts();
    if (S.matchSettled) return;
    if (S.players[0].stack <= 0 || S.players.filter((p) => p.stack > 0).length <= 1) {
      return finishSession(false);
    }
    S.handNum += 1;
    if (S.handNum > 1) S.leadSeat = nextAliveSeat(S.leadSeat);
    S.ante = [20, 40, 60, 100, 150][Math.min(4, Math.floor((S.handNum - 1) / 5))];
    S.deck = createDeck();
    S.pot = S.carryPot;
    S.carryPot = 0;
    S.winnerIds = [];
    S.lastActorId = -1;
    S.lastBetKind = "";
    S.heroIntel.hands += 1;
    S.updatedAt = Date.now();

    for (const p of S.players) {
      p.tiles = [];
      p.streetBet = 0;
      p.acted = false;
      if (p.stack <= 0) {
        p.folded = true;
        p.lastAction = "탈락";
        continue;
      }
      p.folded = false;
      const antePay = Math.min(p.stack, S.ante);
      p.stack -= antePay;
      S.pot += antePay;
      p.lastAction = `앤티 ${antePay}`;
      p.tiles.push(S.deck.pop());
    }
    setupBetRound(1, "1장 배팅");
    render();
    if (shouldPersist) hub.persistActiveBundle();
    maybeBot();
  }

  function dealSecondAndBet() {
    for (const p of S.players) {
      if (!p.folded && p.stack > 0) p.tiles.push(S.deck.pop());
    }
    setupBetRound(2, "2장째 배팅");
    S.updatedAt = Date.now();
    render();
    hub.persistActiveBundle();
    maybeBot();
  }

  function findNextActor(fromId) {
    const start = fromId === -1 ? (S.leadSeat + 3) % 4 : fromId;
    for (let s = 1; s <= 4; s++) {
      const idx = (start + s) % 4;
      const p = S.players[idx];
      if (!p.folded && p.stack > 0 && (!p.acted || p.streetBet < S.currentBet)) return idx;
    }
    return -1;
  }

  function applyAction(id, kind) {
    if ((S.stage !== 1 && S.stage !== 2) || S.toAct !== id || S.matchSettled) return;
    if (id === 0) S.hasActed = true;
    const p = S.players[id];
    const toCall = Math.max(0, S.currentBet - p.streetBet);
    S.lastActorId = id;
    S.lastBetKind = kind;
    S.updatedAt = Date.now();

    if (kind === "die") {
      p.folded = true;
      p.acted = true;
      p.lastAction = "다이";
      if (id === 0) S.heroIntel.folds += 1;
    } else if (kind === "call") {
      const pay = Math.min(p.stack, toCall);
      p.stack -= pay;
      p.streetBet += pay;
      S.pot += pay;
      p.acted = true;
      p.lastAction = toCall === 0 ? "체크" : (p.stack === 0 ? `올인 ${pay}` : `콜 ${pay}`);
      if (id === 0 && toCall > 0) S.heroIntel.calls += 1;
    } else {
      if (S.raiseCount >= RAISE_CAP || p.stack <= toCall) return applyAction(id, "call");
      const add = Math.max(S.ante, Math.round(S.pot * (kind === "half" ? 0.5 : 0.25)));
      const target = Math.min(S.currentBet + add, p.streetBet + p.stack);
      const pay = Math.max(0, target - p.streetBet);
      if (pay <= 0) return applyAction(id, "call");
      const wasOpen = S.currentBet === 0;
      p.stack -= pay;
      p.streetBet = target;
      S.pot += pay;
      S.currentBet = target;
      S.raiseCount += 1;
      p.acted = true;
      p.lastAction = `${kind === "half" ? "하프" : "쿼터"} ${pay}`;
      for (const o of S.players) {
        if (o.id !== id && !o.folded && o.stack > 0) o.acted = false;
      }
      if (id === 0) {
        if (wasOpen) S.heroIntel.opens += 1;
        else S.heroIntel.raises += 1;
      }
    }

    const alive = S.players.filter((x) => !x.folded);
    if (alive.length === 1) {
      const wid = alive[0].id;
      return awardPot([wid], `${SEAT_ARROW[wid]} ${alive[0].name} 다이 승리`);
    }
    const next = findNextActor(id);
    if (next !== -1) {
      S.toAct = next;
      S.status = `${S.stage}장째 · ${SEAT_ARROW[next]} ${S.players[next].name}`;
      render();
      hub.persistActiveBundle();
      return maybeBot();
    }
    if (S.stage === 1) dealSecondAndBet();
    else showdown();
  }

  function maybeBot() {
    clearTimer();
    if (hub.pageType !== "seotda" || S.matchSettled) return;
    if ((S.stage === 1 || S.stage === 2) && S.toAct !== -1 && S.players[S.toAct]?.isBot) {
      const actorId = S.toAct;
      aiTimerId = setTimeout(() => {
        aiTimerId = null;
        if (hub.pageType !== "seotda" || S.matchSettled || S.toAct !== actorId) return;
        botTurn(actorId);
      }, AI_TURN_DELAY_MS);
    }
  }

  function getTableRead() {
    const h = S.heroIntel;
    const decisions = Math.max(1, h.opens + h.raises + h.calls + h.folds);
    return {
      ready: h.hands >= 2 || decisions >= 4,
      aggroRate: (h.opens + h.raises) / decisions,
      foldRate: h.folds / decisions,
      callRate: h.calls / decisions
    };
  }

  function botTurn(id) {
    const p = S.players[id];
    if (!p || p.folded || p.stack <= 0) return;
    const toCall = Math.max(0, S.currentBet - p.streetBet);
    const potOdds = toCall / Math.max(1, S.pot + toCall);
    const read = getTableRead();
    let kind = "call";

    if (S.stage === 1) {
      if (toCall === 0) {
        const bluffChance = read.ready ? (read.foldRate > 0.45 ? 0.28 : 0.12) : 0.08;
        kind = S.raiseCount < RAISE_CAP && Math.random() < bluffChance ? "quarter" : "call";
      } else {
        const pressure = toCall / Math.max(1, S.ante);
        let foldChance = pressure >= 4 ? 0.72 : pressure >= 2.5 ? 0.48 : 0.22;
        if (read.ready && read.aggroRate > 0.45) foldChance -= 0.15;
        if (read.ready && read.callRate < 0.2) foldChance += 0.1;
        kind = Math.random() < Math.max(0.08, Math.min(0.88, foldChance)) ? "die" : "call";
      }
    } else {
      const ev = evalHand(p.tiles);
      if (ev.score >= 2005) {
        kind = S.raiseCount < RAISE_CAP && Math.random() < (read.ready && read.callRate > 0.35 ? 0.78 : 0.6) ? "half" : "call";
      } else if (ev.score >= 1007) {
        if (toCall === 0) kind = S.raiseCount < RAISE_CAP && Math.random() < (read.ready && read.foldRate > 0.4 ? 0.35 : 0.18) ? "quarter" : "call";
        else if (potOdds > 0.38 && !(read.ready && read.aggroRate > 0.5)) kind = Math.random() < 0.55 ? "die" : "call";
      } else if (toCall === 0) {
        kind = S.raiseCount < RAISE_CAP && Math.random() < (read.ready && read.foldRate > 0.5 ? 0.24 : 0.08) ? "quarter" : "call";
      } else {
        kind = Math.random() < (read.ready && read.aggroRate > 0.55 && potOdds < 0.25 ? 0.55 : 0.8) ? "die" : "call";
      }
    }
    applyAction(id, kind);
  }

  function showdown() {
    const contenders = S.players.filter((x) => !x.folded);
    const evals = contenders.map((p) => ({ p, ev: evalHand(p.tiles) }));
    const hasHighHand = evals.some((x) => x.ev.type === "gwang" || x.ev.type === "ttang" || x.ev.score >= 2009);
    const gusaEntry = evals.find((x) => x.ev.type === "gusa" || x.ev.type === "meong_gusa");
    if (gusaEntry && !hasHighHand) {
      S.carryPot = S.pot;
      S.pot = 0;
      S.winnerIds = [];
      S.stage = 3;
      S.status = `${SEAT_ARROW[gusaEntry.p.id]} ${gusaEntry.p.name} ${gusaEntry.ev.name} → 재경기`;
      render();
      hub.persistActiveBundle();
      return;
    }
    const hasGwangTtang = evals.some((x) => x.ev.type === "gwang");
    const has38 = evals.some((x) => x.ev.name === "38광땡");
    const hasNormalTtang = evals.some((x) => x.ev.type === "ttang" && x.ev.score < 3010);
    for (const item of evals) {
      if (item.ev.type === "eosa" && hasGwangTtang && !has38) item.ev = { ...item.ev, score: 5000, name: "암행어사" };
      if (item.ev.type === "ttangjabi" && hasNormalTtang) item.ev = { ...item.ev, score: 3099, name: "땡잡이" };
    }
    let best = -1;
    let winners = [];
    let label = "";
    for (const { p, ev } of evals) {
      if (ev.score > best) {
        best = ev.score;
        winners = [p.id];
        label = ev.name;
      } else if (ev.score === best) {
        winners.push(p.id);
      }
    }
    awardPot(winners, `${winners.map((id) => `${SEAT_ARROW[id]} ${S.players[id].name}`).join(", ")} ${label} 승리`);
  }

  function awardPot(winnerIds, text) {
    const share = Math.floor(S.pot / winnerIds.length);
    let rem = S.pot - share * winnerIds.length;
    for (const id of winnerIds) S.players[id].stack += share + (rem-- > 0 ? 1 : 0);
    S.pot = 0;
    S.winnerIds = winnerIds;
    S.stage = 3;
    S.status = text;
    S.updatedAt = Date.now();
    recordBusts(winnerIds);
    render();
    if (S.players[0].stack <= 0 || S.players.filter((p) => p.stack > 0).length <= 1) {
      return finishSession(false);
    }
    hub.persistActiveBundle();
  }

  function computePlacements(forfeitHero = false) {
    if (forfeitHero) {
      const others = S.players.filter((p) => p.id !== 0).sort((a, b) => b.stack - a.stack);
      const out = others.map((p, idx) => ({
        id: p.id,
        name: p.name,
        placement: idx + 1,
        points: POINTS_MAP[idx + 1] ?? -1
      }));
      out.push({ id: 0, name: "YOU", placement: 4, points: POINTS_MAP[4] ?? -1 });
      return out;
    }
    const alive = S.players.filter((p) => p.stack > 0).sort((a, b) => b.stack - a.stack);
    const busted = [...S.bustOrder].reverse().map((id) => S.players[id]);
    const ordered = [...alive, ...busted];
    const seen = new Set();
    const out = [];
    for (const p of ordered) {
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      const pl = out.length + 1;
      out.push({ id: p.id, name: p.name, placement: pl, points: POINTS_MAP[pl] ?? -1 });
    }
    return out;
  }

  function openResultModal(heroEntry) {
    const placement = heroEntry?.placement ?? 4;
    const pt = heroEntry?.points ?? (POINTS_MAP[placement] ?? -1);
    const records = typeof hub.getUserRecordsByType === "function"
      ? hub.getUserRecordsByType("seotda")
      : [];
    const totalPts = records.reduce((acc, r) => acc + (POINTS_MAP[Number(r.placement)] ?? -1), 0);

    const emojiEl = document.getElementById("result-emoji");
    const titleEl = document.getElementById("result-title");
    const subEl = document.getElementById("result-subtitle");
    const c1 = document.getElementById("res-col1");
    const c2 = document.getElementById("res-col2");
    const c3 = document.getElementById("res-col3");
    if (!emojiEl || !titleEl || !subEl || !c1 || !c2 || !c3) return;

    emojiEl.textContent = placement === 1 ? "🏆" : placement === 2 ? "🥈" : "花";
    titleEl.textContent = placement === 1 ? "섯다 세션 우승!" : `세션 종료 (${placement}위)`;
    subEl.textContent = `총 ${S.handNum}핸드 진행 · +3 / -1 정산 완료`;
    c1.textContent = `${placement}위`;
    c2.textContent = `${pt >= 0 ? "+" : ""}${pt}pt`;
    c3.textContent = `${totalPts >= 0 ? "+" : ""}${totalPts}pt`;
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function finishSession(forfeitHero = false) {
    if (S.matchSettled) return;
    clearTimer();
    S.matchSettled = true;
    S.stage = 4;
    S.hasActed = false;
    S.updatedAt = Date.now();

    S.placements = computePlacements(forfeitHero);
    const heroEntry = S.placements.find((x) => x.id === 0) || { id: 0, name: "YOU", placement: 4, points: -1 };
    const elapsedSec = S.matchStartedAt > 0 ? Math.max(1, Math.round((Date.now() - S.matchStartedAt) / 1000)) : 0;

    await hub.insertRecordToSupabase({
      game_type: "seotda",
      mode: "4p",
      target_word: "",
      attempts: S.handNum,
      placement: heroEntry.placement,
      is_win: heroEntry.placement === 1,
      clear_seconds: elapsedSec,
      knockouts: Number(S.players[0]?.knockouts) || 0
    });

    const botResults = S.placements
      .filter((x) => x.id !== 0)
      .map((x) => ({
        bot_id: x.name,
        placement: x.placement,
        is_win: x.placement === 1,
        points: x.points,
        best_hand: "",
        knockouts: Number(S.players[x.id]?.knockouts) || 0
      }));

    if (typeof hub.recordBotResults === "function") {
      await hub.recordBotResults("seotda", botResults);
    }

    S.status = `세션 종료 · ▼ YOU ${heroEntry.placement}위 (${heroEntry.points >= 0 ? "+" : ""}${heroEntry.points}pt)`;
    hub.showToast(`세션 종료! ${heroEntry.placement}위 (${heroEntry.points >= 0 ? "+" : ""}${heroEntry.points}pt)`, 3000);
    await hub.persistActiveBundle();
    render();
    if (!forfeitHero) {
      setTimeout(() => openResultModal(heroEntry), 250);
    }
  }

  function renderCard(tile, hidden, mini = false, animCls = "", revealDelayMs = 0) {
    const el = document.createElement("div");
    const cls = animCls ? ` ${animCls}` : "";
    el.className = `hwatu${mini ? " mini" : ""}${hidden ? " back" : cls}`;
    if (revealDelayMs && animCls === "reveal") el.style.animationDelay = `${revealDelayMs}ms`;
    if (hidden) return el;

    const img = document.createElement("img");
    img.src = `${HWATU_ASSET_BASE}/${tile.month}${tile.slot || "a"}.png?v=${HWATU_ASSET_VERSION}`;
    img.alt = `${tile.month}월 ${tile.kind}`;
    img.loading = "eager";
    img.addEventListener("error", () => {
      if (img.dataset.fallbackApplied) return;
      img.dataset.fallbackApplied = "1";
      const col = MONTH_COLORS[tile.month] || "#1f2937";
      const kindCol = tile.kind === "광" ? "#dc2626" : "#111827";
      el.innerHTML = `<svg viewBox="0 0 52 76"><rect x="3" y="3" width="46" height="70" rx="5" fill="none" stroke="#18181b" stroke-width="1.2" opacity="0.35"/><rect x="9" y="21" width="34" height="30" rx="6" fill="${col}" opacity="0.16"/><circle cx="26" cy="36" r="11" fill="${col}"/><text x="10" y="16" font-size="12" font-weight="900" fill="${kindCol}">${tile.month}</text><text x="26" y="65" text-anchor="middle" font-size="11" font-weight="900" fill="#18181b">${tile.kind}</text></svg>`;
    });
    el.appendChild(img);
    return el;
  }

  function buildJokboModal() {
    const rows = [
      { name: "38광땡", sub: "3월·8월 광", cards: [{ month: 3, slot: "a", kind: "광" }, { month: 8, slot: "a", kind: "광" }] },
      {
        name: "13광땡 / 18광땡",
        sub: "1월·3월 또는 1월·8월 광",
        cards: [
          { month: 1, slot: "a", kind: "광" },
          { month: 3, slot: "a", kind: "광" },
          { month: 1, slot: "a", kind: "광" },
          { month: 8, slot: "a", kind: "광" }
        ]
      },
      { name: "장땡", sub: "10월 쌍패", cards: [{ month: 10, slot: "a", kind: "열" }, { month: 10, slot: "b", kind: "띠" }] },
      { name: "1~9땡", sub: "동월 쌍패", cards: [{ month: 9, slot: "a", kind: "열" }, { month: 9, slot: "b", kind: "띠" }] },
      { name: "47암행어사", sub: "4월·7월 (13/18광땡 격파)", cards: [{ month: 4, slot: "b", kind: "띠" }, { month: 7, slot: "b", kind: "띠" }] },
      { name: "37땡잡이", sub: "3월·7월 (1~9땡 격파)", cards: [{ month: 3, slot: "a", kind: "광" }, { month: 7, slot: "b", kind: "띠" }] },
      { name: "알리", sub: "1월 + 2월", cards: [{ month: 1, slot: "a", kind: "광" }, { month: 2, slot: "b", kind: "띠" }] },
      { name: "독사", sub: "1월 + 4월", cards: [{ month: 1, slot: "a", kind: "광" }, { month: 4, slot: "b", kind: "띠" }] },
      { name: "구삥", sub: "9월 + 1월", cards: [{ month: 9, slot: "b", kind: "띠" }, { month: 1, slot: "a", kind: "광" }] },
      { name: "장삥", sub: "10월 + 1월", cards: [{ month: 10, slot: "a", kind: "열" }, { month: 1, slot: "a", kind: "광" }] },
      { name: "장사", sub: "10월 + 4월", cards: [{ month: 10, slot: "a", kind: "열" }, { month: 4, slot: "b", kind: "띠" }] },
      { name: "세륙", sub: "4월 + 6월", cards: [{ month: 4, slot: "b", kind: "띠" }, { month: 6, slot: "b", kind: "띠" }] },
      { name: "멍텅구리구사", sub: "9월 + 4월 (광 포함 · 재경기)", cards: [{ month: 9, slot: "b", kind: "띠" }, { month: 4, slot: "a", kind: "열" }] },
      { name: "구사", sub: "9월 + 4월 (알리 미만 시 · 재경기)", cards: [{ month: 9, slot: "b", kind: "띠" }, { month: 4, slot: "b", kind: "띠" }] },
      { name: "갑오 / 끗 / 망통", sub: "합의 끝자리 9 → 1 → 0", cards: [{ month: 5, slot: "b", kind: "띠" }, { month: 4, slot: "b", kind: "띠" }] }
    ];
    const host = document.getElementById("jokbo-list");
    if (!host) return;
    host.innerHTML = "";
    for (const r of rows) {
      const row = document.createElement("div");
      row.className = "jokbo-row";
      const info = document.createElement("div");
      info.innerHTML = `<div class="font-extrabold">${r.name}</div><div class="text-xs text-zinc-400">${r.sub}</div>`;
      const cards = document.createElement("div");
      cards.className = "jokbo-cards";
      for (const c of r.cards) cards.appendChild(renderCard(c, false, true));
      row.append(info, cards);
      host.appendChild(row);
    }
  }

  function render() {
    if (hub.pageType !== "seotda" || !S.players.length) return;
    document.getElementById("pot-val").textContent = S.pot.toLocaleString();
    const statusEl = document.getElementById("status-msg");
    statusEl.textContent = S.status;
    statusEl.className = "status-msg" + (S.status.includes("승리") ? " win" : S.status.includes("재경기") ? " redraw" : "");

    const carryText = S.carryPot > 0 ? ` · 이월 ${S.carryPot}` : "";
    document.getElementById("round-label").textContent = `HAND ${S.handNum} · ${S.stage <= 2 ? `${S.stage}장째` : "종료"} · 앤티 ${S.ante}${carryText}`;

    const isShowdown = S.stage === 3 || S.stage === 4;
    for (const p of S.players) {
      const el = document.getElementById(`seat-${p.id}`);
      if (!el) continue;
      const pos = p.id === 0 ? "seat-bottom-pos" : p.id === 1 ? "seat-left-pos" : p.id === 2 ? "seat-top-pos" : "seat-right-pos";
      const botCls = p.isBot ? " seat-bot" : "";
      const isTurn = (S.stage === 1 || S.stage === 2) && S.toAct === p.id;
      const isWin = isShowdown && S.winnerIds.includes(p.id);
      const isActorBet = S.lastActorId === p.id && (S.lastBetKind === "half" || S.lastBetKind === "quarter" || S.lastBetKind === "call");
      el.className = `seat${botCls} ${pos}${isTurn ? " active" : ""}${isWin ? " winner" : ""}${p.folded ? " folded" : ""}${p.stack <= 0 ? " bust" : ""}`;

      const winBadge = el.querySelector(".win-badge");
      if (winBadge) winBadge.style.display = isWin ? "block" : "none";
      const nameEl = el.querySelector(".seat-name");
      if (nameEl) nameEl.innerHTML = `${SEAT_ARROW[p.id]} ${p.name}${S.leadSeat === p.id ? '<span class="lead-tag">선</span>' : ""}`;
      const stackEl = el.querySelector(".seat-stack");
      if (stackEl) stackEl.textContent = p.stack.toLocaleString();

      const openAll = !p.isBot || isShowdown;
      const evName = openAll && !p.folded && p.tiles.length === 2 ? evalHand(p.tiles).name : "";
      const metaEl = el.querySelector(".seat-meta");
      if (metaEl) {
        metaEl.innerHTML = evName
          ? `<span class="seat-action">${p.lastAction}</span><span class="seat-jokbo">${evName}</span>`
          : `<span class="seat-action">${p.lastAction}</span>`;
      }

      const chip = el.querySelector(".bet-chip");
      if (chip) {
        chip.textContent = `BET ${p.streetBet.toLocaleString()}`;
        chip.className = `bet-chip${p.streetBet > 0 ? " show" : ""}`;
        if (isActorBet) {
          chip.classList.remove("pop");
          void chip.offsetWidth;
          chip.classList.add("pop");
        }
      }

      const box = el.querySelector(".tiles");
      if (box) {
        const tileKey = `${S.handNum}|${p.folded ? 1 : 0}|${openAll ? 1 : 0}|` + p.tiles.map((t) => `${t.month}${t.slot || "a"}${t.kind}`).join(",");
        if (box.dataset.sig !== tileKey) {
          box.dataset.sig = tileKey;
          box.innerHTML = "";
          p.tiles.forEach((t, i) => {
            const hide = p.folded || !openAll;
            const cls = isShowdown && p.isBot && !p.folded ? "reveal" : "deal";
            const delay = isShowdown && p.isBot && !p.folded ? (p.id * 90 + i * 60) : 0;
            box.appendChild(renderCard(t, hide, false, cls, delay));
          });
        } else if (isActorBet) {
          box.querySelectorAll(".hwatu").forEach((card) => {
            card.classList.remove("card-bet-pop");
            void card.offsetWidth;
            card.classList.add("card-bet-pop");
          });
        }
      }
    }
    S.lastActorId = -1;
    S.lastBetKind = "";

    const heroAlive = (S.players[0]?.stack || 0) > 0;
    const canAct = heroAlive && (S.stage === 1 || S.stage === 2) && S.toAct === 0 && !S.matchSettled;
    document.getElementById("btn-die").disabled = !canAct;
    document.getElementById("btn-call").disabled = !canAct;
    document.getElementById("btn-quarter").disabled = !canAct || S.raiseCount >= RAISE_CAP;
    document.getElementById("btn-half").disabled = !canAct || S.raiseCount >= RAISE_CAP;
    const toCall = Math.max(0, S.currentBet - (S.players[0]?.streetBet || 0));
    document.getElementById("btn-call").textContent = toCall === 0 ? "체크" : `콜 ${toCall}`;

    document.getElementById("btn-next-hand").style.display = (heroAlive && S.stage === 3 && !S.matchSettled) ? "inline-block" : "none";
    document.getElementById("btn-open-result").style.display = S.stage === 4 ? "inline-block" : "none";
  }

  function applySavedState(saved) {
    if (saved && Array.isArray(saved.players) && saved.players.length === 4 && !saved.matchSettled && saved.handNum > 0) {
      clearTimer();
      S.matchId = saved.matchId || "";
      S.matchSettled = false;
      S.matchStartedAt = saved.matchStartedAt || Date.now();
      S.hasActed = Boolean(saved.hasActed);
      S.handNum = saved.handNum || 0;
      S.leadSeat = saved.leadSeat || 0;
      S.ante = saved.ante || 20;
      S.carryPot = saved.carryPot || 0;
      S.stage = saved.stage || 1;
      S.deck = Array.isArray(saved.deck) ? saved.deck : createDeck();
      S.pot = Number(saved.pot) || 0;
      S.currentBet = Number(saved.currentBet) || 0;
      S.raiseCount = Number(saved.raiseCount) || 0;
      S.toAct = typeof saved.toAct === "number" ? saved.toAct : 0;
      S.lastActorId = -1;
      S.lastBetKind = "";
      S.winnerIds = Array.isArray(saved.winnerIds) ? saved.winnerIds : [];
      S.bustOrder = Array.isArray(saved.bustOrder) ? saved.bustOrder : [];
      S.placements = Array.isArray(saved.placements) ? saved.placements : [];
      S.status = saved.status || `HAND ${S.handNum} 복원됨`;
      S.updatedAt = saved.updatedAt || Date.now();
      S.heroIntel = Object.assign({ hands: 0, opens: 0, raises: 0, calls: 0, folds: 0 }, saved.heroIntel || {});
      S.players = saved.players.map((p, id) => ({
        id,
        name: p.name || (id === 0 ? "YOU" : `BOT-${id}`),
        isBot: id !== 0,
        stack: typeof p.stack === "number" ? p.stack : START_STACK,
        tiles: Array.isArray(p.tiles) ? p.tiles : [],
        streetBet: Number(p.streetBet) || 0,
        folded: Boolean(p.folded),
        acted: Boolean(p.acted),
        lastAction: p.lastAction || "대기",
        knockouts: Number(p.knockouts) || 0
      }));
      initSeatsDom();
      render();
      maybeBot();
      return;
    }
    startSession(false);
  }

  function bindSeotdaEvents() {
    if (hub.pageType !== "seotda" || bound) return;
    bound = true;
    buildJokboModal();

    document.getElementById("btn-next-hand")?.addEventListener("click", () => startHand(true));
    document.getElementById("btn-open-result")?.addEventListener("click", () => {
      const heroEntry = S.placements.find((x) => x.id === 0) || { id: 0, name: "YOU", placement: 4, points: -1 };
      openResultModal(heroEntry);
    });
    document.getElementById("btn-die")?.addEventListener("click", () => applyAction(0, "die"));
    document.getElementById("btn-call")?.addEventListener("click", () => applyAction(0, "call"));
    document.getElementById("btn-quarter")?.addEventListener("click", () => applyAction(0, "quarter"));
    document.getElementById("btn-half")?.addEventListener("click", () => applyAction(0, "half"));

    const rankM = document.getElementById("modal-rankings");
    document.getElementById("btn-rankings")?.addEventListener("click", () => rankM?.classList.remove("hidden"));
    document.getElementById("btn-close-rankings")?.addEventListener("click", () => rankM?.classList.add("hidden"));
    rankM?.addEventListener("click", (e) => {
      if (e.target === rankM) rankM.classList.add("hidden");
    });

    window.addEventListener("keydown", (e) => {
      if (hub.pageType !== "seotda") return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key.toLowerCase() === "h") {
        e.preventDefault();
        rankM?.classList.toggle("hidden");
      } else if (e.key === "Escape") {
        rankM?.classList.add("hidden");
      }
    });
  }

  bindSeotdaEvents();

  hub.registerGame("seotda", {
    onUserDataLoaded({ savedGame }) {
      applySavedState(savedGame);
    },
    applySavedState,
    onBeforeSignOut() {
      clearTimer();
    },
    getSnapshot() {
      return {
        matchId: S.matchId,
        matchSettled: S.matchSettled,
        matchStartedAt: S.matchStartedAt,
        hasActed: S.hasActed,
        handNum: S.handNum,
        leadSeat: S.leadSeat,
        ante: S.ante,
        carryPot: S.carryPot,
        stage: S.stage,
        deck: S.deck,
        pot: S.pot,
        currentBet: S.currentBet,
        raiseCount: S.raiseCount,
        toAct: S.toAct,
        winnerIds: S.winnerIds,
        bustOrder: S.bustOrder,
        placements: S.placements,
        status: S.status,
        updatedAt: S.updatedAt,
        heroIntel: S.heroIntel,
        players: S.players.map((p) => ({
          id: p.id,
          name: p.name,
          isBot: p.isBot,
          stack: p.stack,
          tiles: p.tiles,
          streetBet: p.streetBet,
          folded: p.folded,
          acted: p.acted,
          lastAction: p.lastAction,
          knockouts: p.knockouts || 0
        }))
      };
    },
    updateLobbyBadge(saved) {
      const badge = document.getElementById("badge-seotda");
      if (!badge) return;
      const isPlaying = Boolean(saved && !saved.matchSettled && (saved.hasActed || (saved.handNum || 0) > 1));
      if (isPlaying) {
        badge.textContent = `진행 중 (핸드#${saved.handNum})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-lime-500/25 text-lime-300 font-bold mb-1.5";
      } else {
        badge.textContent = "새 판 (2장)";
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    },
    renderAll: render,
    needsForfeit() {
      return !S.matchSettled && S.handNum > 0 && S.hasActed;
    },
    getForfeitMessage(actionLabel) {
      return `섯다 세션이 진행 중입니다. ${actionLabel}하면 현재 세션은 <strong>4위(-1pt)</strong>로 기록됩니다.`;
    },
    async onForfeitConfirmed() {
      await finishSession(true);
    },
    async startNewGame() {
      startSession(true);
    },
    getHelpContent() {
      return {
        title: "섯다 규칙 및 포인트",
        html: `
          <p><strong>4인 섯다:</strong> 1인(YOU) vs 봇 3명 대전이며, 한 라운드 레이즈 상한은 2회입니다.</p>
          <p><strong>포인트 배점:</strong> 1위 <strong>+3</strong> · 2위 -1 · 3위 -1 · 4위(중도 이탈 포함) -1</p>
          <p><strong>단축키:</strong> H 족보 모달 · Esc 닫기</p>
        `
      };
    }
  });
})();
