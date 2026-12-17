(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const NONO_DIFF = {
    easy:   { label: "5×5",   size: 5,  fillRatio: 0.56 },
    medium: { label: "10×10", size: 10, fillRatio: 0.54 },
    hard:   { label: "15×15", size: 15, fillRatio: 0.52 }
  };

  const MAX_MISTAKES = 3;

  function createNonogramStats() {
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
    board: [],
    mistakeCells: [],
    mistakes: 0,
    rowClues: [],
    colClues: [],
    markMode: "fill",
    elapsedSec: 0,
    gameOver: false,
    won: false,
    hasUserInput: false,
    updatedAt: 0,
    stats: createNonogramStats()
  };

  let nonoTimerId = null;
  let isDragging = false;
  let dragTargetVal = null;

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

  function computeLineClues(line) {
    const clues = [];
    let run = 0;
    for (const v of line) {
      if (v === 1) run++;
      else if (run > 0) {
        clues.push(run);
        run = 0;
      }
    }
    if (run > 0) clues.push(run);
    return clues.length > 0 ? clues : [0];
  }

  function buildCluesFromSolution(size, solution) {
    const rowClues = [];
    const colClues = [];
    for (let r = 0; r < size; r++) {
      rowClues.push(computeLineClues(solution.slice(r * size, (r + 1) * size)));
    }
    for (let c = 0; c < size; c++) {
      const col = [];
      for (let r = 0; r < size; r++) col.push(solution[r * size + c]);
      colClues.push(computeLineClues(col));
    }
    return { rowClues, colClues };
  }

  function generateNonogramPuzzle(diff) {
    const cfg = NONO_DIFF[diff] || NONO_DIFF.medium;
    const size = cfg.size;
    const total = size * size;
    const solution = new Array(total).fill(0);

    for (let i = 0; i < total; i++) {
      solution[i] = Math.random() < cfg.fillRatio ? 1 : 0;
    }

    for (let r = 0; r < size; r++) {
      const row = solution.slice(r * size, (r + 1) * size);
      if (row.every((v) => v === 0)) solution[r * size + Math.floor(Math.random() * size)] = 1;
    }
    for (let c = 0; c < size; c++) {
      let hasOne = false;
      for (let r = 0; r < size; r++) {
        if (solution[r * size + c] === 1) {
          hasOne = true;
          break;
        }
      }
      if (!hasOne) solution[Math.floor(Math.random() * size) * size + c] = 1;
    }

    const { rowClues, colClues } = buildCluesFromSolution(size, solution);
    return { size, solution, rowClues, colClues };
  }

  function isRowComplete(r) {
    const size = nonoState.size;
    for (let c = 0; c < size; c++) {
      const i = r * size + c;
      if (nonoState.solution[i] === 1 && nonoState.board[i] !== 1) return false;
    }
    return true;
  }

  function isColComplete(c) {
    const size = nonoState.size;
    for (let r = 0; r < size; r++) {
      const i = r * size + c;
      if (nonoState.solution[i] === 1 && nonoState.board[i] !== 1) return false;
    }
    return true;
  }

  function autoFillCompletedLines() {
    const size = nonoState.size;
    for (let r = 0; r < size; r++) {
      if (!isRowComplete(r)) continue;
      for (let c = 0; c < size; c++) {
        const i = r * size + c;
        if (nonoState.solution[i] !== 1 && nonoState.board[i] === 0) {
          nonoState.board[i] = 2;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      if (!isColComplete(c)) continue;
      for (let r = 0; r < size; r++) {
        const i = r * size + c;
        if (nonoState.solution[i] !== 1 && nonoState.board[i] === 0) {
          nonoState.board[i] = 2;
        }
      }
    }
  }

  function rebuildStatsFromRecords(rows) {
    const nextStats = createNonogramStats();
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
      if (uid) localStorage.setItem(hub.getStorageKey("nonogram_stats", uid), JSON.stringify(nextStats));
    } catch (_) {}
  }

  function createFreshNonogramGame(diff = nonoState.difficulty, shouldPersist = true, shouldRender = true) {
    nonoState.difficulty = diff;
    const { size, solution, rowClues, colClues } = generateNonogramPuzzle(diff);
    nonoState.size = size;
    nonoState.solution = solution;
    nonoState.board = new Array(size * size).fill(0);
    nonoState.mistakeCells = [];
    nonoState.mistakes = 0;
    nonoState.rowClues = rowClues;
    nonoState.colClues = colClues;
    nonoState.markMode = "fill";
    nonoState.elapsedSec = 0;
    nonoState.gameOver = false;
    nonoState.won = false;
    nonoState.hasUserInput = false;
    nonoState.updatedAt = Date.now();

    if (shouldRender && hub.pageType === "nonogram") {
      renderNonoAll();
      startNonoTimer();
    }
    if (shouldPersist) hub.persistActiveBundle();
  }

  function isNonoSolved() {
    const total = nonoState.size * nonoState.size;
    for (let i = 0; i < total; i++) {
      const filled = nonoState.board[i] === 1;
      const target = nonoState.solution[i] === 1;
      if (filled !== target) return false;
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
      if (uid) localStorage.setItem(hub.getStorageKey("nonogram_stats", uid), JSON.stringify(nonoState.stats));
    } catch (_) {}

    await hub.insertRecordToSupabase({
      game_type: "nonogram",
      mode: d,
      target_word: NONO_DIFF[d]?.label || "노노그램",
      attempts: nonoState.board.filter((v) => v === 1).length,
      is_win: won,
      clear_seconds: won ? nonoState.elapsedSec : null
    });
  }

  function openNonoResultModal() {
    const st = nonoState.stats[nonoState.difficulty];
    const avgSec = st.wins > 0 ? Math.round((st.winSecSum || 0) / st.wins) : null;

    document.getElementById("result-emoji").textContent = nonoState.won ? "🎨" : "💥";
    document.getElementById("result-title").textContent = nonoState.won ? "노노그램 완성!" : "실수 3회 초과 (패배)";
    document.getElementById("result-subtitle").textContent = nonoState.won
      ? `${NONO_DIFF[nonoState.difficulty].label} 퍼즐을 ${hub.formatSec(nonoState.elapsedSec)} 만에 완성했습니다.`
      : `실수가 ${MAX_MISTAKES}회에 도달해 판이 종료되었습니다.`;

    document.getElementById("result-extra-box")?.classList.add("hidden");
    document.getElementById("res-lbl1").textContent = "승수 · 승률";
    document.getElementById("res-col1").textContent = `${st.wins}승 (${hub.getWinRate(st.wins, st.played)}%)`;
    document.getElementById("res-lbl2").textContent = "최단 기록";
    document.getElementById("res-col2").textContent = hub.formatSec(st.bestSec);
    document.getElementById("res-lbl3").textContent = "평균 시간";
    document.getElementById("res-col3").textContent = hub.formatSec(avgSec);

    const nextBtn = document.getElementById("btn-modal-next");
    if (nextBtn) {
      nextBtn.textContent = "다음 노노그램";
      nextBtn.onclick = () => {
        hub.closeAllModals();
        createFreshNonogramGame(nonoState.difficulty, true, true);
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function finishNonoGame(won) {
    nonoState.gameOver = true;
    nonoState.won = won;
    nonoState.updatedAt = Date.now();
    stopNonoTimer();
    renderNonoAll();

    await recordNonoOutcome(won);
    await hub.persistActiveBundle();
    setTimeout(() => openNonoResultModal(), 240);
  }

  function getProgressPercent() {
    const targetOnes = nonoState.solution.filter((v) => v === 1).length;
    if (targetOnes === 0) return 0;
    let matched = 0;
    for (let i = 0; i < nonoState.solution.length; i++) {
      if (nonoState.solution[i] === 1 && nonoState.board[i] === 1) matched++;
    }
    return Math.min(100, Math.round((matched / targetOnes) * 100));
  }

  function applyCellAction(idx, forceVal = null) {
    if (nonoState.gameOver || hub.pageType !== "nonogram") return;
    if (idx < 0 || idx >= nonoState.size * nonoState.size) return;

    const desiredVal = forceVal !== null
      ? forceVal
      : (nonoState.markMode === "cross"
          ? (nonoState.board[idx] === 2 ? 0 : 2)
          : (nonoState.board[idx] === 1 ? 0 : 1));

    if (nonoState.board[idx] === desiredVal) return;

    nonoState.board[idx] = desiredVal;
    nonoState.hasUserInput = true;
    nonoState.updatedAt = Date.now();

    let hitMaxMistakes = false;
    if (desiredVal === 1 && nonoState.solution[idx] !== 1) {
      if (!Array.isArray(nonoState.mistakeCells)) nonoState.mistakeCells = [];
      if (!nonoState.mistakeCells.includes(idx)) {
        nonoState.mistakeCells.push(idx);
        nonoState.mistakes = Math.min(MAX_MISTAKES, (nonoState.mistakes || 0) + 1);
        if (nonoState.mistakes >= MAX_MISTAKES) {
          hitMaxMistakes = true;
        }
      }
    }

    autoFillCompletedLines();
    renderNonoBoard();
    renderNonoStatusBar();

    if (hitMaxMistakes) {
      finishNonoGame(false);
      return;
    }

    if (isNonoSolved()) {
      finishNonoGame(true);
    } else {
      hub.persistActiveBundle();
    }
  }

  function renderNonoStatusBar() {
    if (hub.pageType !== "nonogram") return;
    document.querySelectorAll(".diff-btn").forEach((btn) => {
      const active = btn.dataset.diff === nonoState.difficulty;
      btn.className = active
        ? "diff-btn px-2 py-1 rounded-lg font-bold transition bg-zinc-700 text-white whitespace-nowrap"
        : "diff-btn px-2 py-1 rounded-lg font-bold transition text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const mBadge = document.getElementById("nono-mistakes-badge");
    if (mBadge) {
      mBadge.textContent = `실수 ${nonoState.mistakes || 0}/${MAX_MISTAKES}`;
      mBadge.className = (nonoState.mistakes || 0) >= MAX_MISTAKES - 1
        ? "px-1.5 py-1 rounded-lg bg-rose-950/80 border border-rose-500/50 text-rose-300 text-[11px] font-bold tabular-nums whitespace-nowrap"
        : "px-1.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px] font-bold tabular-nums whitespace-nowrap";
    }

    const pBadge = document.getElementById("nono-progress-badge");
    if (pBadge) pBadge.textContent = `${getProgressPercent()}%`;

    const tBadge = document.getElementById("nono-timer-badge");
    if (tBadge) tBadge.textContent = hub.formatSec(nonoState.elapsedSec);

    const fillBtn = document.getElementById("btn-mode-fill");
    const crossBtn = document.getElementById("btn-mode-cross");
    if (fillBtn) {
      fillBtn.className = nonoState.markMode === "fill"
        ? "py-3 rounded-xl bg-emerald-600 text-white border border-emerald-400/50 shadow-md transition flex items-center justify-center gap-2 font-extrabold text-xs sm:text-sm"
        : "py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition flex items-center justify-center gap-2 font-extrabold text-xs sm:text-sm";
    }
    if (crossBtn) {
      crossBtn.className = nonoState.markMode === "cross"
        ? "py-3 rounded-xl bg-rose-600 text-white border border-rose-400/50 shadow-md transition flex items-center justify-center gap-2 font-extrabold text-xs sm:text-sm"
        : "py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition flex items-center justify-center gap-2 font-extrabold text-xs sm:text-sm";
    }
  }

  function renderNonoBoard() {
    const container = document.getElementById("nono-board-container");
    if (!container) return;

    const size = nonoState.size;
    if (!Array.isArray(nonoState.solution) || nonoState.solution.length !== size * size) {
      createFreshNonogramGame(nonoState.difficulty, false, false);
    }

    const maxRowClueLen = Math.max(1, ...nonoState.rowClues.map((c) => c.length));
    const maxColClueLen = Math.max(1, ...nonoState.colClues.map((c) => c.length));

    const rowClueWidth = size >= 15 ? "72px" : size >= 10 ? `${Math.max(54, maxRowClueLen * 16 + 10)}px` : "56px";
    const colClueHeight = `${Math.max(44, maxColClueLen * 14 + 10)}px`;

    container.innerHTML = "";
    const wrapper = document.createElement("div");
    wrapper.className = "nono-wrapper";
    wrapper.style.gridTemplateColumns = `${rowClueWidth} repeat(${size}, minmax(0, 1fr))`;
    wrapper.style.gridTemplateRows = `${colClueHeight} repeat(${size}, minmax(0, 1fr))`;

    const corner = document.createElement("div");
    corner.className = "bg-[#141416] border-r-2 border-r-[#52525b] border-b-2 border-b-[#52525b]";
    wrapper.appendChild(corner);

    const clueFontCls = size >= 15 ? "text-[9px]" : size >= 10 ? "text-[10px]" : "text-xs";
    for (let c = 0; c < size; c++) {
      const colDone = isColComplete(c);
      const colEl = document.createElement("div");
      colEl.className = [
        "clue-col",
        clueFontCls,
        colDone ? "text-zinc-600 line-through opacity-50" : "text-zinc-200",
        (c + 1) % 5 === 0 && c !== size - 1 ? "bold-right" : "",
        c === size - 1 ? "last-col" : ""
      ].filter(Boolean).join(" ");
      colEl.innerHTML = (nonoState.colClues[c] || [0]).map((n) => `<span>${n}</span>`).join("");
      wrapper.appendChild(colEl);
    }

    const cellTextCls = size >= 15 ? "text-xs" : size >= 10 ? "text-sm" : "text-lg sm:text-xl";
    for (let r = 0; r < size; r++) {
      const rowDone = isRowComplete(r);
      const rowEl = document.createElement("div");
      rowEl.className = [
        "clue-row",
        clueFontCls,
        rowDone ? "text-zinc-600 line-through opacity-50" : "text-zinc-200",
        (r + 1) % 5 === 0 && r !== size - 1 ? "bold-bottom" : "",
        r === size - 1 ? "last-row" : ""
      ].filter(Boolean).join(" ");
      rowEl.textContent = (nonoState.rowClues[r] || [0]).join(" ");
      wrapper.appendChild(rowEl);

      for (let c = 0; c < size; c++) {
        const i = r * size + c;
        const v = nonoState.board[i];
        const isWrongFill = v === 1 && nonoState.solution[i] !== 1;
        const cell = document.createElement("button");
        cell.type = "button";
        cell.id = `ncell-${i}`;
        cell.className = [
          "nono-cell",
          cellTextCls,
          isWrongFill
            ? "bg-rose-500 text-white font-black"
            : v === 1
              ? "bg-emerald-500 text-zinc-950 font-black"
              : v === 2
                ? "bg-zinc-900 text-rose-400 font-black"
                : "bg-zinc-950 hover:bg-zinc-800/80 text-zinc-400",
          (c + 1) % 5 === 0 && c !== size - 1 ? "bold-right" : "",
          (r + 1) % 5 === 0 && r !== size - 1 ? "bold-bottom" : "",
          c === size - 1 ? "last-col" : "",
          r === size - 1 ? "last-row" : ""
        ].filter(Boolean).join(" ");
        cell.innerHTML = v === 2 ? `<span class="cell-mark">×</span>` : "";

        cell.addEventListener("pointerdown", (e) => {
          if (nonoState.gameOver) return;
          e.preventDefault();
          isDragging = true;
          const target = e.button === 2
            ? (v === 2 ? 0 : 2)
            : (nonoState.markMode === "cross" ? (v === 2 ? 0 : 2) : (v === 1 ? 0 : 1));
          dragTargetVal = target;
          applyCellAction(i, target);
        });

        cell.addEventListener("pointerenter", () => {
          if (!isDragging || dragTargetVal === null || nonoState.gameOver) return;
          applyCellAction(i, dragTargetVal);
        });

        cell.addEventListener("contextmenu", (e) => e.preventDefault());
        wrapper.appendChild(cell);
      }
    }

    container.appendChild(wrapper);
  }

  function renderNonoAll() {
    renderNonoStatusBar();
    renderNonoBoard();
  }

  function applySavedNonoState(saved) {
    if (saved?.solution?.length && saved?.board?.length) {
      const diff = ["easy", "medium", "hard"].includes(saved.difficulty) ? saved.difficulty : "medium";
      const size = saved.size || NONO_DIFF[diff].size;
      const clues = buildCluesFromSolution(size, saved.solution);
      const savedMistakeCells = Array.isArray(saved.mistakeCells) ? saved.mistakeCells : [];
      const savedMistakes = Number.isFinite(Number(saved.mistakes))
        ? Math.min(MAX_MISTAKES, Math.max(0, Number(saved.mistakes)))
        : savedMistakeCells.length;

      Object.assign(nonoState, {
        difficulty: diff,
        size,
        solution: saved.solution,
        board: saved.board,
        mistakeCells: savedMistakeCells,
        mistakes: savedMistakes,
        rowClues: clues.rowClues,
        colClues: clues.colClues,
        markMode: saved.markMode === "cross" ? "cross" : "fill",
        elapsedSec: saved.elapsedSec || 0,
        gameOver: Boolean(saved.gameOver),
        won: Boolean(saved.won),
        hasUserInput: Boolean(saved.hasUserInput),
        updatedAt: hub.parseTs(saved.updatedAt) || Date.now()
      });
      autoFillCompletedLines();
    } else {
      createFreshNonogramGame("medium", false, false);
    }
  }

  function bindNonoPageEvents() {
    if (hub.pageType !== "nonogram") return;
    document.querySelectorAll(".diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextD = btn.dataset.diff;
        if (nextD === nonoState.difficulty && !nonoState.gameOver && !nonoState.hasUserInput) return;
        hub.runWithForfeitGuard(
          async () => createFreshNonogramGame(nextD, true, true),
          "노노그램에서 진행 중인 판이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다."
        );
      });
    });

    document.getElementById("btn-mode-fill")?.addEventListener("click", () => {
      nonoState.markMode = "fill";
      renderNonoStatusBar();
    });

    document.getElementById("btn-mode-cross")?.addEventListener("click", () => {
      nonoState.markMode = "cross";
      renderNonoStatusBar();
    });

    document.getElementById("btn-nono-clear")?.addEventListener("click", () => {
      if (nonoState.gameOver) return;
      nonoState.board = new Array(nonoState.size * nonoState.size).fill(0);
      nonoState.updatedAt = Date.now();
      renderNonoBoard();
      hub.persistActiveBundle();
    });

    window.addEventListener("pointerup", () => {
      isDragging = false;
      dragTargetVal = null;
    });
  }

  bindNonoPageEvents();

  hub.registerGame("nonogram", {
    onUserDataLoaded({ userId, records, savedGame }) {
      try {
        const raw = localStorage.getItem(hub.getStorageKey("nonogram_stats", userId));
        if (raw) nonoState.stats = { ...createNonogramStats(), ...JSON.parse(raw) };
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
        board: nonoState.board,
        mistakeCells: nonoState.mistakeCells,
        mistakes: nonoState.mistakes,
        markMode: nonoState.markMode,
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
      return `노노그램에서 진행 중인 판이 있습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`;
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
          <p>가로·세로 줄 끝에 적힌 숫자 힌트를 보고 연속으로 칠할 칸 수를 맞춰 그림을 완성하는 퍼즐입니다.</p>
          <p><strong>자동 완성 표시:</strong> 한 줄의 정답 칸을 모두 칠하면 남은 빈 칸은 자동으로 <strong>×</strong>로 채워지고 해당 줄 숫자가 흐리게 표시됩니다.</p>
          <p><strong>실수 제한:</strong> 정답이 아닌 칸을 칠하면 실수가 올라가며, 실수 <strong>${MAX_MISTAKES}회</strong>가 되면 패배합니다.</p>
        `
      };
    },
    renderMyStats({ nickname, records, getWinRate, formatSec }) {
      const nRecs = (records || []).filter((r) => r.game_type === "nonogram");
      if (nRecs.length > 0) rebuildStatsFromRecords(nRecs);

      const allD = ["easy", "medium", "hard"];
      const totalWins = allD.reduce((a, k) => a + (nonoState.stats[k]?.wins || 0), 0);
      const totalPlayed = allD.reduce((a, k) => a + (nonoState.stats[k]?.played || 0), 0);
      const totalWinSec = allD.reduce((a, k) => a + (nonoState.stats[k]?.winSecSum || 0), 0);
      const bests = allD.map((k) => nonoState.stats[k]?.bestSec).filter((v) => v !== null && v !== undefined);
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
      if (subCards) {
        subCards.className = "grid grid-cols-3 gap-2 mb-3 text-xs";
        subCards.innerHTML = "";
        allD.forEach((d) => {
          const s = nonoState.stats[d] || { played: 0, wins: 0, bestSec: null, winSecSum: 0 };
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
      }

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
