(function () {
  const HUB = window.GameHub;
  if (!HUB) return;

  const CR_DIFF = {
    easy:   { label: "6×6",   size: 6,  fontCls: "text-xl sm:text-2xl" },
    medium: { label: "8×8",   size: 8,  fontCls: "text-lg sm:text-xl" },
    hard:   { label: "10×10", size: 10, fontCls: "text-base sm:text-lg" }
  };

  const REGION_COLORS = [
    "#fca5a5",
    "#fdba74",
    "#fde047",
    "#86efac",
    "#67e8f9",
    "#93c5fd",
    "#c4b5fd",
    "#f0abfc",
    "#cbd5e1",
    "#5eead4"
  ];

  function createEmptyDiffStat() {
    return { played: 0, wins: 0, bestSec: null, winSecSum: 0, winSecCount: 0 };
  }

  function createEmptyStats() {
    return {
      easy: createEmptyDiffStat(),
      medium: createEmptyDiffStat(),
      hard: createEmptyDiffStat()
    };
  }

  const crState = {
    difficulty: "easy",
    size: 6,
    regions: [],
    solution: [],
    cells: [],         // 0: empty, 1: X, 2: Crown
    autoXSources: [],  // null or crownCellIdx that auto-placed X
    autoX: true,
    elapsedSec: 0,
    gameOver: false,
    won: false,
    hasUserInput: false,
    updatedAt: 0,
    stats: createEmptyStats()
  };

  let undoStack = [];
  let timerId = null;
  let isDragging = false;
  let dragStartIdx = -1;
  let dragMarkMode = null;

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function generateValidQueenPlacement(n) {
    const cols = new Array(n).fill(-1);
    const usedCol = new Array(n).fill(false);

    function dfs(r) {
      if (r === n) return true;
      const order = shuffleArr(Array.from({ length: n }, (_, i) => i));
      for (const c of order) {
        if (usedCol[c]) continue;
        if (r > 0 && Math.abs(cols[r - 1] - c) <= 1) continue;
        cols[r] = c;
        usedCol[c] = true;
        if (dfs(r + 1)) return true;
        usedCol[c] = false;
        cols[r] = -1;
      }
      return false;
    }
    dfs(0);
    return cols;
  }

  function generateRegionsFromPlacement(n, queenCols, options = {}) {
    const {
      sizeMultiplier = 1.25,
      maxSingletons = 1
    } = options;

    const total = n * n;
    const reg = new Array(total).fill(-1);
    const frontiers = Array.from({ length: n }, () => []);
    const sizes = new Array(n).fill(1);

    for (let r = 0; r < n; r++) {
      const idx = r * n + queenCols[r];
      reg[idx] = r;
      frontiers[r].push(idx);
    }

    let unassigned = total - n;
    const avgSize = total / n;
    const maxPerRegion = Number.isFinite(sizeMultiplier)
      ? Math.max(4, Math.ceil(avgSize * sizeMultiplier))
      : total;

    while (unassigned > 0) {
      const order = Array.from({ length: n }, (_, i) => i)
        .sort((a, b) => (sizes[a] - sizes[b]) || (Math.random() - 0.5));
      let grewAny = false;

      for (const id of order) {
        if (frontiers[id].length === 0) continue;
        if (sizes[id] >= maxPerRegion && unassigned > n) continue;

        const pickIdx = Math.floor(Math.random() * frontiers[id].length);
        const cell = frontiers[id][pickIdx];
        const r = Math.floor(cell / n);
        const c = cell % n;

        const neighbors = [];
        if (r > 0 && reg[(r - 1) * n + c] === -1) neighbors.push((r - 1) * n + c);
        if (r < n - 1 && reg[(r + 1) * n + c] === -1) neighbors.push((r + 1) * n + c);
        if (c > 0 && reg[r * n + (c - 1)] === -1) neighbors.push(r * n + (c - 1));
        if (c < n - 1 && reg[r * n + (c + 1)] === -1) neighbors.push(r * n + (c + 1));

        if (neighbors.length === 0) {
          frontiers[id].splice(pickIdx, 1);
          continue;
        }

        const chosen = neighbors[Math.floor(Math.random() * neighbors.length)];
        reg[chosen] = id;
        frontiers[id].push(chosen);
        sizes[id]++;
        unassigned--;
        grewAny = true;
        if (n >= 10) break;
      }

      if (!grewAny) {
        let attachedAny = false;
        for (let i = 0; i < total; i++) {
          if (reg[i] !== -1) continue;
          const r = Math.floor(i / n);
          const c = i % n;
          const adjRegs = [];
          if (r > 0 && reg[(r - 1) * n + c] !== -1) adjRegs.push(reg[(r - 1) * n + c]);
          if (r < n - 1 && reg[(r + 1) * n + c] !== -1) adjRegs.push(reg[(r + 1) * n + c]);
          if (c > 0 && reg[r * n + (c - 1)] !== -1) adjRegs.push(reg[r * n + (c - 1)]);
          if (c < n - 1 && reg[r * n + (c + 1)] !== -1) adjRegs.push(reg[r * n + (c + 1)]);
          if (adjRegs.length > 0) {
            adjRegs.sort((a, b) => sizes[a] - sizes[b]);
            const targetReg = adjRegs[0];
            reg[i] = targetReg;
            sizes[targetReg]++;
            unassigned--;
            attachedAny = true;
          }
        }
        if (!attachedAny) return null;
      }
    }

    const usedIds = new Set(reg);
    if (usedIds.size !== n || reg.some((v) => v < 0 || v >= n)) {
      return null;
    }

    const singletonCount = sizes.filter((sz) => sz <= 1).length;
    if (Number.isFinite(maxSingletons) && singletonCount > maxSingletons) {
      return null;
    }

    return reg;
  }

  function countSolutions(n, regions, limit = 2, maxNodes = 25000) {
    const cellsByRegion = Array.from({ length: n }, () => []);
    for (let i = 0; i < n * n; i++) {
      cellsByRegion[regions[i]].push(i);
    }

    if (cellsByRegion.some((arr) => arr.length === 0)) return 0;

    const regionOrder = Array.from({ length: n }, (_, i) => i)
      .sort((a, b) => cellsByRegion[a].length - cellsByRegion[b].length);

    const usedRow = new Array(n).fill(false);
    const usedCol = new Array(n).fill(false);
    const placed = [];
    let found = 0;
    let nodes = 0;
    let capped = false;

    function backtrack(step) {
      if (found >= limit || capped) return;
      nodes++;
      if (nodes > maxNodes) {
        capped = true;
        return;
      }
      if (step === n) {
        found++;
        return;
      }
      const regId = regionOrder[step];
      const candidates = cellsByRegion[regId];
      for (const idx of candidates) {
        const r = Math.floor(idx / n);
        const c = idx % n;
        if (usedRow[r] || usedCol[c]) continue;
        let touches = false;
        for (let k = 0; k < placed.length; k++) {
          if (Math.abs(placed[k][0] - r) <= 1 && Math.abs(placed[k][1] - c) <= 1) {
            touches = true;
            break;
          }
        }
        if (touches) continue;

        usedRow[r] = true;
        usedCol[c] = true;
        placed.push([r, c]);
        backtrack(step + 1);
        placed.pop();
        usedRow[r] = false;
        usedCol[c] = false;
        if (found >= limit || capped) return;
      }
    }

    backtrack(0);
    return capped ? -1 : found;
  }

  function isSolubleByBasicLogic(n, regions) {
    const total = n * n;
    const s = new Array(total).fill(0);
    let crownsPlaced = 0;

    function eliminate(idx) {
      if (idx < 0 || idx >= total || s[idx] !== 0) return false;
      s[idx] = 1;
      return true;
    }

    function placeCrown(idx) {
      if (idx < 0 || idx >= total || s[idx] !== 0) return false;
      s[idx] = 2;
      crownsPlaced++;
      const r = Math.floor(idx / n);
      const c = idx % n;
      const reg = regions[idx];

      for (let i = 0; i < total; i++) {
        if (i === idx || s[i] !== 0) continue;
        const ir = Math.floor(i / n);
        const ic = i % n;
        const adj = Math.abs(ir - r) <= 1 && Math.abs(ic - c) <= 1;
        if (ir === r || ic === c || regions[i] === reg || adj) {
          eliminate(i);
        }
      }
      return true;
    }

    let progressed = true;
    while (progressed && crownsPlaced < n) {
      progressed = false;

      for (let r = 0; r < n; r++) {
        const cands = [];
        let hasCrown = false;
        for (let c = 0; c < n; c++) {
          const v = s[r * n + c];
          if (v === 2) hasCrown = true;
          else if (v === 0) cands.push(r * n + c);
        }
        if (!hasCrown && cands.length === 1) {
          if (placeCrown(cands[0])) progressed = true;
        } else if (!hasCrown && cands.length > 1) {
          const regs = new Set(cands.map((idx) => regions[idx]));
          if (regs.size === 1) {
            const onlyReg = [...regs][0];
            for (let i = 0; i < total; i++) {
              if (regions[i] === onlyReg && Math.floor(i / n) !== r && eliminate(i)) progressed = true;
            }
          }
        }
      }

      for (let c = 0; c < n; c++) {
        const cands = [];
        let hasCrown = false;
        for (let r = 0; r < n; r++) {
          const v = s[r * n + c];
          if (v === 2) hasCrown = true;
          else if (v === 0) cands.push(r * n + c);
        }
        if (!hasCrown && cands.length === 1) {
          if (placeCrown(cands[0])) progressed = true;
        } else if (!hasCrown && cands.length > 1) {
          const regs = new Set(cands.map((idx) => regions[idx]));
          if (regs.size === 1) {
            const onlyReg = [...regs][0];
            for (let i = 0; i < total; i++) {
              if (regions[i] === onlyReg && (i % n) !== c && eliminate(i)) progressed = true;
            }
          }
        }
      }

      for (let reg = 0; reg < n; reg++) {
        const cands = [];
        let hasCrown = false;
        for (let i = 0; i < total; i++) {
          if (regions[i] !== reg) continue;
          if (s[i] === 2) hasCrown = true;
          else if (s[i] === 0) cands.push(i);
        }
        if (hasCrown) continue;
        if (cands.length === 1) {
          if (placeCrown(cands[0])) progressed = true;
        } else if (cands.length > 1) {
          const rows = new Set(cands.map((idx) => Math.floor(idx / n)));
          const cols = new Set(cands.map((idx) => idx % n));
          if (rows.size === 1) {
            const onlyRow = [...rows][0];
            for (let c = 0; c < n; c++) {
              const idx = onlyRow * n + c;
              if (regions[idx] !== reg && eliminate(idx)) progressed = true;
            }
          }
          if (cols.size === 1) {
            const onlyCol = [...cols][0];
            for (let r = 0; r < n; r++) {
              const idx = r * n + onlyCol;
              if (regions[idx] !== reg && eliminate(idx)) progressed = true;
            }
          }
        }
      }
    }

    return crownsPlaced === n;
  }

  function generateUniqueCrownsPuzzle(n) {
    const startTime = performance.now();
    const maxBudgetMs = n >= 10 ? 450 : n >= 8 ? 350 : 250;
    const maxNodes = n >= 10 ? 8000 : n >= 8 ? 15000 : 25000;

    const tiers = [
      { sizeMultiplier: 1.25, maxSingletons: 1, requireBasicLogic: true },
      { sizeMultiplier: 1.5,  maxSingletons: 2, requireBasicLogic: false },
      { sizeMultiplier: Infinity, maxSingletons: Infinity, requireBasicLogic: false }
    ];

    let uniqueFallback = null;

    for (const tier of tiers) {
      let tierAttempts = 0;
      const tierMaxAttempts = n >= 10 ? 120 : n >= 8 ? 220 : 400;

      while (tierAttempts < tierMaxAttempts && performance.now() - startTime < maxBudgetMs) {
        tierAttempts++;
        const solution = generateValidQueenPlacement(n);
        const regions = generateRegionsFromPlacement(n, solution, tier);
        if (!regions) continue;

        const solCount = countSolutions(n, regions, 2, maxNodes);
        if (solCount !== 1) continue;

        if (!uniqueFallback) uniqueFallback = { regions, solution };

        if (!tier.requireBasicLogic || isSolubleByBasicLogic(n, regions)) {
          return { regions, solution };
        }
      }

      if (uniqueFallback) return uniqueFallback;
    }

    // 예산 내 유일해를 찾지 못한 경우에도 UI가 멈추지 않도록 유효한 배치 기반 구역 반환
    const fallbackSolution = generateValidQueenPlacement(n);
    const fallbackRegions =
      generateRegionsFromPlacement(n, fallbackSolution, { sizeMultiplier: Infinity, maxSingletons: Infinity }) ||
      new Array(n * n).fill(0);
    return { regions: fallbackRegions, solution: fallbackSolution };
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    timerId = setInterval(() => {
      if (crState.gameOver || document.hidden) return;
      crState.elapsedSec += 1;
      const badge = document.getElementById("cr-timer-badge");
      if (badge) badge.textContent = HUB.formatSec(crState.elapsedSec);
      if (crState.elapsedSec % 5 === 0) persistState(false);
    }, 1000);
  }

  function getSnapshot() {
    return {
      difficulty: crState.difficulty,
      size: crState.size,
      regions: crState.regions.slice(),
      solution: crState.solution.slice(),
      cells: crState.cells.slice(),
      autoXSources: crState.autoXSources.slice(),
      autoX: crState.autoX,
      elapsedSec: crState.elapsedSec,
      gameOver: crState.gameOver,
      won: crState.won,
      hasUserInput: crState.hasUserInput,
      updatedAt: crState.updatedAt || Date.now()
    };
  }

  function applySavedState(saved) {
    if (!saved?.regions?.length || !saved?.cells?.length || !CR_DIFF[saved.difficulty]) return false;
    const cfg = CR_DIFF[saved.difficulty];
    const total = cfg.size * cfg.size;
    Object.assign(crState, {
      difficulty: saved.difficulty,
      size: cfg.size,
      regions: saved.regions,
      solution: saved.solution || [],
      cells: saved.cells,
      autoXSources: Array.isArray(saved.autoXSources) && saved.autoXSources.length === total
        ? saved.autoXSources
        : new Array(total).fill(null),
      autoX: saved.autoX !== undefined ? Boolean(saved.autoX) : true,
      elapsedSec: Number(saved.elapsedSec) || 0,
      gameOver: Boolean(saved.gameOver),
      won: Boolean(saved.won),
      hasUserInput: Boolean(saved.hasUserInput),
      updatedAt: Number(saved.updatedAt) || Date.now()
    });
    return true;
  }

  function getDiffStatsFromRecords(records, diff) {
    const out = createEmptyDiffStat();
    const list = Array.isArray(records) ? records : [];
    const sorted = [...list].sort((a, b) => HUB.parseTs(a.created_at) - HUB.parseTs(b.created_at));

    for (const r of sorted) {
      if ((r.game_type || "word") !== "crowns") continue;
      if (String(r.mode) !== String(diff)) continue;
      out.played += 1;
      if (Boolean(r.is_win)) {
        out.wins += 1;
        const sec = Number(r.clear_seconds);
        if (Number.isFinite(sec) && sec > 0) {
          const sInt = Math.floor(sec);
          out.winSecSum += sInt;
          out.winSecCount += 1;
          if (out.bestSec === null || sInt < out.bestSec) {
            out.bestSec = sInt;
          }
        }
      }
    }
    return out;
  }

  function recomputeStatsFromRecords(records) {
    const next = createEmptyStats();
    ["easy", "medium", "hard"].forEach((d) => {
      next[d] = getDiffStatsFromRecords(records, d);
    });
    crState.stats = next;
  }

  function normalizeStats(rawStats) {
    const base = createEmptyStats();
    if (!rawStats || typeof rawStats !== "object") return base;
    ["easy", "medium", "hard"].forEach((d) => {
      const s = rawStats[d];
      if (!s || typeof s !== "object") return;
      const best = (s.bestSec !== null && s.bestSec !== undefined && Number(s.bestSec) > 0)
        ? Math.floor(Number(s.bestSec))
        : null;
      const sum = Number(s.winSecSum) || 0;
      const cnt = Number(s.winSecCount) || (Number(s.wins) > 0 && sum > 0 ? Number(s.wins) : 0);
      base[d] = {
        played: Math.max(0, Number(s.played) || 0),
        wins: Math.max(0, Number(s.wins) || 0),
        bestSec: best,
        winSecSum: Math.max(0, sum),
        winSecCount: Math.max(0, cnt)
      };
    });
    return base;
  }

  function persistState(syncBundle = true) {
    crState.updatedAt = Date.now();
    const uid = HUB.getCurrentUser()?.id || "guest";
    try {
      localStorage.setItem(HUB.getStorageKey("crowns_local", uid), JSON.stringify({
        snapshot: getSnapshot(),
        stats: crState.stats
      }));
    } catch (_) {}
    if (syncBundle && HUB.getCurrentUser()) {
      HUB.persistActiveBundle();
    }
  }

  function createFreshGame(diff = crState.difficulty) {
    stopTimer();
    const cfg = CR_DIFF[diff] || CR_DIFF.easy;
    const total = cfg.size * cfg.size;
    const { regions, solution } = generateUniqueCrownsPuzzle(cfg.size);

    crState.difficulty = diff;
    crState.size = cfg.size;
    crState.regions = regions;
    crState.solution = solution;
    crState.cells = new Array(total).fill(0);
    crState.autoXSources = new Array(total).fill(null);
    crState.elapsedSec = 0;
    crState.gameOver = false;
    crState.won = false;
    crState.hasUserInput = false;
    crState.updatedAt = Date.now();
    undoStack = [];

    renderAll();
    startTimer();
    persistState(true);
  }

  function pushUndoSnapshot() {
    undoStack.push({
      cells: crState.cells.slice(),
      autoXSources: crState.autoXSources.slice()
    });
    if (undoStack.length > 60) undoStack.shift();
  }

  function isCellBlockedByAnyCrown(cellIdx, ignoreCrownIdx = -1) {
    const n = crState.size;
    const ir = Math.floor(cellIdx / n);
    const ic = cellIdx % n;
    const ireg = crState.regions[cellIdx];

    for (let cIdx = 0; cIdx < n * n; cIdx++) {
      if (cIdx === ignoreCrownIdx || crState.cells[cIdx] !== 2) continue;
      const cr = Math.floor(cIdx / n);
      const cc = cIdx % n;
      const creg = crState.regions[cIdx];
      if (
        ir === cr ||
        ic === cc ||
        ireg === creg ||
        (Math.abs(ir - cr) <= 1 && Math.abs(ic - cc) <= 1)
      ) {
        return true;
      }
    }
    return false;
  }

  function applyAutoXAroundCrown(crownIdx) {
    if (!crState.autoX) return;
    const n = crState.size;
    const r = Math.floor(crownIdx / n);
    const c = crownIdx % n;
    const regId = crState.regions[crownIdx];

    for (let i = 0; i < n * n; i++) {
      if (i === crownIdx || crState.cells[i] !== 0) continue;
      const ir = Math.floor(i / n);
      const ic = i % n;
      const sameRow = ir === r;
      const sameCol = ic === c;
      const sameReg = crState.regions[i] === regId;
      const adjacent = Math.abs(ir - r) <= 1 && Math.abs(ic - c) <= 1;
      if (sameRow || sameCol || sameReg || adjacent) {
        crState.cells[i] = 1;
        crState.autoXSources[i] = crownIdx;
      }
    }
  }

  function removeAutoXForCrown(crownIdx) {
    const total = crState.size * crState.size;
    for (let i = 0; i < total; i++) {
      if (crState.autoXSources[i] === crownIdx) {
        crState.autoXSources[i] = null;
        if (crState.cells[i] === 1 && !isCellBlockedByAnyCrown(i, crownIdx)) {
          crState.cells[i] = 0;
        }
      }
    }
  }

  function findCrownConflicts() {
    const n = crState.size;
    const crowns = [];
    for (let i = 0; i < n * n; i++) {
      if (crState.cells[i] === 2) crowns.push(i);
    }

    const conflictSet = new Set();
    for (let a = 0; a < crowns.length; a++) {
      for (let b = a + 1; b < crowns.length; b++) {
        const i1 = crowns[a];
        const i2 = crowns[b];
        const r1 = Math.floor(i1 / n), c1 = i1 % n;
        const r2 = Math.floor(i2 / n), c2 = i2 % n;
        const sameRow = r1 === r2;
        const sameCol = c1 === c2;
        const sameReg = crState.regions[i1] === crState.regions[i2];
        const adjacent = Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1;

        if (sameRow || sameCol || sameReg || adjacent) {
          conflictSet.add(i1);
          conflictSet.add(i2);
        }
      }
    }
    return { crowns, conflictSet };
  }

  async function recordOutcome(won) {
    const d = crState.difficulty;
    const crownCount = crState.cells.filter((v) => v === 2).length;
    const secVal = Math.max(0, Math.floor(Number(crState.elapsedSec) || 0));

    await HUB.insertRecordToSupabase({
      game_type: "crowns",
      mode: String(d),
      target_word: "",
      attempts: Math.max(1, crownCount),
      is_win: Boolean(won),
      clear_seconds: won ? secVal : 0
    });

    if (typeof HUB.getUserRecordsByType === "function") {
      recomputeStatsFromRecords(HUB.getUserRecordsByType("crowns"));
    } else {
      crState.stats = normalizeStats(crState.stats);
      const st = crState.stats[d];
      st.played += 1;
      if (won) {
        st.wins += 1;
        if (secVal > 0) {
          st.winSecSum += secVal;
          st.winSecCount += 1;
          if (st.bestSec === null || secVal < st.bestSec) {
            st.bestSec = secVal;
          }
        }
      }
    }
    persistState(true);
  }

  function openResultModal() {
    if (typeof HUB.getUserRecordsByType === "function") {
      recomputeStatsFromRecords(HUB.getUserRecordsByType("crowns"));
    }
    const st = normalizeStats(crState.stats)[crState.difficulty];
    const wins = st.wins;
    const played = st.played;
    const avgSec = st.winSecCount > 0 ? Math.round(st.winSecSum / st.winSecCount) : null;

    document.getElementById("result-emoji").textContent = "👑";
    document.getElementById("result-title").textContent = "크라운즈 완성!";
    document.getElementById("result-subtitle").textContent =
      `${CR_DIFF[crState.difficulty].label} 퍼즐을 ${HUB.formatSec(crState.elapsedSec)} 만에 클리어했습니다.`;
    document.getElementById("res-col1").textContent = `${wins}승 (${HUB.getWinRate(wins, played)}%)`;
    document.getElementById("res-col2").textContent = HUB.formatSec(st.bestSec);
    document.getElementById("res-col3").textContent = HUB.formatSec(avgSec);
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function checkWinAndFinish() {
    const n = crState.size;
    const { crowns, conflictSet } = findCrownConflicts();
    if (crowns.length !== n || conflictSet.size > 0) return;

    const rowCnt = new Array(n).fill(0);
    const colCnt = new Array(n).fill(0);
    const regCnt = new Array(n).fill(0);
    for (const idx of crowns) {
      rowCnt[Math.floor(idx / n)]++;
      colCnt[idx % n]++;
      regCnt[crState.regions[idx]]++;
    }

    const validBoard =
      rowCnt.every((v) => v === 1) &&
      colCnt.every((v) => v === 1) &&
      regCnt.every((v) => v === 1);

    if (validBoard) {
      crState.gameOver = true;
      crState.won = true;
      stopTimer();
      await recordOutcome(true);
      renderAll();
      setTimeout(() => openResultModal(), 250);
    }
  }

  function cycleCell(idx) {
    if (crState.gameOver) return;
    pushUndoSnapshot();
    crState.hasUserInput = true;
    const cur = crState.cells[idx];
    const next = (cur + 1) % 3;

    if (cur === 2 && next === 0) {
      crState.cells[idx] = 0;
      crState.autoXSources[idx] = null;
      removeAutoXForCrown(idx);
    } else {
      crState.cells[idx] = next;
      crState.autoXSources[idx] = null;
      if (next === 2) {
        applyAutoXAroundCrown(idx);
      }
    }

    renderAll();
    persistState(true);
    checkWinAndFinish();
  }

  function renderStatusBar() {
    document.querySelectorAll(".cr-diff-btn").forEach((b) => {
      b.className = b.dataset.diff === crState.difficulty
        ? "cr-diff-btn px-2.5 py-1 rounded-lg bg-zinc-700 text-white whitespace-nowrap"
        : "cr-diff-btn px-2.5 py-1 rounded-lg text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const st = normalizeStats(crState.stats)[crState.difficulty];
    const crownCount = crState.cells.filter((v) => v === 2).length;
    const cntEl = document.getElementById("cr-count-badge");
    const tmrEl = document.getElementById("cr-timer-badge");
    const specEl = document.getElementById("cr-spec-label");
    const bestEl = document.getElementById("cr-best-badge");

    if (cntEl) cntEl.textContent = `👑 ${crownCount}/${crState.size}`;
    if (tmrEl) tmrEl.textContent = HUB.formatSec(crState.elapsedSec);
    if (specEl) specEl.textContent = `${crState.size}×${crState.size} · 구역 ${crState.size}개 · 유일해 검증`;
    if (bestEl) bestEl.textContent = `최단 기록 ${HUB.formatSec(st.bestSec)}`;

    const autoBtn = document.getElementById("btn-cr-autox");
    const autoPill = document.getElementById("cr-autox-pill");
    if (autoBtn && autoPill) {
      if (crState.autoX) {
        autoBtn.className = "py-2.5 rounded-xl bg-sky-600 text-white border border-sky-400/50 transition flex items-center justify-center gap-1";
        autoPill.textContent = "ON";
        autoPill.className = "text-[10px] px-1.5 py-0.5 rounded bg-white text-sky-700 font-black";
      } else {
        autoBtn.className = "py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition flex items-center justify-center gap-1";
        autoPill.textContent = "OFF";
        autoPill.className = "text-[10px] px-1.5 py-0.5 rounded bg-zinc-700 text-zinc-300";
      }
    }

    const undoBtn = document.getElementById("btn-cr-undo");
    if (undoBtn) undoBtn.disabled = undoStack.length === 0 || crState.gameOver;
  }

  function renderBoard() {
    const board = document.getElementById("cr-board");
    if (!board) return;
    const n = crState.size;
    board.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
    board.innerHTML = "";

    const fontCls = CR_DIFF[crState.difficulty]?.fontCls || "text-xl";
    const { conflictSet } = findCrownConflicts();

    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n);
      const c = i % n;
      const reg = crState.regions[i];
      const val = crState.cells[i];

      const borders = [];
      if (r > 0 && crState.regions[(r - 1) * n + c] !== reg) borders.push("reg-top");
      if (r < n - 1 && crState.regions[(r + 1) * n + c] !== reg) borders.push("reg-bottom");
      if (c > 0 && crState.regions[r * n + (c - 1)] !== reg) borders.push("reg-left");
      if (c < n - 1 && crState.regions[r * n + (c + 1)] !== reg) borders.push("reg-right");

      const el = document.createElement("div");
      el.id = `crcell-${i}`;
      el.className = [
        "crown-cell",
        fontCls,
        ...borders,
        conflictSet.has(i) ? "conflict-cell" : ""
      ].join(" ");
      el.style.backgroundColor = REGION_COLORS[reg % REGION_COLORS.length];

      if (val === 1) {
        el.innerHTML = `<span class="text-zinc-900/75 font-black text-sm sm:text-base">×</span>`;
      } else if (val === 2) {
        el.innerHTML = `<span class="drop-shadow-xs">👑</span>`;
      }

      el.addEventListener("pointerdown", (e) => {
        if (crState.gameOver) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        isDragging = true;
        dragStartIdx = i;
        dragMarkMode = null;
        cycleCell(i);
      });

      el.addEventListener("pointerenter", () => {
        if (!isDragging || crState.gameOver || i === dragStartIdx) return;
        if (dragMarkMode === null) {
          dragMarkMode = crState.cells[dragStartIdx] === 0 ? 0 : 1;
        }
        if (dragMarkMode === 1 && crState.cells[i] === 0) {
          crState.cells[i] = 1;
          crState.autoXSources[i] = null;
          crState.hasUserInput = true;
          renderBoard();
          persistState(true);
        } else if (dragMarkMode === 0 && crState.cells[i] === 1) {
          crState.cells[i] = 0;
          crState.autoXSources[i] = null;
          renderBoard();
          persistState(true);
        }
      });

      board.appendChild(el);
    }
  }

  function renderAll() {
    renderStatusBar();
    renderBoard();
  }

  function bindEvents() {
    window.addEventListener("pointerup", () => {
      isDragging = false;
      dragStartIdx = -1;
      dragMarkMode = null;
    });

    document.querySelectorAll(".cr-diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextD = btn.dataset.diff;
        if (nextD === crState.difficulty && !crState.gameOver && !crState.hasUserInput) return;
        HUB.runWithForfeitGuard(
          () => createFreshGame(nextD),
          "크라운즈에서 진행 중인 판이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다."
        );
      });
    });

    document.getElementById("btn-modal-next")?.addEventListener("click", () => {
      HUB.closeAllModals();
      createFreshGame(crState.difficulty);
    });

    document.getElementById("btn-cr-undo")?.addEventListener("click", () => {
      if (crState.gameOver || undoStack.length === 0) return;
      const snap = undoStack.pop();
      crState.cells = snap.cells;
      crState.autoXSources = snap.autoXSources;
      renderAll();
      persistState(true);
    });

    document.getElementById("btn-cr-autox")?.addEventListener("click", () => {
      crState.autoX = !crState.autoX;
      renderStatusBar();
      persistState(true);
    });

    document.getElementById("btn-cr-clear")?.addEventListener("click", () => {
      if (crState.gameOver) return;
      pushUndoSnapshot();
      const total = crState.size * crState.size;
      crState.cells = new Array(total).fill(0);
      crState.autoXSources = new Array(total).fill(null);
      renderAll();
      persistState(true);
    });
  }

  if (HUB.pageType === "crowns") {
    bindEvents();
    createFreshGame("easy");
    if (!crState.gameOver) startTimer();
  }

  HUB.registerGame("crowns", {
    needsForfeit: () => !crState.gameOver && crState.hasUserInput,
    getForfeitMessage: (actionLabel) =>
      `크라운즈에서 진행 중인 판이 있습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`,
    onForfeitConfirmed: async () => {
      stopTimer();
      await recordOutcome(false);
    },
    startNewGame: async () => {
      createFreshGame(crState.difficulty);
    },
    getSnapshot,
    applySavedState,
    onUserDataLoaded: ({ userId, records, savedGame }) => {
      if (Array.isArray(records) && records.length > 0) {
        recomputeStatsFromRecords(records);
      } else {
        try {
          const raw = localStorage.getItem(HUB.getStorageKey("crowns_local", userId));
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.stats) crState.stats = normalizeStats(parsed.stats);
          }
        } catch (_) {}
      }

      const localSnap = (() => {
        try {
          const raw = localStorage.getItem(HUB.getStorageKey("crowns_local", userId));
          return raw ? JSON.parse(raw)?.snapshot : null;
        } catch (_) { return null; }
      })();

      const bestSnap = HUB.parseTs(savedGame?.updatedAt) >= HUB.parseTs(localSnap?.updatedAt)
        ? savedGame
        : localSnap;

      if (bestSnap) {
        applySavedState(bestSnap);
      }
      renderAll();
      if (!crState.gameOver) startTimer();
    },
    renderAll,
    getActiveRankingFilter: () => crState.difficulty,
    getHelpContent: () => ({
      title: "크라운즈 규칙",
      html: `
        <p><strong>1. 한 줄 · 한 구역당 왕관 1개:</strong> 모든 가로줄, 세로줄, 색상 구역에 <strong>👑 왕관</strong>을 1개씩 놓습니다.</p>
        <p><strong>2. 인접 금지:</strong> 왕관은 상하좌우 및 <strong>대각선(주변 8칸)</strong>으로도 서로 닿을 수 없습니다.</p>
        <p><strong>3. 입력 방법:</strong> 1회 탭 <strong>×</strong>, 2회 탭 <strong>👑</strong>, 3회 탭 <strong>빈칸</strong>이며, 왕관 해제 시 해당 왕관으로 생긴 자동 ×도 원복됩니다(드래그로 × 연속 표시/지우기 가능).</p>
        <p><strong>4. 유일해 검증:</strong> 유일한 정답이 검증된 퍼즐만 생성됩니다.</p>
      `
    }),
    onBeforeSignOut: () => {
      stopTimer();
    },
    updateLobbyBadge: (snap) => {
      const badge = document.getElementById("badge-crowns");
      if (!badge) return;
      if (snap && !snap.gameOver && snap.hasUserInput) {
        const lbl = CR_DIFF[snap.difficulty]?.label || "6×6";
        badge.textContent = `진행 중 · ${lbl}`;
      } else {
        badge.textContent = "6×6 · 8×8 · 10×10";
      }
    }
  });
})();
