(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const SUDOKU_DIFF = {
    easy:   { label: "쉬움",   holes: 36 },
    medium: { label: "보통",   holes: 45 },
    hard:   { label: "어려움", holes: 53 }
  };

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function isSafeSudoku(grid, r, c, num) {
    for (let i = 0; i < 9; i++) {
      if (grid[r][i] === num || grid[i][c] === num) return false;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (grid[br + i][bc + j] === num) return false;
      }
    }
    return true;
  }

  function fillSudokuSolution(grid) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] === 0) {
          for (const num of shuffleArr([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
            if (isSafeSudoku(grid, r, c, num)) {
              grid[r][c] = num;
              if (fillSudokuSolution(grid)) return true;
              grid[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  function countSolutions(grid, limit = 2) {
    let emptyR = -1;
    let emptyC = -1;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] === 0) {
          emptyR = r;
          emptyC = c;
          break;
        }
      }
      if (emptyR !== -1) break;
    }
    if (emptyR === -1) return 1;

    let total = 0;
    for (let num = 1; num <= 9; num++) {
      if (isSafeSudoku(grid, emptyR, emptyC, num)) {
        grid[emptyR][emptyC] = num;
        total += countSolutions(grid, limit - total);
        grid[emptyR][emptyC] = 0;
        if (total >= limit) return total;
      }
    }
    return total;
  }

  function generateSudokuPuzzle(diff) {
    const solution = Array.from({ length: 9 }, () => Array(9).fill(0));
    fillSudokuSolution(solution);
    const puzzle = solution.map((r) => [...r]);
    const targetHoles = SUDOKU_DIFF[diff]?.holes || 45;
    let removed = 0;
    let checked = 0;

    for (const pos of shuffleArr(Array.from({ length: 81 }, (_, i) => i))) {
      if (removed >= targetHoles || checked >= 140) break;
      checked++;
      const r = Math.floor(pos / 9);
      const c = pos % 9;
      const backup = puzzle[r][c];
      if (backup === 0) continue;
      puzzle[r][c] = 0;
      if (countSolutions(puzzle.map((row) => [...row]), 2) === 1) removed++;
      else puzzle[r][c] = backup;
    }
    return { puzzle, solution };
  }

  function createSudokuStats() {
    return {
      easy:   { played: 0, wins: 0, bestSec: null },
      medium: { played: 0, wins: 0, bestSec: null },
      hard:   { played: 0, wins: 0, bestSec: null }
    };
  }

  const sudokuState = {
    difficulty: "medium",
    puzzle: [],
    solution: [],
    board: [],
    notes: [],
    selected: { r: 0, c: 0 },
    noteMode: false,
    mistakes: 0,
    maxMistakes: 3,
    hintsLeft: 2,
    elapsedSec: 0,
    gameOver: false,
    won: false,
    hasUserInput: false,
    updatedAt: 0,
    stats: createSudokuStats()
  };

  let sudokuTimerId = null;

  function stopSudokuTimer() {
    if (sudokuTimerId) {
      clearInterval(sudokuTimerId);
      sudokuTimerId = null;
    }
  }

  function startSudokuTimer() {
    stopSudokuTimer();
    if (hub.pageType !== "sudoku") return;
    sudokuTimerId = setInterval(() => {
      if (sudokuState.gameOver || document.hidden) return;
      sudokuState.elapsedSec += 1;
      const badge = document.getElementById("sudoku-timer-badge");
      if (badge) badge.textContent = hub.formatSec(sudokuState.elapsedSec);
      if (sudokuState.elapsedSec % 5 === 0) {
        sudokuState.updatedAt = Date.now();
        hub.persistActiveBundle();
      }
    }, 1000);
  }

  function rebuildStatsFromRecords(rows) {
    const nextStats = createSudokuStats();
    for (const r of rows) {
      if (r.game_type !== "sudoku") continue;
      const d = ["easy", "medium", "hard"].includes(r.mode) ? r.mode : "medium";
      nextStats[d].played += 1;
      if (Boolean(r.is_win)) {
        nextStats[d].wins += 1;
        const sec = Number(r.clear_seconds);
        if (!Number.isNaN(sec) && sec >= 0) {
          if (nextStats[d].bestSec === null || sec < nextStats[d].bestSec) {
            nextStats[d].bestSec = sec;
          }
        }
      }
    }
    sudokuState.stats = nextStats;
    try {
      const uid = hub.getCurrentUser()?.id;
      localStorage.setItem(hub.getStorageKey("sudoku_stats", uid), JSON.stringify(nextStats));
    } catch (_) {}
  }

  function createFreshSudokuGame(diff = sudokuState.difficulty, shouldPersist = true, shouldRender = true) {
    sudokuState.difficulty = diff;
    const { puzzle, solution } = generateSudokuPuzzle(diff);
    sudokuState.puzzle = puzzle;
    sudokuState.solution = solution;
    sudokuState.board = puzzle.map((r) => [...r]);
    sudokuState.notes = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => []));
    sudokuState.selected = { r: 0, c: 0 };
    sudokuState.mistakes = 0;
    sudokuState.hintsLeft = 2;
    sudokuState.elapsedSec = 0;
    sudokuState.gameOver = false;
    sudokuState.won = false;
    sudokuState.hasUserInput = false;
    sudokuState.updatedAt = Date.now();

    if (shouldRender && hub.pageType === "sudoku") {
      renderSudokuAll();
      startSudokuTimer();
    }
    if (shouldPersist) hub.persistActiveBundle();
  }

  function clearSudokuPeersNotes(r, c, num) {
    for (let i = 0; i < 9; i++) {
      sudokuState.notes[r][i] = sudokuState.notes[r][i].filter((n) => n !== num);
      sudokuState.notes[i][c] = sudokuState.notes[i][c].filter((n) => n !== num);
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        sudokuState.notes[br + i][bc + j] = sudokuState.notes[br + i][bc + j].filter((n) => n !== num);
      }
    }
  }

  async function recordSudokuOutcome(won) {
    const d = sudokuState.difficulty;
    sudokuState.stats[d].played += 1;
    if (won) {
      sudokuState.stats[d].wins += 1;
      if (sudokuState.stats[d].bestSec === null || sudokuState.elapsedSec < sudokuState.stats[d].bestSec) {
        sudokuState.stats[d].bestSec = sudokuState.elapsedSec;
      }
    }
    try {
      const uid = hub.getCurrentUser()?.id;
      localStorage.setItem(hub.getStorageKey("sudoku_stats", uid), JSON.stringify(sudokuState.stats));
    } catch (_) {}

    await hub.insertRecordToSupabase({
      game_type: "sudoku",
      mode: d,
      target_word: "스도쿠",
      attempts: sudokuState.mistakes,
      is_win: won,
      clear_seconds: won ? sudokuState.elapsedSec : null
    });
  }

  function openSudokuResultModal() {
    const st = sudokuState.stats[sudokuState.difficulty];
    document.getElementById("result-emoji").textContent = sudokuState.won ? "🎉" : "💥";
    document.getElementById("result-title").textContent = sudokuState.won ? "스도쿠 완성!" : "실수 3회 초과";
    document.getElementById("result-subtitle").textContent = sudokuState.won
      ? `${SUDOKU_DIFF[sudokuState.difficulty].label} 난이도를 ${hub.formatSec(sudokuState.elapsedSec)} 만에 클리어했습니다.`
      : "3번의 실수로 이번 판이 종료되었습니다.";

    document.getElementById("result-extra-box")?.classList.add("hidden");
    document.getElementById("res-lbl1").textContent = "승수";
    document.getElementById("res-col1").textContent = `${st.wins}승`;
    document.getElementById("res-lbl2").textContent = "승률";
    document.getElementById("res-col2").textContent = `${hub.getWinRate(st.wins, st.played)}%`;
    document.getElementById("res-lbl3").textContent = "최단 기록";
    document.getElementById("res-col3").textContent = hub.formatSec(st.bestSec);

    const nextBtn = document.getElementById("btn-modal-next");
    if (nextBtn) {
      nextBtn.textContent = "다음 퍼즐";
      nextBtn.onclick = () => {
        hub.closeAllModals();
        createFreshSudokuGame(sudokuState.difficulty, true, true);
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function finishSudokuGame(won) {
    sudokuState.gameOver = true;
    sudokuState.won = won;
    sudokuState.updatedAt = Date.now();
    stopSudokuTimer();
    await recordSudokuOutcome(won);
    await hub.persistActiveBundle();
    setTimeout(() => openSudokuResultModal(), 280);
  }

  function checkSudokuSolved() {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (sudokuState.board[r][c] !== sudokuState.solution[r][c]) return;
      }
    }
    finishSudokuGame(true);
  }

  async function handleSudokuNumber(num) {
    if (sudokuState.gameOver || hub.pageType !== "sudoku") return;
    const { r, c } = sudokuState.selected;
    if (sudokuState.puzzle[r][c] !== 0) {
      hub.showToast("초기 고정 숫자는 변경할 수 없습니다.");
      return;
    }
    sudokuState.hasUserInput = true;
    sudokuState.updatedAt = Date.now();

    if (sudokuState.noteMode) {
      if (sudokuState.board[r][c] !== 0) return;
      const idx = sudokuState.notes[r][c].indexOf(num);
      if (idx >= 0) sudokuState.notes[r][c].splice(idx, 1);
      else {
        sudokuState.notes[r][c].push(num);
        sudokuState.notes[r][c].sort((a, b) => a - b);
      }
      renderSudokuBoard();
      hub.persistActiveBundle();
      return;
    }

    if (sudokuState.solution[r][c] === num) {
      sudokuState.board[r][c] = num;
      sudokuState.notes[r][c] = [];
      clearSudokuPeersNotes(r, c, num);
      renderSudokuAll();
      hub.persistActiveBundle();
      checkSudokuSolved();
    } else {
      sudokuState.mistakes += 1;
      renderSudokuStatusBar();
      const cell = document.getElementById(`scell-${r}-${c}`);
      if (cell) {
        cell.classList.remove("cell-shake");
        void cell.offsetWidth;
        cell.classList.add("cell-shake");
      }
      if (sudokuState.mistakes >= sudokuState.maxMistakes) await finishSudokuGame(false);
      else {
        hub.showToast(`틀렸습니다! (실수 ${sudokuState.mistakes}/${sudokuState.maxMistakes})`);
        hub.persistActiveBundle();
      }
    }
  }

  function handleSudokuErase() {
    if (sudokuState.gameOver || hub.pageType !== "sudoku") return;
    const { r, c } = sudokuState.selected;
    if (sudokuState.puzzle[r][c] !== 0) return;
    sudokuState.board[r][c] = 0;
    sudokuState.notes[r][c] = [];
    sudokuState.updatedAt = Date.now();
    renderSudokuAll();
    hub.persistActiveBundle();
  }

  function handleSudokuHint() {
    if (sudokuState.gameOver || hub.pageType !== "sudoku") return;
    if (sudokuState.hintsLeft <= 0) {
      hub.showToast("남은 힌트가 없습니다.");
      return;
    }
    const { r, c } = sudokuState.selected;
    if (sudokuState.board[r][c] === sudokuState.solution[r][c]) {
      hub.showToast("빈 칸이나 오답 칸을 먼저 선택해 주세요.");
      return;
    }
    sudokuState.hintsLeft -= 1;
    sudokuState.hasUserInput = true;
    sudokuState.updatedAt = Date.now();
    const ans = sudokuState.solution[r][c];
    sudokuState.board[r][c] = ans;
    sudokuState.notes[r][c] = [];
    clearSudokuPeersNotes(r, c, ans);
    renderSudokuAll();
    hub.persistActiveBundle();
    checkSudokuSolved();
  }

  function renderSudokuStatusBar() {
    if (hub.pageType !== "sudoku") return;
    document.querySelectorAll(".diff-btn").forEach((b) => {
      b.className = b.dataset.diff === sudokuState.difficulty
        ? "diff-btn px-2 py-1 rounded-lg font-bold transition bg-zinc-700 text-white whitespace-nowrap"
        : "diff-btn px-2 py-1 rounded-lg font-bold transition text-zinc-400 hover:text-white whitespace-nowrap";
    });
    const mBadge = document.getElementById("sudoku-mistakes-badge");
    if (mBadge) mBadge.textContent = `실수 ${sudokuState.mistakes}/${sudokuState.maxMistakes}`;
    const tBadge = document.getElementById("sudoku-timer-badge");
    if (tBadge) tBadge.textContent = hub.formatSec(sudokuState.elapsedSec);
    const hCount = document.getElementById("sudoku-hint-count");
    if (hCount) hCount.textContent = sudokuState.hintsLeft;

    const noteBtn = document.getElementById("btn-sudoku-note");
    const pill = document.getElementById("sudoku-note-pill");
    if (noteBtn && pill) {
      if (sudokuState.noteMode) {
        noteBtn.className = "py-2.5 rounded-xl bg-emerald-600/25 text-emerald-300 border border-emerald-500/50 transition flex items-center justify-center gap-1.5";
        pill.textContent = "ON";
        pill.className = "text-[10px] px-1.5 py-0.5 rounded bg-emerald-600 text-white";
      } else {
        noteBtn.className = "py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-200 border border-zinc-700 transition flex items-center justify-center gap-1.5";
        pill.textContent = "OFF";
        pill.className = "text-[10px] px-1.5 py-0.5 rounded bg-zinc-700 text-zinc-300";
      }
    }
  }

  function renderSudokuBoard() {
    const boardEl = document.getElementById("sudoku-board");
    if (!boardEl) return;
    boardEl.innerHTML = "";
    const { r: sr, c: sc } = sudokuState.selected;
    const selVal = sudokuState.board[sr]?.[sc] || 0;
    const sBoxR = Math.floor(sr / 3);
    const sBoxC = Math.floor(sc / 3);

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement("div");
        cell.id = `scell-${r}-${c}`;
        const isGiven = sudokuState.puzzle[r][c] !== 0;
        const val = sudokuState.board[r][c];
        const isSel = r === sr && c === sc;
        const isPeer = r === sr || c === sc || (Math.floor(r / 3) === sBoxR && Math.floor(c / 3) === sBoxC);
        const isSame = selVal !== 0 && val === selVal;

        let bg = "bg-zinc-900/90 hover:bg-zinc-800/80";
        if (isSel) bg = "bg-emerald-600/40 ring-2 ring-inset ring-emerald-400";
        else if (isSame) bg = "bg-emerald-500/25";
        else if (isPeer) bg = "bg-zinc-800/75";

        const borders = [
          (c === 2 || c === 5) ? "box-right" : "",
          (r === 2 || r === 5) ? "box-bottom" : ""
        ].join(" ");

        cell.className = `sudoku-cell ${bg} ${borders} text-lg sm:text-2xl font-black`;

        if (val !== 0) {
          cell.textContent = val;
          cell.classList.add(isGiven ? "text-zinc-100" : "text-emerald-400");
        } else if (sudokuState.notes[r][c]?.length > 0) {
          const nGrid = document.createElement("div");
          nGrid.className = "notes-grid";
          for (let n = 1; n <= 9; n++) {
            const s = document.createElement("span");
            s.className = "note-digit";
            s.textContent = sudokuState.notes[r][c].includes(n) ? n : "";
            nGrid.appendChild(s);
          }
          cell.appendChild(nGrid);
        }

        cell.addEventListener("click", () => {
          sudokuState.selected = { r, c };
          renderSudokuBoard();
        });
        boardEl.appendChild(cell);
      }
    }
  }

  function renderSudokuNumpad() {
    const pad = document.getElementById("sudoku-numpad");
    if (!pad) return;
    pad.innerHTML = "";
    const counts = Array(10).fill(0);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = sudokuState.board[r]?.[c] || 0;
        if (v >= 1 && v <= 9) counts[v] += 1;
      }
    }
    for (let n = 1; n <= 9; n++) {
      const btn = document.createElement("button");
      btn.type = "button";
      const done = counts[n] >= 9;
      btn.className = done
        ? "h-12 sm:h-13 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-600 font-black flex flex-col items-center justify-center"
        : "h-12 sm:h-13 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-black flex flex-col items-center justify-center transition";
      btn.innerHTML = `<span class="text-base sm:text-lg leading-none">${n}</span><span class="text-[10px] text-zinc-400 mt-0.5">${Math.max(0, 9 - counts[n])}</span>`;
      btn.addEventListener("click", () => handleSudokuNumber(n));
      pad.appendChild(btn);
    }
  }

  function renderSudokuAll() {
    renderSudokuStatusBar();
    renderSudokuBoard();
    renderSudokuNumpad();
  }

  function applySavedSudokuState(saved) {
    if (saved?.puzzle?.length === 9) {
      Object.assign(sudokuState, {
        difficulty: saved.difficulty || "medium",
        puzzle: saved.puzzle,
        solution: saved.solution,
        board: saved.board,
        notes: saved.notes || Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => [])),
        selected: saved.selected || { r: 0, c: 0 },
        mistakes: saved.mistakes || 0,
        hintsLeft: saved.hintsLeft ?? 2,
        elapsedSec: saved.elapsedSec || 0,
        gameOver: Boolean(saved.gameOver),
        won: Boolean(saved.won),
        hasUserInput: Boolean(saved.hasUserInput),
        updatedAt: hub.parseTs(saved.updatedAt) || Date.now()
      });
    } else {
      createFreshSudokuGame("medium", false, false);
    }
  }

  function bindSudokuPageEvents() {
    if (hub.pageType !== "sudoku") return;
    document.querySelectorAll(".diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextD = btn.dataset.diff;
        if (nextD === sudokuState.difficulty && !sudokuState.gameOver && !sudokuState.hasUserInput) return;
        hub.runWithForfeitGuard(
          async () => createFreshSudokuGame(nextD, true, true),
          "스도쿠에서 숫자를 입력한 판이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다."
        );
      });
    });

    document.getElementById("btn-sudoku-erase")?.addEventListener("click", handleSudokuErase);
    document.getElementById("btn-sudoku-hint")?.addEventListener("click", handleSudokuHint);
    document.getElementById("btn-sudoku-note")?.addEventListener("click", () => {
      sudokuState.noteMode = !sudokuState.noteMode;
      renderSudokuStatusBar();
    });

    document.addEventListener("keydown", (e) => {
      if (hub.pageType !== "sudoku") return;
      if (!document.getElementById("modal-forfeit")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-result")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-help")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-stats")?.classList.contains("hidden")) return;

      if (e.key >= "1" && e.key <= "9") {
        e.preventDefault();
        handleSudokuNumber(Number(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        e.preventDefault();
        handleSudokuErase();
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        sudokuState.noteMode = !sudokuState.noteMode;
        renderSudokuStatusBar();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        sudokuState.selected.r = (sudokuState.selected.r + 8) % 9;
        renderSudokuBoard();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        sudokuState.selected.r = (sudokuState.selected.r + 1) % 9;
        renderSudokuBoard();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        sudokuState.selected.c = (sudokuState.selected.c + 8) % 9;
        renderSudokuBoard();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        sudokuState.selected.c = (sudokuState.selected.c + 1) % 9;
        renderSudokuBoard();
      }
    });
  }

  bindSudokuPageEvents();

  hub.registerGame("sudoku", {
    onUserDataLoaded({ userId, records, savedGame }) {
      try {
        const raw = localStorage.getItem(hub.getStorageKey("sudoku_stats", userId));
        if (raw) sudokuState.stats = { ...createSudokuStats(), ...JSON.parse(raw) };
      } catch (_) {}
      const sRecs = (records || []).filter((r) => r.game_type === "sudoku");
      if (sRecs.length > 0) rebuildStatsFromRecords(sRecs);
      applySavedSudokuState(savedGame);
    },
    applySavedState: applySavedSudokuState,
    getSnapshot() {
      return {
        difficulty: sudokuState.difficulty,
        puzzle: sudokuState.puzzle,
        solution: sudokuState.solution,
        board: sudokuState.board,
        notes: sudokuState.notes,
        selected: sudokuState.selected,
        mistakes: sudokuState.mistakes,
        hintsLeft: sudokuState.hintsLeft,
        elapsedSec: sudokuState.elapsedSec,
        gameOver: sudokuState.gameOver,
        won: sudokuState.won,
        hasUserInput: sudokuState.hasUserInput,
        updatedAt: sudokuState.updatedAt
      };
    },
    updateLobbyBadge(saved) {
      const badge = document.getElementById("lobby-sudoku-status");
      if (!badge) return;
      const st = saved || sudokuState;
      const diffLabel = SUDOKU_DIFF[st.difficulty]?.label || "보통";
      if (!st.gameOver && st.hasUserInput) {
        badge.textContent = `진행 중 (${diffLabel} · ${hub.formatSec(st.elapsedSec)})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-sky-600/25 text-sky-300 font-bold mb-1.5";
      } else {
        badge.textContent = `새 판 (${diffLabel})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    },
    renderAll() {
      renderSudokuAll();
      if (!sudokuState.gameOver) startSudokuTimer();
    },
    onBeforeSignOut() {
      stopSudokuTimer();
    },
    needsForfeit() {
      return !sudokuState.gameOver && sudokuState.hasUserInput;
    },
    getForfeitMessage(actionLabel) {
      return `스도쿠에서 숫자를 입력한 판이 있습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`;
    },
    async onForfeitConfirmed() {
      sudokuState.gameOver = true;
      sudokuState.won = false;
      stopSudokuTimer();
      await recordSudokuOutcome(false);
    },
    async startNewGame() {
      createFreshSudokuGame(sudokuState.difficulty, true, true);
    },
    getHelpContent() {
      return {
        title: "스도쿠 규칙",
        html: `
          <p>가로 9줄, 세로 9줄, <strong>3×3 박스</strong> 안에 <strong>1~9 숫자</strong>를 중복 없이 채웁니다.</p>
          <p><strong>메모(N키):</strong> 후보 숫자를 메모하며, 확정 숫자가 들어가면 같은 줄·박스의 메모가 자동 정리됩니다.</p>
          <p><strong>실수 제한:</strong> 3번 틀리면 패배 처리되며, 힌트는 판당 2번 사용할 수 있습니다.</p>
        `
      };
    },
    renderMyStats({ nickname, records, getWinRate, formatSec }) {
      const sRecs = (records || []).filter((r) => r.game_type === "sudoku");
      if (sRecs.length > 0) rebuildStatsFromRecords(sRecs);
      const allD = ["easy", "medium", "hard"];
      const totalWins = allD.reduce((a, k) => a + sudokuState.stats[k].wins, 0);
      const totalPlayed = allD.reduce((a, k) => a + sudokuState.stats[k].played, 0);
      const bests = allD.map((k) => sudokuState.stats[k].bestSec).filter((v) => v !== null);
      const bestOverall = bests.length > 0 ? Math.min(...bests) : null;

      document.getElementById("stats-modal-title").textContent = "스도쿠 전적 및 랭킹";
      document.getElementById("stats-user-label").textContent = `${nickname} · 총 ${totalPlayed}전 ${totalWins}승`;
      document.getElementById("st-wins").textContent = `${totalWins}승`;
      document.getElementById("st-winrate").textContent = `${getWinRate(totalWins, totalPlayed)}%`;
      document.getElementById("st-metric3-lbl").textContent = "최단 기록";
      document.getElementById("st-metric3").textContent = formatSec(bestOverall);
      document.getElementById("st-metric4-lbl").textContent = "총 판수";
      document.getElementById("st-metric4").textContent = `${totalPlayed}전`;

      const subCards = document.getElementById("stats-sub-cards");
      subCards.className = "grid grid-cols-3 gap-2 mb-4 text-xs";
      subCards.innerHTML = "";
      allD.forEach((d) => {
        const s = sudokuState.stats[d];
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-center";
        el.innerHTML = `
          <div class="font-black text-sky-400 mb-1">${SUDOKU_DIFF[d].label}</div>
          <div class="text-white font-bold">${s.wins}승 / ${s.played}전</div>
          <div class="text-[11px] text-zinc-400 mt-0.5">승률 ${getWinRate(s.wins, s.played)}% · ${formatSec(s.bestSec)}</div>
        `;
        subCards.appendChild(el);
      });
      document.getElementById("word-dist-wrap")?.classList.add("hidden");
    },
    getRankingFilters() {
      return [
        { id: "all", label: "종합" },
        { id: "easy", label: "쉬움" },
        { id: "medium", label: "보통" },
        { id: "hard", label: "어려움" }
      ];
    },
    getRankingSorts() {
      return [
        { id: "wins", label: "승수 순" },
        { id: "winrate", label: "승률 순" },
        { id: "fastest", label: "최단시간 순" }
      ];
    }
  });
})();
