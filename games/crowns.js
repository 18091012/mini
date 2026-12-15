(function () {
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

  const STORAGE_STATS_KEY = "hub_crowns_stats_v1";
  const STORAGE_STATE_KEY = "hub_crowns_state_v1";

  function createEmptyStats() {
    return {
      easy:   { played: 0, wins: 0, bestSec: null, winSecSum: 0 },
      medium: { played: 0, wins: 0, bestSec: null, winSecSum: 0 },
      hard:   { played: 0, wins: 0, bestSec: null, winSecSum: 0 }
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
    hintsLeft: 2,
    elapsedSec: 0,
    gameOver: false,
    won: false,
    hasUserInput: false,
    stats: createEmptyStats()
  };

  let undoStack = [];
  let timerId = null;
  let isDragging = false;
  let dragStartIdx = -1;
  let dragMarkMode = null; // 1 (place X) or 0 (erase X)

  function formatSec(sec) {
    if (sec === null || sec === undefined || Number.isNaN(Number(sec))) return "--:--";
    const s = Math.max(0, Math.floor(Number(sec)));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function getWinRate(wins, played) {
    return played > 0 ? Math.round((wins / played) * 100) : 0;
  }

  function showToast(msg, duration = 1700) {
    if (window.HubCore && typeof window.HubCore.showToast === "function") {
      window.HubCore.showToast(msg, duration);
      return;
    }
    const wrap = document.getElementById("toast-container");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "bg-zinc-100 text-zinc-950 font-bold text-xs px-3.5 py-2 rounded-xl shadow-xl transition-all duration-200 text-center";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.classList.add("opacity-0", "-translate-y-2");
      setTimeout(() => el.remove(), 200);
    }, duration);
  }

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

  function generateRegionsFromPlacement(n, queenCols) {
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

    while (unassigned > 0) {
      const order = Array.from({ length: n }, (_, i) => i)
        .sort((a, b) => (sizes[a] - sizes[b]) || (Math.random() - 0.5));
      let grewAny = false;

      for (const id of order) {
        if (frontiers[id].length === 0) continue;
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
        if (n >= 8) break;
      }

      if (!grewAny) {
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
            reg[i] = adjRegs[0];
            sizes[adjRegs[0]]++;
            unassigned--;
          }
        }
      }
    }
    return reg;
  }

  function countSolutions(n, regions, limit = 2) {
    const cellsByRegion = Array.from({ length: n }, () => []);
    for (let i = 0; i < n * n; i++) {
      cellsByRegion[regions[i]].push(i);
    }

    const regionOrder = Array.from({ length: n }, (_, i) => i)
      .sort((a, b) => cellsByRegion[a].length - cellsByRegion[b].length);

    const usedRow = new Array(n).fill(false);
    const usedCol = new Array(n).fill(false);
    const placed = [];
    let found = 0;

    function backtrack(step) {
      if (found >= limit) return;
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
        if (found >= limit) return;
      }
    }

    backtrack(0);
    return found;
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
    const maxTimeMs = n >= 10 ? 450 : 250;
    let uniqueFallback = null;

    while (performance.now() - startTime < maxTimeMs) {
      const solution = generateValidQueenPlacement(n);
      const regions = generateRegionsFromPlacement(n, solution);

      const counts = new Array(n).fill(0);
      regions.forEach((rg) => counts[rg]++);
      if (n >= 8 && counts.filter((c) => c === 1).length > 1) continue;

      if (countSolutions(n, regions, 2) !== 1) continue;
      if (!uniqueFallback) uniqueFallback = { regions, solution };

      if (isSolubleByBasicLogic(n, regions)) {
        return { regions, solution };
      }
    }

    if (uniqueFallback) return uniqueFallback;

    for (let i = 0; i < 300; i++) {
      const solution = generateValidQueenPlacement(n);
      const regions = generateRegionsFromPlacement(n, solution);
      if (countSolutions(n, regions, 2) === 1) {
        return { regions, solution };
      }
    }

    const solution = generateValidQueenPlacement(n);
    return { regions: generateRegionsFromPlacement(n, solution), solution };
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
      if (badge) badge.textContent = formatSec(crState.elapsedSec);
      if (crState.elapsedSec % 5 === 0) persistState();
    }, 1000);
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(crState.stats));
      localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify({
        difficulty: crState.difficulty,
        size: crState.size,
        regions: crState.regions,
        solution: crState.solution,
        cells: crState.cells,
        autoXSources: crState.autoXSources,
        autoX: crState.autoX,
        hintsLeft: crState.hintsLeft,
        elapsedSec: crState.elapsedSec,
        gameOver: crState.gameOver,
        won: crState.won,
        hasUserInput: crState.hasUserInput
      }));
    } catch (_) {}
  }

  function createFreshGame(diff = crState.difficulty, shouldPersist = true, shouldRender = true) {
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
    crState.hintsLeft = 2;
    crState.elapsedSec = 0;
    crState.gameOver = false;
    crState.won = false;
    crState.hasUserInput = false;
    undoStack = [];

    if (shouldRender) {
      renderAll();
      startTimer();
    }
    if (shouldPersist) persistState();
  }

  function loadData() {
    try {
      const rawStats = localStorage.getItem(STORAGE_STATS_KEY);
      if (rawStats) crState.stats = { ...createEmptyStats(), ...JSON.parse(rawStats) };
    } catch (_) {}

    try {
      const rawState = localStorage.getItem(STORAGE_STATE_KEY);
      if (rawState) {
        const saved = JSON.parse(rawState);
        if (saved?.regions?.length && saved?.cells?.length && CR_DIFF[saved.difficulty]) {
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
            hintsLeft: typeof saved.hintsLeft === "number" ? saved.hintsLeft : 2,
            elapsedSec: Number(saved.elapsedSec) || 0,
            gameOver: Boolean(saved.gameOver),
            won: Boolean(saved.won),
            hasUserInput: Boolean(saved.hasUserInput)
          });
          return;
        }
      }
    } catch (_) {}

    createFreshGame("easy", false, false);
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

  function recordOutcome(won) {
    const d = crState.difficulty;
    crState.stats[d].played += 1;
    if (won) {
      crState.stats[d].wins += 1;
      crState.stats[d].winSecSum = (crState.stats[d].winSecSum || 0) + crState.elapsedSec;
      if (crState.stats[d].bestSec === null || crState.elapsedSec < crState.stats[d].bestSec) {
        crState.stats[d].bestSec = crState.elapsedSec;
      }
    }
    persistState();
    if (window.HubCore && typeof window.HubCore.onGameOutcome === "function") {
      window.HubCore.onGameOutcome("crowns", d, won, crState.elapsedSec);
    }
  }

  function openResultModal() {
    const st = crState.stats[crState.difficulty];
    const avgSec = st.wins > 0 ? Math.round((st.winSecSum || 0) / st.wins) : null;

    if (window.HubCore && typeof window.HubCore.openResultModal === "function") {
      window.HubCore.openResultModal({
        game: "crowns",
        emoji: "👑",
        title: "크라운즈 완성!",
        subtitle: `${CR_DIFF[crState.difficulty].label} 퍼즐을 ${formatSec(crState.elapsedSec)} 만에 클리어했습니다.`,
        col1: `${st.wins}승 (${getWinRate(st.wins, st.played)}%)`,
        col2: formatSec(st.bestSec),
        col3: formatSec(avgSec),
        onNext: () => createFreshGame(crState.difficulty, true, true)
      });
      return;
    }

    document.getElementById("result-emoji").textContent = "👑";
    document.getElementById("result-title").textContent = "크라운즈 완성!";
    document.getElementById("result-subtitle").textContent =
      `${CR_DIFF[crState.difficulty].label} 퍼즐을 ${formatSec(crState.elapsedSec)} 만에 클리어했습니다.`;
    document.getElementById("res-col1").textContent = `${st.wins}승 (${getWinRate(st.wins, st.played)}%)`;
    document.getElementById("res-col2").textContent = formatSec(st.bestSec);
    document.getElementById("res-col3").textContent = formatSec(avgSec);
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  function checkWinAndFinish() {
    const n = crState.size;
    const { crowns, conflictSet } = findCrownConflicts();
    if (crowns.length !== n || conflictSet.size > 0) return;

    const matchesSolution = crowns.every((idx) => {
      const r = Math.floor(idx / n);
      const c = idx % n;
      return crState.solution[r] === c;
    });

    if (matchesSolution) {
      crState.gameOver = true;
      crState.won = true;
      stopTimer();
      recordOutcome(true);
      renderAll();
      setTimeout(() => openResultModal(), 250);
    }
  }

  function cycleCell(idx) {
    if (crState.gameOver) return;
    pushUndoSnapshot();
    crState.hasUserInput = true;
    const cur = crState.cells[idx];
    const next = (cur + 1) % 3; // 0 -> 1(X) -> 2(Crown) -> 0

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
    persistState();
    checkWinAndFinish();
  }

  function handleHint() {
    if (crState.gameOver) return;
    if (crState.hintsLeft <= 0) {
      showToast("이번 판의 힌트를 모두 사용했습니다.");
      return;
    }
    const n = crState.size;
    let targetIdx = -1;

    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n);
      const c = i % n;
      if (crState.cells[i] === 2 && crState.solution[r] !== c) {
        targetIdx = i;
        break;
      }
    }

    if (targetIdx === -1) {
      for (let r = 0; r < n; r++) {
        const idx = r * n + crState.solution[r];
        if (crState.cells[idx] !== 2) {
          targetIdx = idx;
          break;
        }
      }
    }

    if (targetIdx === -1) return;

    pushUndoSnapshot();
    crState.hintsLeft -= 1;
    crState.hasUserInput = true;
    const r = Math.floor(targetIdx / n);
    const trueIdx = r * n + crState.solution[r];
    if (targetIdx !== trueIdx) {
      if (crState.cells[targetIdx] === 2) {
        crState.cells[targetIdx] = 0;
        removeAutoXForCrown(targetIdx);
      }
      crState.cells[targetIdx] = 1;
      crState.autoXSources[targetIdx] = null;
    }
    crState.cells[trueIdx] = 2;
    crState.autoXSources[trueIdx] = null;
    applyAutoXAroundCrown(trueIdx);

    renderAll();
    persistState();

    const cellEl = document.getElementById(`crcell-${trueIdx}`);
    if (cellEl) cellEl.classList.add("hint-pulse");
    showToast(`${r + 1}번째 줄의 왕관 위치를 확정했습니다.`);
    checkWinAndFinish();
  }

  function renderStatusBar() {
    document.querySelectorAll(".cr-diff-btn").forEach((b) => {
      b.className = b.dataset.diff === crState.difficulty
        ? "cr-diff-btn px-2.5 py-1 rounded-lg bg-zinc-700 text-white whitespace-nowrap"
        : "cr-diff-btn px-2.5 py-1 rounded-lg text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const crownCount = crState.cells.filter((v) => v === 2).length;
    document.getElementById("cr-count-badge").textContent = `👑 ${crownCount}/${crState.size}`;
    document.getElementById("cr-timer-badge").textContent = formatSec(crState.elapsedSec);
    document.getElementById("cr-spec-label").textContent =
      `${crState.size}×${crState.size} · 구역 ${crState.size}개 · 유일해·논리 검증`;
    document.getElementById("cr-best-badge").textContent =
      `최단 기록 ${formatSec(crState.stats[crState.difficulty]?.bestSec)}`;

    const autoBtn = document.getElementById("btn-cr-autox");
    const autoPill = document.getElementById("cr-autox-pill");
    if (crState.autoX) {
      autoBtn.className = "py-2.5 rounded-xl bg-sky-600 text-white border border-sky-400/50 transition flex items-center justify-center gap-1";
      autoPill.textContent = "ON";
      autoPill.className = "text-[10px] px-1.5 py-0.5 rounded bg-white text-sky-700 font-black";
    } else {
      autoBtn.className = "py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition flex items-center justify-center gap-1";
      autoPill.textContent = "OFF";
      autoPill.className = "text-[10px] px-1.5 py-0.5 rounded bg-zinc-700 text-zinc-300";
    }

    document.getElementById("cr-hint-count").textContent = String(crState.hintsLeft);
    document.getElementById("btn-cr-hint").disabled = crState.hintsLeft <= 0 || crState.gameOver;
    document.getElementById("btn-cr-undo").disabled = undoStack.length === 0 || crState.gameOver;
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
          persistState();
        } else if (dragMarkMode === 0 && crState.cells[i] === 1) {
          crState.cells[i] = 0;
          crState.autoXSources[i] = null;
          renderBoard();
          persistState();
        }
      });

      board.appendChild(el);
    }
  }

  function renderAll() {
    renderStatusBar();
    renderBoard();
  }

  function runWithForfeitGuard(actionFn, messageHtml) {
    if (window.HubCore && typeof window.HubCore.runWithForfeitGuard === "function") {
      window.HubCore.runWithForfeitGuard({
        hasActiveGame: !crState.gameOver && crState.hasUserInput,
        messageHtml,
        onForfeit: () => recordOutcome(false),
        onProceed: actionFn
      });
      return;
    }
    actionFn();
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
        runWithForfeitGuard(
          () => createFreshGame(nextD, true, true),
          "크라운즈에서 진행 중인 판이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다."
        );
      });
    });

    document.getElementById("btn-new-game")?.addEventListener("click", () => {
      runWithForfeitGuard(
        () => createFreshGame(crState.difficulty, true, true),
        "크라운즈에서 진행 중인 판이 있습니다. 새 게임을 시작하면 현재 판은 <strong>패배</strong>로 기록됩니다."
      );
    });

    document.getElementById("btn-cr-undo")?.addEventListener("click", () => {
      if (crState.gameOver || undoStack.length === 0) return;
      const snap = undoStack.pop();
      crState.cells = snap.cells;
      crState.autoXSources = snap.autoXSources;
      renderAll();
      persistState();
    });

    document.getElementById("btn-cr-autox")?.addEventListener("click", () => {
      crState.autoX = !crState.autoX;
      renderStatusBar();
      persistState();
    });

    document.getElementById("btn-cr-hint")?.addEventListener("click", handleHint);

    document.getElementById("btn-cr-clear")?.addEventListener("click", () => {
      if (crState.gameOver) return;
      pushUndoSnapshot();
      const total = crState.size * crState.size;
      crState.cells = new Array(total).fill(0);
      crState.autoXSources = new Array(total).fill(null);
      renderAll();
      persistState();
    });
  }

  window.CrownsGame = {
    init() {
      loadData();
      bindEvents();
      renderAll();
      if (!crState.gameOver) startTimer();
    },
    getStatsSummary() {
      return {
        gameId: "crowns",
        title: "크라운즈",
        diffLabels: { easy: "6×6", medium: "8×8", hard: "10×10" },
        stats: crState.stats
      };
    },
    hasInProgressGame() {
      return !crState.gameOver && crState.hasUserInput;
    },
    forfeitCurrentGame() {
      if (!crState.gameOver && crState.hasUserInput) {
        recordOutcome(false);
      }
    }
  };

  if (document.body?.dataset.page === "crowns" && !window.__HUB_MANAGED__) {
    window.CrownsGame.init();
  }
})();
