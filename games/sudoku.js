(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const SUDOKU_DIFF = {
    easy:   { label: "쉬움",   clues: 42 },
    medium: { label: "보통",   clues: 34 },
    hard:   { label: "어려움", clues: 27 }
  };

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createSudokuStats() {
    return {
      easy:   { played: 0, wins: 0, bestSec: null, winSecSum: 0 },
      medium: { played: 0, wins: 0, bestSec: null, winSecSum: 0 },
      hard:   { played: 0, wins: 0, bestSec: null, winSecSum: 0 }
    };
  }

  const sudokuState = {
    difficulty: "medium",
    solution: [],
    puzzle: [],
    given: [],
    grid: [],
    notes: [],
    selectedIdx: 40,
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

  function isSudokuPlacementValid(board, idx, val) {
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    for (let i = 0; i < 9; i++) {
      if (i !== c && board[r * 9 + i] === val) return false;
      if (i !== r && board[i * 9 + c] === val) return false;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let rr = br; rr < br + 3; rr++) {
      for (let cc = bc; cc < bc + 3; cc++) {
        const k = rr * 9 + cc;
        if (k !== idx && board[k] === val) return false;
      }
    }
    return true;
  }

  function solveSudokuBacktrack(board, randomize = false) {
    let emptyIdx = -1;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (board[i] !== 0) continue;
      let cnt = 0;
      for (let n = 1; n <= 9; n++) {
        if (isSudokuPlacementValid(board, i, n)) cnt++;
      }
      if (cnt === 0) return null;
      if (cnt < bestCount) {
        bestCount = cnt;
        emptyIdx = i;
        if (cnt === 1) break;
      }
    }
    if (emptyIdx === -1) return board.slice();

    const nums = randomize
      ? shuffleArr([1, 2, 3, 4, 5, 6, 7, 8, 9])
      : [1, 2, 3, 4, 5, 6, 7, 8, 9];

    for (const n of nums) {
      if (!isSudokuPlacementValid(board, emptyIdx, n)) continue;
      board[emptyIdx] = n;
      const found = solveSudokuBacktrack(board, randomize);
      if (found) return found;
      board[emptyIdx] = 0;
    }
    return null;
  }

  function countSudokuSolutions(board, limit = 2) {
    let emptyIdx = -1;
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0) {
        emptyIdx = i;
        break;
      }
    }
    if (emptyIdx === -1) return 1;
    let total = 0;
    for (let n = 1; n <= 9; n++) {
      if (!isSudokuPlacementValid(board, emptyIdx, n)) continue;
      board[emptyIdx] = n;
      total += countSudokuSolutions(board, limit);
      board[emptyIdx] = 0;
      if (total >= limit) return total;
    }
    return total;
  }

  function generateSudokuPuzzle(diff) {
    const cfg = SUDOKU_DIFF[diff] || SUDOKU_DIFF.medium;
    const solution = solveSudokuBacktrack(new Array(81).fill(0), true);
    const puzzle = solution.slice();
    const positions = shuffleArr(Array.from({ length: 81 }, (_, i) => i));
    let clues = 81;

    for (const pos of positions) {
      if (clues <= cfg.clues) break;
      const backup = puzzle[pos];
      puzzle[pos] = 0;
      if (countSudokuSolutions(puzzle.slice(), 2) === 1) {
        clues--;
      } else {
        puzzle[pos] = backup;
      }
    }
    return { solution, puzzle };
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
          nextStats[d].winSecSum += sec;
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
    const { solution, puzzle } = generateSudokuPuzzle(diff);
    sudokuState.solution = solution;
    sudokuState.puzzle = puzzle;
    sudokuState.given = puzzle.map((v) => v !== 0);
    sudokuState.grid = puzzle.slice();
    sudokuState.notes = Array.from({ length: 81 }, () => []);
    sudokuState.selectedIdx = puzzle.findIndex((v) => v === 0);
    if (sudokuState.selectedIdx === -1) sudokuState.selectedIdx = 0;
    sudokuState.noteMode = false;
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

  function clearRelatedNotes(idx, num) {
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let i = 0; i < 9; i++) {
      const rIdx = r * 9 + i;
      const cIdx = i * 9 + c;
      sudokuState.notes[rIdx] = sudokuState.notes[rIdx].filter((x) => x !== num);
      sudokuState.notes[cIdx] = sudokuState.notes[cIdx].filter((x) => x !== num);
    }
    for (let rr = br; rr < br + 3; rr++) {
      for (let cc = bc; cc < bc + 3; cc++) {
        const k = rr * 9 + cc;
        sudokuState.notes[k] = sudokuState.notes[k].filter((x) => x !== num);
      }
    }
  }

  function isSudokuComplete() {
    for (let i = 0; i < 81; i++) {
      if (sudokuState.grid[i] !== sudokuState.solution[i]) return false;
    }
    return true;
  }

  async function recordSudokuOutcome(won) {
    const d = sudokuState.difficulty;
    sudokuState.stats[d].played += 1;
    if (won) {
      sudokuState.stats[d].wins += 1;
      sudokuState.stats[d].winSecSum = (sudokuState.stats[d].winSecSum || 0) + sudokuState.elapsedSec;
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
    const avgSec = st.wins > 0 ? Math.round((st.winSecSum || 0) / st.wins) : null;

    document.getElementById("result-emoji").textContent = sudokuState.won ? "🎉" : "💥";
    document.getElementById("result-title").textContent = sudokuState.won ? "스도쿠 완성!" : "실수 3회 초과";
    document.getElementById("result-subtitle").textContent = sudokuState.won
      ? `${SUDOKU_DIFF[sudokuState.difficulty].label} 난이도를 ${hub.formatSec(sudokuState.elapsedSec)} 만에 클리어했습니다.`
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
      nextBtn.textContent = "다음 스도쿠";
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
    renderSudokuAll();

    await recordSudokuOutcome(won);
    await hub.persistActiveBundle();
    setTimeout(() => openSudokuResultModal(), 250);
  }

  async function handleSudokuNumberInput(num) {
    if (sudokuState.gameOver || hub.pageType !== "sudoku") return;
    const idx = sudokuState.selectedIdx;
    if (idx < 0 || idx >= 81 || sudokuState.given[idx]) return;

    if (sudokuState.noteMode) {
      if (sudokuState.grid[idx] !== 0) {
        hub.showToast("이미 숫자가 입력된 칸에는 메모할 수 없습니다.");
        return;
      }
      const arr = sudokuState.notes[idx];
      const pos = arr.indexOf(num);
      if (pos >= 0) arr.splice(pos, 1);
      else {
        arr.push(num);
        arr.sort((a, b) => a - b);
      }
      sudokuState.hasUserInput = true;
      sudokuState.updatedAt = Date.now();
      renderSudokuAll();
      hub.persistActiveBundle();
      return;
    }

    if (sudokuState.grid[idx] === sudokuState.solution[idx]) return;

    sudokuState.hasUserInput = true;
    sudokuState.updatedAt = Date.now();

    if (num === sudokuState.solution[idx]) {
      sudokuState.grid[idx] = num;
      sudokuState.notes[idx] = [];
      clearRelatedNotes(idx, num);
      renderSudokuAll();
      hub.persistActiveBundle();

      if (isSudokuComplete()) {
        await finishSudokuGame(true);
      }
    } else {
      sudokuState.grid[idx] = num;
      sudokuState.mistakes += 1;
      renderSudokuAll();
      const cellEl = document.getElementById(`scell-${idx}`);
      if (cellEl) {
        cellEl.classList.remove("cell-shake");
        void cellEl.offsetWidth;
        cellEl.classList.add("cell-shake");
      }
      if (sudokuState.mistakes >= sudokuState.maxMistakes) {
        await finishSudokuGame(false);
      } else {
        hub.showToast(`오답입니다! (실수 ${sudokuState.mistakes}/${sudokuState.maxMistakes})`);
        hub.persistActiveBundle();
      }
    }
  }

  function handleSudokuErase() {
    if (sudokuState.gameOver || hub.pageType !== "sudoku") return;
    const idx = sudokuState.selectedIdx;
    if (idx < 0 || idx >= 81 || sudokuState.given[idx]) return;
    if (sudokuState.grid[idx] === sudokuState.solution[idx] && sudokuState.grid[idx] !== 0) return;

    sudokuState.grid[idx] = 0;
    sudokuState.notes[idx] = [];
    sudokuState.updatedAt = Date.now();
    renderSudokuAll();
    hub.persistActiveBundle();
  }

  async function handleSudokuHint() {
    if (sudokuState.gameOver || hub.pageType !== "sudoku") return;
    if (sudokuState.hintsLeft <= 0) {
      hub.showToast("이번 판의 힌트를 모두 사용했습니다.");
      return;
    }
    let target = sudokuState.selectedIdx;
    if (target < 0 || target >= 81 || sudokuState.given[target] || sudokuState.grid[target] === sudokuState.solution[target]) {
      target = sudokuState.grid.findIndex((v, i) => !sudokuState.given[i] && v !== sudokuState.solution[i]);
    }
    if (target === -1) return;

    sudokuState.selectedIdx = target;
    sudokuState.grid[target] = sudokuState.solution[target];
    sudokuState.notes[target] = [];
    sudokuState.hintsLeft -= 1;
    sudokuState.hasUserInput = true;
    sudokuState.updatedAt = Date.now();
    clearRelatedNotes(target, sudokuState.solution[target]);

    renderSudokuAll();
    hub.persistActiveBundle();
    hub.showToast(`정답 숫자 ${sudokuState.solution[target]}을(를) 채웠습니다.`);

    if (isSudokuComplete()) {
      await finishSudokuGame(true);
    }
  }

  function renderSudokuStatusBar() {
    if (hub.pageType !== "sudoku") return;
    document.querySelectorAll(".diff-btn").forEach((btn) => {
      const active = btn.dataset.diff === sudokuState.difficulty;
      btn.className = active
        ? "diff-btn px-2 py-1 rounded-lg font-bold transition bg-zinc-700 text-white whitespace-nowrap"
        : "diff-btn px-2 py-1 rounded-lg font-bold transition text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const mBadge = document.getElementById("sudoku-mistakes-badge");
    if (mBadge) {
      mBadge.textContent = `실수 ${sudokuState.mistakes}/${sudokuState.maxMistakes}`;
      mBadge.className = sudokuState.mistakes >= 2
        ? "px-2 py-1 rounded-lg bg-rose-950/80 border border-rose-500/50 text-rose-300 text-[11px] whitespace-nowrap"
        : "px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px] whitespace-nowrap";
    }

    const tBadge = document.getElementById("sudoku-timer-badge");
    if (tBadge) tBadge.textContent = hub.formatSec(sudokuState.elapsedSec);

    const noteBtn = document.getElementById("btn-sudoku-note");
    const notePill = document.getElementById("sudoku-note-pill");
    if (noteBtn && notePill) {
      if (sudokuState.noteMode) {
        noteBtn.className = "py-2.5 rounded-xl bg-sky-600 text-white border border-sky-400/50 transition flex items-center justify-center gap-1.5";
        notePill.textContent = "ON";
        notePill.className = "text-[10px] px-1.5 py-0.5 rounded bg-white text-sky-700 font-black";
      } else {
        noteBtn.className = "py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-200 border border-zinc-700 transition flex items-center justify-center gap-1.5";
        notePill.textContent = "OFF";
        notePill.className = "text-[10px] px-1.5 py-0.5 rounded bg-zinc-700 text-zinc-300";
      }
    }

    const hintCountEl = document.getElementById("sudoku-hint-count");
    if (hintCountEl) hintCountEl.textContent = String(sudokuState.hintsLeft);
    const hintBtn = document.getElementById("btn-sudoku-hint");
    if (hintBtn) hintBtn.disabled = sudokuState.hintsLeft <= 0 || sudokuState.gameOver;
  }

  function renderSudokuBoard() {
    const boardEl = document.getElementById("sudoku-board");
    if (!boardEl) return;
    boardEl.innerHTML = "";

    const selIdx = sudokuState.selectedIdx;
    const selR = Math.floor(selIdx / 9);
    const selC = selIdx % 9;
    const selBoxR = Math.floor(selR / 3);
    const selBoxC = Math.floor(selC / 3);
    const selVal = sudokuState.grid[selIdx] || 0;

    for (let i = 0; i < 81; i++) {
      const r = Math.floor(i / 9);
      const c = i % 9;
      const val = sudokuState.grid
