(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const NONO_DIFF = {
    easy:   { label: "5×5",   size: 5,  density: 0.56 },
    medium: { label: "10×10", size: 10, density: 0.54 },
    hard:   { label: "15×15", size: 15, density: 0.52 }
  };

  function getLineClues(arr) {
    const clues = [];
    let run = 0;
    for (const v of arr) {
      if (v === 1) {
        run++;
      } else if (run > 0) {
        clues.push(run);
        run = 0;
      }
    }
    if (run > 0) clues.push(run);
    return clues.length > 0 ? clues : [0];
  }

  function deduceLine(clues, line) {
    const n = line.length;
    if (clues.length === 1 && clues[0] === 0) {
      if (line.some((v) => v === 1)) return null;
      return new Array(n).fill(0);
    }

    const k = clues.length;
    const canFill = new Array(n).fill(false);
    const canEmpty = new Array(n).fill(false);
    let validCount = 0;

    const suffixMin = new Array(k + 1).fill(0);
    for (let i = k - 1; i >= 0; i--) {
      suffixMin[i] = clues[i] + (i < k - 1 ? 1 + suffixMin[i + 1] : 0);
    }

    const current = new Array(n).fill(0);

    function backtrack(blockIdx, pos) {
      if (blockIdx === k) {
        for (let i = pos; i < n; i++) {
          if (line[i] === 1) return;
          current[i] = 0;
        }
        validCount++;
        for (let i = 0; i < n; i++) {
          if (current[i] === 1) canFill[i] = true;
          else canEmpty[i] = true;
        }
        return;
      }

      const len = clues[blockIdx];
      const maxStart = n - suffixMin[blockIdx];
      for (let start = pos; start <= maxStart; start++) {
        let ok = true;
        for (let i = pos; i < start; i++) {
          if (line[i] === 1) { ok = false; break; }
          current[i] = 0;
        }
        if (!ok) break;

        for (let i = start; i < start + len; i++) {
          if (line[i] === 0) { ok = false; break; }
          current[i] = 1;
        }
        if (!ok) continue;

        if (blockIdx < k - 1) {
          if (line[start + len] === 1) continue;
          current[start + len] = 0;
          backtrack(blockIdx + 1, start + len + 1);
        } else {
          backtrack(blockIdx + 1, start + len);
        }
      }
    }

    backtrack(0, 0);
    if (validCount === 0) return null;

    const deduced = new Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      if (canFill[i] && !canEmpty[i]) deduced[i] = 1;
      else if (!canFill[i] && canEmpty[i]) deduced[i] = 0;
    }
    return deduced;
  }

  function isLogicallySolvable(rowClues, colClues) {
    const size = rowClues.length;
    const grid = Array.from({ length: size }, () => new Array(size).fill(-1));
    let changed = true;

    while (changed) {
      changed = false;
      for (let r = 0; r < size; r++) {
        const res = deduceLine(rowClues[r], grid[r]);
        if (!res) return false;
        for (let c = 0; c < size; c++) {
          if (grid[r][c] === -1 && res[c] !== -1) {
            grid[r][c] = res[c];
            changed = true;
          }
        }
      }
      for (let c = 0; c < size; c++) {
        const colArr = Array.from({ length: size }, (_, r) => grid[r][c]);
        const res = deduceLine(colClues[c], colArr);
        if (!res) return false;
        for (let r = 0; r < size; r++) {
          if (grid[r][c] === -1 && res[r] !== -1) {
            grid[r][c] = res[r];
            changed = true;
          }
        }
      }
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === -1) return false;
      }
    }
    return true;
  }

  function generateNonogramPuzzle(diff) {
    const cfg = NONO_DIFF[diff] || NONO_DIFF.medium;
    const size = cfg.size;

    for (let attempt = 0; attempt < 120; attempt++) {
      const solution = Array.from({ length: size }, () =>
        Array.from({ length: size }, () => (Math.random() < cfg.density ? 1 : 0))
      );

      for (let r = 0; r < size; r++) {
        const sum = solution[r].reduce((a, b) => a + b, 0);
        if (sum === 0) solution[r][Math.floor(Math.random() * size)] = 1;
        else if (sum === size) solution[r][Math.floor(Math.random() * size)] = 0;
      }

      const rowClues = solution.map((row) => getLineClues(row));
      const colClues = Array.from({ length: size }, (_, c) =>
        getLineClues(Array.from({ length: size }, (_, r) => solution[r][c]))
      );

      if (isLogicallySolvable(rowClues, colClues)) {
        return { size, solution, rowClues, colClues };
      }
    }

    const solution = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => ((r + c) % 2 === 0 || r === c ? 1 : 0))
    );
    const rowClues = solution.map((row) => getLineClues(row));
    const colClues = Array.from({ length: size }, (_, c) =>
      getLineClues(Array.from({ length: size }, (_, r) => solution[r][c]))
    );
    return { size, solution, rowClues, colClues };
  }

  function createNonoStats() {
    return {
      easy:   { played: 0, wins: 0, bestSec: null, winSecSum: 0 },
      medium: { played: 0, wins: 0, bestSec: null, winSecSum: 0 },
      hard:   { played: 0, wins: 0, bestSec: null, winSecSum: 0 }
    };
  }

  const nonoState = {
    difficulty: "medium",
    size: 10,
    solution: [],
    rowClues: [],
    colClues: [],
    board: [],
    inputMode: "fill",
    mistakes: 0,
    maxMistakes: 3,
    elapsedSec: 0,
    gameOver: false,
    won: false,
    hasUserInput: false,
    updatedAt: 0,
    activePointerId: null,
    dragAction: null,
    visitedKeys: new Set(),
    stats: createNonoStats()
  };

  let nonoTimerId = null;

  function stopNonoTimer() {
    if (nonoTimerId) {
      clearInterval(nonoTimerId);
      nonoTimerId = null;
    }
  }

  function startNonoTimer() {
    stopNonoTimer();
    if (hub.pageType !== "nonogram") return;
    nonoTimerId = setInterval(() => {
      if (nonoState.gameOver || document.hidden) return;
      nonoState.elapsedSec += 1;
      const badge = document.getElementById("nono-timer-badge");
      if (badge) badge.textContent = hub.formatSec(nonoState.elapsedSec);
      if (nonoState.elapsedSec % 5 === 0) {
        nonoState.updatedAt = Date.now();
        hub.persistActiveBundle();
      }
    }, 1000);
  }

  function rebuildStatsFromRecords(rows) {
    const nextStats = createNonoStats();
    for (const r of rows) {
      if (r.game_type !== "nonogram") continue;
      const d = ["easy", "medium", "hard"].includes(r.mode) ? r.mode : "medium";
      nextStats[d].played += 1;
      if (Boolean(r.is_win)) {
        nextStats[d].wins += 1;
        const sec = Number(r.clear_seconds);
        if (!Number.isNaN(sec) && sec >= 0) {
          nextStats[d].winSecSum += sec;
          if (nextStats[d].bestSec === null || sec < nextStats[d].bestSec) {
            nextStats[d].bestSec = sec;
          }
        }
      }
    }
    nonoState.stats = nextStats;
    try {
      const uid = hub.getCurrentUser()?.id;
      localStorage.setItem(hub.getStorageKey("nonogram_stats", uid), JSON.stringify(nextStats));
    } catch (_) {}
  }

  function createFreshNonoGame(diff = nonoState.difficulty, shouldPersist = true, shouldRender = true) {
    nonoState.difficulty = diff;
    const { size, solution, rowClues, colClues } = generateNonogramPuzzle(diff);
    nonoState.size = size;
    nonoState.solution = solution;
    nonoState.rowClues = rowClues;
    nonoState.colClues = colClues;
    nonoState.board = Array.from({ length: size }, () => new Array(size).fill(0));
    nonoState.inputMode = "fill";
    nonoState.mistakes = 0;
    nonoState.elapsedSec = 0;
    nonoState.gameOver = false;
    nonoState.won = false;
    nonoState.hasUserInput = false;
    nonoState.updatedAt = Date.now();
    nonoState.activePointerId = null;
    nonoState.dragAction = null;
    nonoState.visitedKeys.clear();

    if (shouldRender && hub.pageType === "nonogram") {
      renderNonoAll();
      startNonoTimer();
    }
    if (shouldPersist) hub.persistActiveBundle();
  }

  function isRowSolved(r) {
    for (let c = 0; c < nonoState.size; c++) {
      if (nonoState.solution[r][c] === 1 && nonoState.board[r][c] !== 1) return false;
    }
    return true;
  }

  function isColSolved(c) {
    for (let r = 0; r < nonoState.size; r++) {
      if (nonoState.solution[r][c] === 1 && nonoState.board[r][c] !== 1) return false;
    }
    return true;
  }

  function autoFillCrossesForCompletedLines(r, c) {
    if (isRowSolved(r)) {
      for (let cc = 0; cc < nonoState.size; cc++) {
        if (nonoState.board[r][cc] === 0) nonoState.board[r][cc] = 2;
      }
    }
    if (isColSolved(c)) {
      for (let rr = 0; rr < nonoState.size; rr++) {
        if (nonoState.board[rr][c] === 0) nonoState.board[rr][c] = 2;
      }
    }
  }

  function getProgressPercent() {
    let totalFill = 0;
    let currentFill = 0;
    for (let r = 0; r < nonoState.size; r++) {
      for (let c = 0; c < nonoState.size; c++) {
        if (nonoState.solution[r]?.[c] === 1) {
          totalFill++;
          if (nonoState.board[r]?.[c] === 1) currentFill++;
        }
      }
    }
    return totalFill > 0 ? Math.round((currentFill / totalFill) * 100) : 100;
  }

  function checkWinCondition() {
    for (let r = 0; r < nonoState.size; r++) {
      for (let c = 0; c < nonoState.size; c++) {
        if (nonoState.solution[r][c] === 1 && nonoState.board[r][c] !== 1) return false;
      }
    }
    return true;
  }

  async function recordNonoOutcome(won) {
    const d = nonoState.difficulty;
    nonoState.stats[d].played += 1;
    if (won) {
      nonoState.stats[d].wins += 1;
      nonoState.stats[d].winSecSum = (nonoState.stats[d].winSecSum || 0) + nonoState.elapsedSec;
      if (nonoState.stats[d].bestSec === null || nonoState.elapsedSec < nonoState.stats[d].bestSec) {
        nonoState.stats[d].bestSec = nonoState.elapsedSec;
      }
    }
    try {
      const uid = hub.getCurrentUser()?.id;
      localStorage.setItem(hub.getStorageKey("nonogram_stats", uid), JSON.stringify(nonoState.stats));
    } catch (_) {}

    await hub.insertRecordToSupabase({
      game_type: "nonogram",
      mode: d,
      target_word: "노노그램",
      attempts: nonoState.mistakes,
      is_win: won,
      clear_seconds: won ? nonoState.elapsedSec : null
    });
  }

  function openNonoResultModal() {
    const st = nonoState.stats[nonoState.difficulty];
    const avgSec = st.wins > 0 ? Math.round((st.winSecSum || 0) / st.wins) : null;

    document.getElementById("result-emoji").textContent = nonoState.won ? "🎉" : "💥";
    document.getElementById("result-title").textContent = nonoState.won ? "노노그램 완성!" : "실수 3회 초과";
    document.getElementById("result-subtitle").textContent = nonoState.won
      ? `${NONO_DIFF[nonoState.difficulty].label} 퍼즐을 ${hub.formatSec(nonoState.elapsedSec)} 만에 클리어했습니다.`
      : "3번의 실수로 이번 판이 종료되었습니다.";

    document.getElementById("result-extra-box")?.classList.add("hidden");
    document.getElementById("res-lbl1").textContent = "승수 · 승률";
    document.getElementById("res-col1").textContent = `${st.wins}승 (${hub.getWinRate(st.wins, st.played)}%)`;
    document.getElementById("res-lbl2").textContent = "최단 기록";
    document.getElementById("res-col2").textContent = hub.formatSec(st.bestSec);
    document.getElementById("res-lbl3").textContent = "평균 시간";
    document.getElementById("res-col3").textContent = hub.formatSec(avgSec);

    const nextBtn = document.getElementById("btn-modal-next");
    if (nextBtn) {
      nextBtn.textContent = "다음 퍼즐";
      nextBtn.onclick = () => {
        hub.closeAllModals();
        createFreshNonoGame(nonoState.difficulty, true, true);
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function finishNonoGame(won) {
    nonoState.gameOver = true;
    nonoState.won = won;
    nonoState.activePointerId = null;
    nonoState.dragAction = null;
    nonoState.updatedAt = Date.now();
    stopNonoTimer();

    if (won) {
      for (let r = 0; r < nonoState.size; r++) {
        for (let c = 0; c < nonoState.size; c++) {
          if (nonoState.board[r][c] === 0) nonoState.board[r][c] = 2;
        }
      }
    }
    renderNonoAll();

    await recordNonoOutcome(won);
    await hub.persistActiveBundle();
    setTimeout(() => openNonoResultModal(), 260);
  }

  async function applyCellInteraction(r, c, action) {
    if (nonoState.gameOver || hub.pageType !== "nonogram") return;
    const key = `${r},${c}`;
    if (nonoState.visitedKeys.has(key)) return;
    nonoState.visitedKeys.add(key);

    const cur = nonoState.board[r][c];
    if (cur === 1) return;

    if (action === "fill") {
      if (cur === 2) return;
      nonoState.hasUserInput = true;
      nonoState.updatedAt = Date.now();

      if (nonoState.solution[r][c] === 1) {
        nonoState.board[r][c] = 1;
        autoFillCrossesForCompletedLines(r, c);
        renderNonoAll();
        hub.persistActiveBundle();
        if (checkWinCondition()) await finishNonoGame(true);
      } else {
        nonoState.board[r][c] = 2;
        nonoState.mistakes += 1;
        nonoState.activePointerId = null;
        nonoState.dragAction = null;
        renderNonoAll();

        const cellEl = document.getElementById(`ncell-${r}-${c}`);
        if (cellEl) {
          cellEl.classList.remove("cell-shake");
          void cellEl.offsetWidth;
          cellEl.classList.add("cell-shake");
        }
        if (nonoState.mistakes >= nonoState.maxMistakes) {
          await finishNonoGame(false);
        } else {
          hub.showToast(`빈칸입니다! (실수 ${nonoState.mistakes}/${nonoState.maxMistakes})`);
          hub.persistActiveBundle();
        }
      }
    } else if (action === "cross") {
      if (cur === 0) {
        nonoState.board[r][c] = 2;
        nonoState.hasUserInput = true;
        nonoState.updatedAt = Date.now();
        renderNonoAll();
        hub.persistActiveBundle();
      }
    } else if (action === "erase_cross") {
      if (cur === 2) {
        nonoState.board[r][c] = 0;
        nonoState.updatedAt = Date.now();
        renderNonoAll();
        hub.persistActiveBundle();
      }
    }
  }

  function renderNonoStatusAndControls() {
    if (hub.pageType !== "nonogram") return;
    document.querySelectorAll(".diff-btn").forEach((btn) => {
      btn.className = btn.dataset.diff === nonoState.difficulty
        ? "diff-btn px-2 py-1 rounded-lg font-bold transition bg-zinc-700 text-white whitespace-nowrap"
        : "diff-btn px-2 py-1 rounded-lg font-bold transition text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const pBadge = document.getElementById("nono-progress-badge");
    if (pBadge) pBadge.textContent = `${getProgressPercent()}%`;
    const mBadge = document.getElementById("nono-mistakes-badge");
    if (mBadge) mBadge.textContent = `실수 ${nonoState.mistakes}/${nonoState.maxMistakes}`;
    const tBadge = document.getElementById("nono-timer-badge");
    if (tBadge) tBadge.textContent = hub.formatSec(nonoState.elapsedSec);

    const fillBtn = document.getElementById("btn-mode-fill");
    const crossBtn = document.getElementById("btn-mode-cross");
    if (fillBtn && crossBtn) {
      if (nonoState.inputMode === "fill") {
        fillBtn.className = "py-3 rounded-xl bg-emerald-600 text-white border border-emerald-400/50 shadow-md transition flex items-center justify-center gap-2";
        crossBtn.className = "py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition flex items-center justify-center gap-2";
      } else {
        fillBtn.className = "py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition flex items-center justify-center gap-2";
        crossBtn.className = "py-3 rounded-xl bg-rose-600/90 text-white border border-rose-400/50 shadow-md transition flex items-center justify-center gap-2";
      }
    }
  }

  function renderNonoBoard() {
    const container = document.getElementById("nono-board-container");
    if (!container) return;
    container.innerHTML = "";

    const size = nonoState.size;
    const wrapper = document.createElement("div");
    wrapper.className = "nono-wrapper";
    wrapper.style.gridTemplateColumns = `auto repeat(${size}, minmax(0, 1fr))`;
    wrapper.style.gridTemplateRows = `auto repeat(${size}, minmax(0, 1fr))`;

    const clueFont = size === 15
      ? "text-[9px] sm:text-[11px] tracking-tighter"
      : size === 10
        ? "text-[10px] sm:text-xs"
        : "text-xs sm:text-sm";
    const xFont = size === 15
      ? "text-[10px] sm:text-xs"
      : size === 10
        ? "text-xs sm:text-sm"
        : "text-base sm:text-lg";

    const corner = document.createElement("div");
    corner.className = "min-w-0 bg-[#141416] border-r-2 border-b-2 border-[#52525b] flex flex-col items-center justify-center px-1.5 text-[9px] sm:text-[10px] text-zinc-500 font-bold";
    corner.innerHTML = `<span>${size}×${size}</span>`;
    wrapper.appendChild(corner);

    for (let c = 0; c < size; c++) {
      const colDone = isColSolved(c);
      const colBox = document.createElement("div");
      const isBoldRight = (c + 1) % 5 === 0 && c !== size - 1;
      colBox.className = `clue-col ${clueFont} ${isBoldRight ? "bold-right" : ""} ${c === size - 1 ? "last-col" : ""} ${
        colDone ? "text-zinc-600" : "text-zinc-200"
      }`;
      nonoState.colClues[c].forEach((num) => {
        const span = document.createElement("span");
        span.className = "leading-none";
        span.textContent = num;
        colBox.appendChild(span);
      });
      wrapper.appendChild(colBox);
    }

    for (let r = 0; r < size; r++) {
      const rowDone = isRowSolved(r);
      const isBoldBottom = (r + 1) % 5 === 0 && r !== size - 1;

      const rowBox = document.createElement("div");
      rowBox.className = `clue-row ${clueFont} ${isBoldBottom ? "bold-bottom" : ""} ${r === size - 1 ? "last-row" : ""} ${
        rowDone ? "text-zinc-600" : "text-zinc-200"
      }`;
      nonoState.rowClues[r].forEach((num) => {
        const span = document.createElement("span");
        span.className = "leading-none";
        span.textContent = num;
        rowBox.appendChild(span);
      });
      wrapper.appendChild(rowBox);

      for (let c = 0; c < size; c++) {
        const cell = document.createElement("div");
        cell.id = `ncell-${r}-${c}`;
        cell.dataset.r = String(r);
        cell.dataset.c = String(c);
        const isBoldRight = (c + 1) % 5 === 0 && c !== size - 1;
        const val = nonoState.board[r][c];

        let stateCls = "bg-zinc-900 hover:bg-zinc-800/90";
        if (val === 1) stateCls = "bg-emerald-500";
        else if (val === 2) stateCls = "bg-zinc-900/70 text-zinc-500";

        cell.className = [
          "nono-cell",
          stateCls,
          xFont,
          isBoldRight ? "bold-right" : "",
          isBoldBottom ? "bold-bottom" : "",
          c === size - 1 ? "last-col" : "",
          r === size - 1 ? "last-row" : ""
        ].join(" ");

        if (val === 2) {
          const mark = document.createElement("span");
          mark.className = "cell-mark";
          mark.textContent = "✕";
          cell.appendChild(mark);
        }

        cell.addEventListener("pointerdown", (e) => {
          if (nonoState.gameOver) return;
          e.preventDefault();
          const isRightClick = e.button === 2;
          const effectiveMode = isRightClick ? "cross" : nonoState.inputMode;
          const curVal = nonoState.board[r][c];

          nonoState.activePointerId = e.pointerId;
          nonoState.visitedKeys.clear();
          if (effectiveMode === "fill") {
            nonoState.dragAction = "fill";
          } else {
            nonoState.dragAction = curVal === 2 ? "erase_cross" : "cross";
          }
          applyCellInteraction(r, c, nonoState.dragAction);
        });

        wrapper.appendChild(cell);
      }
    }

    wrapper.addEventListener("pointermove", (e) => {
      if (nonoState.gameOver || !nonoState.dragAction) return;
      if (nonoState.activePointerId !== null && e.pointerId !== nonoState.activePointerId) return;
      e.preventDefault();
      const target = document.elementFromPoint(e.clientX, e.clientY);
      const cellEl = target?.closest?.(".nono-cell");
      if (!cellEl) return;
      const tr = Number(cellEl.dataset.r);
      const tc = Number(cellEl.dataset.c);
      if (!Number.isNaN(tr) && !Number.isNaN(tc)) {
        applyCellInteraction(tr, tc, nonoState.dragAction);
      }
    });

    container.appendChild(wrapper);
  }

  function renderNonoAll() {
    renderNonoStatusAndControls();
    renderNonoBoard();
  }

  function applySavedNonoState(saved) {
    if (saved?.solution?.length >= 5 && saved?.board?.length === saved.solution.length) {
      Object.assign(nonoState, {
        difficulty: saved.difficulty || "medium",
        size: saved.size || saved.solution.length,
        solution: saved.solution,
        rowClues: saved.rowClues,
        colClues: saved.colClues,
        board: saved.board,
        inputMode: saved.inputMode === "cross" ? "cross" : "fill",
        mistakes: saved.mistakes || 0,
        elapsedSec: saved.elapsedSec || 0,
        gameOver: Boolean(saved.gameOver),
        won: Boolean(saved.won),
        hasUserInput: Boolean(saved.hasUserInput),
        updatedAt: hub.parseTs(saved.updatedAt) || Date.now()
      });
    } else {
      createFreshNonoGame("medium", false, false);
    }
  }

  function bindNonoPageEvents() {
    if (hub.pageType !== "nonogram") return;

    function endPointerDrag(e) {
      if (nonoState.activePointerId !== null && e && e.pointerId !== undefined && e.pointerId !== nonoState.activePointerId) {
        return;
      }
      nonoState.activePointerId = null;
      nonoState.dragAction = null;
      nonoState.visitedKeys.clear();
    }

    document.addEventListener("pointerup", endPointerDrag);
    document.addEventListener("pointercancel", endPointerDrag);
    document.addEventListener("contextmenu", (e) => {
      if (e.target.closest("#nono-board-container")) e.preventDefault();
    });

    document.querySelectorAll(".diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextD = btn.dataset.diff;
        if (nextD === nonoState.difficulty && !nonoState.gameOver && !nonoState.hasUserInput) return;
        hub.runWithForfeitGuard(
          async () => createFreshNonoGame(nextD, true, true),
          "노노그램에서 진행 중인 퍼즐이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다."
        );
      });
    });

    document.getElementById("btn-mode-fill")?.addEventListener("click", () => {
      nonoState.inputMode = "fill";
      renderNonoStatusAndControls();
    });

    document.getElementById("btn-mode-cross")?.addEventListener("click", () => {
      nonoState.inputMode = "cross";
      renderNonoStatusAndControls();
    });

    document.addEventListener("keydown", (e) => {
      if (hub.pageType !== "nonogram") return;
      if (!document.getElementById("modal-forfeit")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-result")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-help")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-stats")?.classList.contains("hidden")) return;

      if (e.code === "Space") {
        e.preventDefault();
        nonoState.inputMode = nonoState.inputMode === "fill" ? "cross" : "fill";
        renderNonoStatusAndControls();
      }
    });
  }

  bindNonoPageEvents();

  hub.registerGame("nonogram", {
    onUserDataLoaded({ userId, records, savedGame }) {
      try {
        const raw = localStorage.getItem(hub.getStorageKey("nonogram_stats", userId));
        if (raw) nonoState.stats = { ...createNonoStats(), ...JSON.parse(raw) };
      } catch (_) {}
      const nRecs = (records || []).filter((r) => r.game_type === "nonogram");
      if (nRecs.length > 0) rebuildStatsFromRecords(nRecs);
      applySavedNonoState(savedGame);
    },
    applySavedState: applySavedNonoState,
    getSnapshot() {
      return {
        difficulty: nonoState.difficulty,
        size: nonoState.size,
        solution: nonoState.solution,
        rowClues: nonoState.rowClues,
        colClues: nonoState.colClues,
        board: nonoState.board,
        inputMode: nonoState.inputMode,
        mistakes: nonoState.mistakes,
        elapsedSec: nonoState.elapsedSec,
        gameOver: nonoState.gameOver,
        won: nonoState.won,
        hasUserInput: nonoState.hasUserInput,
        updatedAt: nonoState.updatedAt
      };
    },
    updateLobbyBadge(saved) {
      const badge = document.getElementById("lobby-nonogram-status");
      if (!badge) return;
      const st = saved || nonoState;
      const diffLabel = NONO_DIFF[st.difficulty]?.label || "10×10";
      if (!st.gameOver && st.hasUserInput) {
        badge.textContent = `진행 중 (${diffLabel} · ${hub.formatSec(st.elapsedSec)})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-purple-600/25 text-purple-300 font-bold mb-1.5";
      } else {
        badge.textContent = `새 판 (${diffLabel})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    },
    renderAll() {
      renderNonoAll();
      if (!nonoState.gameOver) startNonoTimer();
    },
    onBeforeSignOut() {
      stopNonoTimer();
    },
    needsForfeit() {
      return !nonoState.gameOver && nonoState.hasUserInput;
    },
    getForfeitMessage(actionLabel) {
      return `노노그램에서 진행 중인 퍼즐이 있습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`;
    },
    async onForfeitConfirmed() {
      nonoState.gameOver = true;
      nonoState.won = false;
      stopNonoTimer();
      await recordNonoOutcome(false);
    },
    async startNewGame() {
      createFreshNonogramGame(nonoState.difficulty, true, true);
    },
    getHelpContent() {
      return {
        title: "노노그램 규칙",
        html: `
          <p>가로줄 왼쪽과 세로줄 위쪽에 적힌 숫자는 해당 줄에서 <strong>연속으로 칠해야 하는 칸의 개수</strong>를 순서대로 나타냅니다.</p>
          <p>숫자와 숫자 사이에는 <strong>최소 1칸 이상의 빈칸(X)</strong>이 있어야 합니다.</p>
          <p><strong>자동 편의 기능:</strong> 한 줄의 정답 칸을 모두 칠하면 숫자가 흐리게 완료 표시되며, 나머지 칸은 자동으로 <strong>X</strong> 처리됩니다.</p>
          <p><strong>실수 제한:</strong> 정답이 아닌 칸을 칠하면 실수 1회가 누적되며, 3회 실수 시 패배 처리됩니다.</p>
        `
      };
    },
    renderMyStats({ nickname, records, getWinRate, formatSec }) {
      const nRecs = (records || []).filter((r) => r.game_type === "nonogram");
      if (nRecs.length > 0) rebuildStatsFromRecords(nRecs);
      const allD = ["easy", "medium", "hard"];
      const totalWins = allD.reduce((a, k) => a + nonoState.stats[k].wins, 0);
      const totalPlayed = allD.reduce((a, k) => a + nonoState.stats[k].played, 0);
      const totalWinSec = allD.reduce((a, k) => a + (nonoState.stats[k].winSecSum || 0), 0);
      const bests = allD.map((k) => nonoState.stats[k].bestSec).filter((v) => v !== null);
      const bestOverall = bests.length > 0 ? Math.min(...bests) : null;
      const avgOverall = totalWins > 0 ? Math.round(totalWinSec / totalWins) : null;

      document.getElementById("stats-modal-title").textContent = "노노그램 전적 및 랭킹";
      document.getElementById("stats-user-label").textContent = `${nickname} · 총 ${totalPlayed}전 ${totalWins}승`;
      document.getElementById("st-wins").textContent = `${totalWins}승`;
      document.getElementById("st-winrate").textContent = `${getWinRate(totalWins, totalPlayed)}%`;
      document.getElementById("st-metric3-lbl").textContent = "최단 시간";
      document.getElementById("st-metric3").textContent = formatSec(bestOverall);
      document.getElementById("st-metric4-lbl").textContent = "평균 시간";
      document.getElementById("st-metric4").textContent = formatSec(avgOverall);

      const subCards = document.getElementById("stats-sub-cards");
      subCards.className = "grid grid-cols-3 gap-2 mb-4 text-xs";
      subCards.innerHTML = "";
      allD.forEach((d) => {
        const s = nonoState.stats[d];
        const dAvg = s.wins > 0 ? Math.round((s.winSecSum || 0) / s.wins) : null;
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2 text-center";
        el.innerHTML = `
          <div class="font-black text-purple-400 mb-1">${NONO_DIFF[d].label}</div>
          <div class="text-white font-bold">${s.wins}승 / ${s.played}전 (${getWinRate(s.wins, s.played)}%)</div>
          <div class="text-[10px] text-zinc-400 mt-0.5">최단 ${formatSec(s.bestSec)} · 평균 ${formatSec(dAvg)}</div>
        `;
        subCards.appendChild(el);
      });
      document.getElementById("word-dist-wrap")?.classList.add("hidden");
    },
    getRankingFilters() {
      return [
        { id: "all", label: "종합" },
        { id: "easy", label: "5×5" },
        { id: "medium", label: "10×10" },
        { id: "hard", label: "15×15" }
      ];
    },
    getRankingSorts() {
      return [
        { id: "wins", label: "승수 순" },
        { id: "winrate", label: "승률 순" },
        { id: "fastest", label: "최단시간 순" },
        { id: "avg_time", label: "평균시간 순" }
      ];
    }
  });
})();
