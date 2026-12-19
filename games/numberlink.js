(function () {
  const HUB = window.GameHub;
  if (!HUB) return;

  const NL_DIFF = {
    easy:   { label: "6×6",   size: 6,  pairs: 4, requireUnique: true, winding: true, maxAttempts: 120, chunkSize: 12, nodeBudget: 2000, spec: "6×6 · 4쌍 · 유일해 검증" },
    medium: { label: "8×8",   size: 8,  pairs: 7, requireUnique: false, winding: true, maxAttempts: 1,   chunkSize: 1,  nodeBudget: 0,    spec: "8×8 · 7쌍 · 전칸 채우기" },
    hard:   { label: "10×10", size: 10, pairs: 8, requireUnique: true,  winding: true, maxAttempts: 80,  chunkSize: 6,  nodeBudget: 2800, spec: "10×10 · 8쌍 · 전칸 채우기" }
  };

  const PALETTE = [
    { fill: "#ef4444", text: "#ffffff" },
    { fill: "#2563eb", text: "#ffffff" },
    { fill: "#16a34a", text: "#ffffff" },
    { fill: "#facc15", text: "#18181b" },
    { fill: "#9333ea", text: "#ffffff" },
    { fill: "#f97316", text: "#18181b" },
    { fill: "#38bdf8", text: "#09090b" },
    { fill: "#f472b6", text: "#18181b" }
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

  const nlState = {
    difficulty: "easy",
    size: 6,
    pairCount: 4,
    endpoints: [],
    paths: [],
    elapsedSec: 0,
    gameOver: false,
    won: false,
    hasUserInput: false,
    updatedAt: 0,
    stats: createEmptyStats()
  };

  let undoStack = [];
  let endpointMap = new Map();
  let activeColor = -1;
  let isDragging = false;
  let timerId = null;
  let genTimerId = null;
  let activeGenToken = 0;
  let isGenerating = false;
  let eventsBound = false;

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function rcOf(n, idx) {
    return [Math.floor(idx / n), idx % n];
  }

  function isAdj(n, i1, i2) {
    const [r1, c1] = rcOf(n, i1);
    const [r2, c2] = rcOf(n, i2);
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  }

  function buildEasyPath(n) {
    const path = [];
    const transpose = Math.random() < 0.5;
    for (let a = 0; a < n; a++) {
      if (a % 2 === 0) {
        for (let b = 0; b < n; b++) {
          const r = transpose ? b : a;
          const c = transpose ? a : b;
          path.push(r * n + c);
        }
      } else {
        for (let b = n - 1; b >= 0; b--) {
          const r = transpose ? b : a;
          const c = transpose ? a : b;
          path.push(r * n + c);
        }
      }
    }
    const rot = Math.floor(Math.random() * 4);
    const flipX = Math.random() < 0.5;
    const flipY = Math.random() < 0.5;
    const transformed = path.map((idx) => {
      let r = Math.floor(idx / n);
      let c = idx % n;
      for (let k = 0; k < rot; k++) {
        const tmp = r;
        r = c;
        c = n - 1 - tmp;
      }
      if (flipX) c = n - 1 - c;
      if (flipY) r = n - 1 - r;
      return r * n + c;
    });
    if (Math.random() < 0.5) transformed.reverse();
    return transformed;
  }

  function buildWindingHamiltonian(n, retries = 3) {
    const total = n * n;
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const maxNodes = n === 6 ? 40000 : (n === 8 ? 55000 : 50000);

    for (let attempt = 0; attempt < retries; attempt++) {
      const visited = new Uint8Array(total);
      const start = Math.floor(Math.random() * total);
      const path = [start];
      visited[start] = 1;
      let nodes = 0;

      function getOpenDeg(r, c) {
        let deg = 0;
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && !visited[nr * n + nc]) deg++;
        }
        return deg;
      }

      function dfs(prevDir) {
        if (path.length === total) return true;
        if (++nodes > maxNodes) return false;

        const cur = path[path.length - 1];
        const [r, c] = rcOf(n, cur);
        const nexts = [];

        for (let d = 0; d < dirs.length; d++) {
          const [dr, dc] = dirs[d];
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const nIdx = nr * n + nc;
          if (visited[nIdx]) continue;
          const turnBonus = prevDir !== -1 && prevDir !== d ? -0.45 : 0.3;
          nexts.push({
            idx: nIdx,
            dir: d,
            score: getOpenDeg(nr, nc) + turnBonus + Math.random() * 0.7
          });
        }

        nexts.sort((a, b) => a.score - b.score);

        for (const nxt of nexts) {
          visited[nxt.idx] = 1;
          path.push(nxt.idx);
          if (dfs(nxt.dir)) return true;
          path.pop();
          visited[nxt.idx] = 0;
        }
        return false;
      }

      if (dfs(-1)) return path;
    }

    return buildEasyPath(n);
  }

  function splitSegments(path, totalPairs, easyMode) {
    const total = path.length;
    const minLen = easyMode ? 4 : 4;
    if (total < totalPairs * minLen) {
      return splitSegments(path, totalPairs, false);
    }

    const lengths = new Array(totalPairs).fill(minLen);
    let remain = total - totalPairs * minLen;
    const order = shuffleArr(Array.from({ length: totalPairs }, (_, i) => i));
    const maxAdd = easyMode ? 3 : 3;

    while (remain > 0) {
      for (const id of order) {
        if (remain <= 0) break;
        const add = Math.min(remain, 1 + Math.floor(Math.random() * maxAdd));
        lengths[id] += add;
        remain -= add;
      }
    }

    const segs = [];
    let cursor = 0;
    for (let i = 0; i < totalPairs; i++) {
      segs.push(path.slice(cursor, cursor + lengths[i]));
      cursor += lengths[i];
    }
    return segs;
  }

  function analyzeSegmentGeometry(n, seg) {
    let turns = 0;
    let run = 1;
    let maxRun = 1;
    let prevDr = null;
    let prevDc = null;

    for (let i = 1; i < seg.length; i++) {
      const [r0, c0] = rcOf(n, seg[i - 1]);
      const [r1, c1] = rcOf(n, seg[i]);
      const dr = r1 - r0;
      const dc = c1 - c0;
      if (prevDr !== null && (dr !== prevDr || dc !== prevDc)) {
        turns++;
        run = 1;
      } else {
        run++;
        if (run > maxRun) maxRun = run;
      }
      prevDr = dr;
      prevDc = dc;
    }
    return { turns, maxRun };
  }

  function scoreSegments(n, segs) {
    let score = 0;
    let combLikePairs = 0;

    for (const seg of segs) {
      const [r1, c1] = rcOf(n, seg[0]);
      const [r2, c2] = rcOf(n, seg[seg.length - 1]);
      const dist = Math.abs(r1 - r2) + Math.abs(c1 - c2);
      const { turns, maxRun } = analyzeSegmentGeometry(n, seg);

      if (dist <= 1) score -= 24;
      else score += Math.min(dist, 6) * 2;

      score += Math.min(turns, 5) * 3;
      if (turns === 0) score -= 12;

      if (maxRun >= Math.max(4, Math.floor(n * 0.65))) {
        score -= (maxRun - 3) * 5;
      }

      if (c1 === c2 && Math.abs(r1 - r2) >= 2) {
        score -= 14;
        combLikePairs++;
      } else if (Math.abs(c1 - c2) === 1 && Math.abs(r1 - r2) >= 2) {
        score -= 9;
        combLikePairs++;
      }

      if (seg.length >= 4 && seg.length <= 16) score += 2;
    }

    if (combLikePairs >= 3) score -= (combLikePairs - 2) * 10;
    return score;
  }

  function countUniqueSolutions(n, pairList, nodeBudget = 2800) {
    const total = n * n;
    const owner = new Int8Array(total).fill(-1);
    const startIdx = new Int16Array(pairList.length);
    const targetIdx = new Int16Array(pairList.length);

    for (let i = 0; i < pairList.length; i++) {
      startIdx[i] = pairList[i].a;
      targetIdx[i] = pairList[i].b;
      owner[pairList[i].a] = i;
      owner[pairList[i].b] = i;
    }

    const curHead = startIdx.slice();
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    let solutions = 0;
    let nodes = 0;
    let budgetExceeded = false;

    function allConnected() {
      for (let i = 0; i < pairList.length; i++) {
        if (curHead[i] !== targetIdx[i]) return false;
      }
      return true;
    }

    function hasDeadEndEmptyCell() {
      for (let idx = 0; idx < total; idx++) {
        if (owner[idx] !== -1) continue;
        const r = Math.floor(idx / n);
        const c = idx % n;
        let open = 0;
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
            const nIdx = nr * n + nc;
            if (owner[nIdx] === -1) open++;
            else {
              for (let p = 0; p < pairList.length; p++) {
                if (curHead[p] === nIdx && targetIdx[p] !== nIdx) open++;
              }
            }
          }
        }
        if (open === 0) return true;
      }
      return false;
    }

    function dfs(filledCount) {
      if (solutions >= 2 || budgetExceeded) return;
      if (++nodes > nodeBudget) {
        budgetExceeded = true;
        return;
      }

      if (filledCount === total) {
        if (allConnected()) solutions++;
        return;
      }

      if (hasDeadEndEmptyCell()) return;

      let bestPair = -1;
      let bestMoves = null;

      for (let p = 0; p < pairList.length; p++) {
        const h = curHead[p];
        const goal = targetIdx[p];
        if (h === goal) continue;

        const r = Math.floor(h / n);
        const c = h % n;
        const moves = [];
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const nIdx = nr * n + nc;
          if (nIdx === goal || owner[nIdx] === -1) {
            moves.push(nIdx);
          }
        }

        if (moves.length === 0) return;
        if (!bestMoves || moves.length < bestMoves.length) {
          bestMoves = moves;
          bestPair = p;
          if (bestMoves.length === 1) break;
        }
      }

      if (bestPair === -1) return;

      const prevHead = curHead[bestPair];
      const goal = targetIdx[bestPair];

      for (const nxt of bestMoves) {
        const reachedGoal = nxt === goal;
        if (!reachedGoal) owner[nxt] = bestPair;
        curHead[bestPair] = reachedGoal ? goal : nxt;

        dfs(filledCount + (reachedGoal ? 0 : 1));

        curHead[bestPair] = prevHead;
        if (!reachedGoal) owner[nxt] = -1;
        if (solutions >= 2 || budgetExceeded) return;
      }
    }

    dfs(pairList.length * 2);
    return budgetExceeded ? -1 : solutions;
  }

  function segsToEndpoints(segs) {
    return segs.map((seg, id) => {
      const pal = PALETTE[id % PALETTE.length];
      return {
        id,
        label: String(id + 1),
        color: pal.fill,
        textColor: pal.text,
        a: seg[0],
        b: seg[seg.length - 1]
      };
    });
  }

  function rebuildEndpointMap() {
    endpointMap = new Map();
    nlState.endpoints.forEach((ep) => {
      endpointMap.set(ep.a, ep.id);
      endpointMap.set(ep.b, ep.id);
    });
  }

  function cancelPendingGeneration() {
    activeGenToken += 1;
    if (genTimerId) {
      clearTimeout(genTimerId);
      genTimerId = null;
    }
    isGenerating = false;
  }

  function renderGeneratingPlaceholder(label) {
    const svg = document.getElementById("nl-svg");
    if (svg) {
      svg.innerHTML = `<text x="50" y="50" text-anchor="middle" dominant-baseline="central" fill="#a1a1aa" font-size="3.5" font-weight="700">퍼즐 생성 중 (${label})...</text>`;
    }
  }

  function pickBestNonCombSplit(size, pairs, winding, samples = 8) {
    let bestSegs = null;
    let bestScore = -Infinity;
    for (let i = 0; i < samples; i++) {
      const basePath = winding ? buildWindingHamiltonian(size, 3) : buildEasyPath(size);
      const segs = splitSegments(basePath, pairs, size === 6);
      const sc = scoreSegments(size, segs);
      if (sc > bestScore) {
        bestScore = sc;
        bestSegs = segs;
      }
    }
    return bestSegs;
  }

  function generatePuzzleAsync(cfg, token, onFound) {
    if (!cfg.requireUnique) {
      const segs = pickBestNonCombSplit(cfg.size, cfg.pairs, cfg.winding, cfg.size === 6 ? 10 : 6);
      isGenerating = false;
      genTimerId = null;
      if (token === activeGenToken) onFound(segsToEndpoints(segs));
      return;
    }

    let attempts = 0;
    let bestFallbackSegs = null;
    let bestFallbackScore = -Infinity;

    function stepChunk() {
      if (token !== activeGenToken) return;
      for (let k = 0; k < cfg.chunkSize && attempts < cfg.maxAttempts; k++, attempts++) {
        const basePath = buildWindingHamiltonian(cfg.size, 2);
        const segs = splitSegments(basePath, cfg.pairs, cfg.size === 6);
        const sc = scoreSegments(cfg.size, segs);
        if (sc > bestFallbackScore) {
          bestFallbackScore = sc;
          bestFallbackSegs = segs;
        }
        const candidatePairs = segs.map((seg) => ({ a: seg[0], b: seg[seg.length - 1] }));
        if (countUniqueSolutions(cfg.size, candidatePairs, cfg.nodeBudget) === 1) {
          isGenerating = false;
          genTimerId = null;
          if (token === activeGenToken) onFound(segsToEndpoints(segs));
          return;
        }
      }

      if (attempts < cfg.maxAttempts) {
        genTimerId = setTimeout(stepChunk, 0);
      } else {
        const extraSegs = pickBestNonCombSplit(cfg.size, cfg.pairs, true, 5);
        const extraScore = extraSegs ? scoreSegments(cfg.size, extraSegs) : -Infinity;
        const finalSegs = (extraScore > bestFallbackScore ? extraSegs : bestFallbackSegs)
          || splitSegments(buildWindingHamiltonian(cfg.size, 3), cfg.pairs, cfg.size === 6);
        isGenerating = false;
        genTimerId = null;
        if (token === activeGenToken) onFound(segsToEndpoints(finalSegs));
      }
    }

    isGenerating = true;
    genTimerId = setTimeout(stepChunk, 0);
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (HUB.pageType !== "numberlink") return;
    timerId = setInterval(() => {
      if (nlState.gameOver || isGenerating || document.hidden) return;
      nlState.elapsedSec += 1;
      const badge = document.getElementById("nl-timer-badge");
      if (badge) badge.textContent = HUB.formatSec(nlState.elapsedSec);
      if (nlState.elapsedSec % 5 === 0) persistState(false);
    }, 1000);
  }

  function getSnapshot() {
    return {
      difficulty: nlState.difficulty,
      size: nlState.size,
      pairCount: nlState.endpoints.length || nlState.pairCount,
      endpoints: nlState.endpoints.map((ep) => ({ ...ep })),
      paths: nlState.paths.map((p) => p.slice()),
      elapsedSec: nlState.elapsedSec,
      gameOver: nlState.gameOver,
      won: nlState.won,
      hasUserInput: nlState.hasUserInput,
      updatedAt: nlState.updatedAt || Date.now()
    };
  }

  function applySavedState(saved) {
    if (saved && NL_DIFF[saved.difficulty] && Array.isArray(saved.endpoints) && saved.endpoints.length > 0) {
      const cfg = NL_DIFF[saved.difficulty];
      cancelPendingGeneration();
      Object.assign(nlState, {
        difficulty: saved.difficulty,
        size: cfg.size,
        pairCount: saved.endpoints.length,
        endpoints: saved.endpoints.map((ep, idx) => {
          const pal = PALETTE[idx % PALETTE.length];
          return {
            id: idx,
            label: ep.label || String(idx + 1),
            color: ep.color || pal.fill,
            textColor: ep.textColor || pal.text,
            a: ep.a,
            b: ep.b
          };
        }),
        paths: Array.isArray(saved.paths) && saved.paths.length === saved.endpoints.length
          ? saved.paths.map((p) => (Array.isArray(p) ? p.slice() : []))
          : saved.endpoints.map(() => []),
        elapsedSec: Math.max(0, Number(saved.elapsedSec) || 0),
        gameOver: Boolean(saved.gameOver),
        won: Boolean(saved.won),
        hasUserInput: Boolean(saved.hasUserInput),
        updatedAt: HUB.parseTs(saved.updatedAt) || Date.now()
      });
      undoStack = [];
      isDragging = false;
      activeColor = -1;
      rebuildEndpointMap();
      return;
    }
    createFreshGame(nlState.difficulty || "easy", false, false);
  }

  function getDiffStatsFromRecords(records, diff) {
    const out = createEmptyDiffStat();
    const list = Array.isArray(records) ? records : [];
    const sorted = [...list].sort((a, b) => HUB.parseTs(a.created_at) - HUB.parseTs(b.created_at));

    for (const r of sorted) {
      if ((r.game_type || "word") !== "numberlink") continue;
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
    nlState.stats = next;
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

  function readLocalBundle(uid) {
    try {
      const raw = localStorage.getItem(HUB.getStorageKey("numberlink_local", uid || "guest"));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function persistState(syncBundle = true) {
    nlState.updatedAt = Date.now();
    const uid = HUB.getCurrentUser()?.id || "guest";
    try {
      localStorage.setItem(HUB.getStorageKey("numberlink_local", uid), JSON.stringify({
        snapshot: getSnapshot(),
        stats: nlState.stats
      }));
    } catch (_) {}
    if (syncBundle && HUB.getCurrentUser()) {
      HUB.persistActiveBundle();
    }
  }

  function createFreshGame(diff = nlState.difficulty, shouldPersist = true, shouldRender = true) {
    stopTimer();
    cancelPendingGeneration();

    const cfg = NL_DIFF[diff] || NL_DIFF.easy;
    const myToken = activeGenToken;

    nlState.difficulty = diff;
    nlState.size = cfg.size;
    nlState.pairCount = cfg.pairs;
    nlState.endpoints = [];
    nlState.paths = [];
    nlState.elapsedSec = 0;
    nlState.gameOver = false;
    nlState.won = false;
    nlState.hasUserInput = false;
    nlState.updatedAt = Date.now();
    endpointMap = new Map();
    activeColor = -1;
    isDragging = false;
    undoStack = [];

    if (shouldRender && HUB.pageType === "numberlink") {
      renderStatusBar();
      renderGrid();
      renderGeneratingPlaceholder(cfg.label);
    }

    generatePuzzleAsync(cfg, myToken, (eps) => {
      if (myToken !== activeGenToken) return;
      nlState.endpoints = eps;
      nlState.pairCount = eps.length;
      nlState.paths = eps.map(() => []);
      nlState.updatedAt = Date.now();
      rebuildEndpointMap();

      if (shouldRender && HUB.pageType === "numberlink") {
        renderAll();
        startTimer();
      }
      if (shouldPersist) persistState(true);
    });
  }

  function pushUndoSnapshot() {
    undoStack.push(nlState.paths.map((p) => p.slice()));
    if (undoStack.length > 60) undoStack.shift();
  }

  function isPairComplete(id) {
    const p = nlState.paths[id];
    const ep = nlState.endpoints[id];
    if (!p || !ep || p.length < 2) return false;
    const first = p[0];
    const last = p[p.length - 1];
    return (first === ep.a && last === ep.b) || (first === ep.b && last === ep.a);
  }

  function getUsedCellSet() {
    const used = new Set();
    nlState.paths.forEach((p) => p.forEach((idx) => used.add(idx)));
    return used;
  }

  async function recordOutcome(won) {
    const d = nlState.difficulty;
    const completedPairs = nlState.endpoints.filter((_, id) => isPairComplete(id)).length;
    const secVal = Math.max(0, Math.floor(Number(nlState.elapsedSec) || 0));

    await HUB.insertRecordToSupabase({
      game_type: "numberlink",
      mode: String(d),
      target_word: "",
      attempts: Math.max(1, completedPairs),
      is_win: Boolean(won),
      clear_seconds: won ? secVal : 0
    });

    if (typeof HUB.getUserRecordsByType === "function") {
      recomputeStatsFromRecords(HUB.getUserRecordsByType("numberlink"));
    } else {
      nlState.stats = normalizeStats(nlState.stats);
      const st = nlState.stats[d];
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
      recomputeStatsFromRecords(HUB.getUserRecordsByType("numberlink"));
    }
    const st = normalizeStats(nlState.stats)[nlState.difficulty];
    const wins = st.wins;
    const played = st.played;
    const avgSec = st.winSecCount > 0 ? Math.round(st.winSecSum / st.winSecCount) : null;

    document.getElementById("result-emoji").textContent = "🔗";
    document.getElementById("result-title").textContent = "넘버링크 완성!";
    document.getElementById("result-subtitle").textContent =
      `${NL_DIFF[nlState.difficulty].label} 퍼즐을 ${HUB.formatSec(nlState.elapsedSec)} 만에 클리어했습니다.`;
    document.getElementById("res-col1").textContent = `${wins}승 (${HUB.getWinRate(wins, played)}%)`;
    document.getElementById("res-col2").textContent = HUB.formatSec(st.bestSec);
    document.getElementById("res-col3").textContent = HUB.formatSec(avgSec);
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function checkWinAndFinish() {
    if (nlState.gameOver || isGenerating || nlState.endpoints.length === 0) return;
    const completed = nlState.endpoints.filter((_, id) => isPairComplete(id)).length;
    const used = getUsedCellSet();
    if (completed === nlState.endpoints.length && used.size === nlState.size * nlState.size) {
      nlState.gameOver = true;
      nlState.won = true;
      stopTimer();
      await recordOutcome(true);
      renderAll();
      setTimeout(() => openResultModal(), 250);
    }
  }

  function getCellFromPointer(e) {
    const wrap = document.getElementById("nl-board-wrap");
    if (!wrap) return -1;
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return -1;
    const c = Math.floor((x / rect.width) * nlState.size);
    const r = Math.floor((y / rect.height) * nlState.size);
    if (r < 0 || r >= nlState.size || c < 0 || c >= nlState.size) return -1;
    return r * nlState.size + c;
  }

  function handlePointerStart(e) {
    if (nlState.gameOver || isGenerating) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const idx = getCellFromPointer(e);
    if (idx === -1) return;

    if (endpointMap.has(idx)) {
      pushUndoSnapshot();
      isDragging = true;
      nlState.hasUserInput = true;
      activeColor = endpointMap.get(idx);
      nlState.paths[activeColor] = [idx];
      renderPaths();
      persistState(true);
      return;
    }

    for (let id = 0; id < nlState.paths.length; id++) {
      const pos = nlState.paths[id].indexOf(idx);
      if (pos !== -1) {
        pushUndoSnapshot();
        isDragging = true;
        nlState.hasUserInput = true;
        activeColor = id;
        nlState.paths[id] = nlState.paths[id].slice(0, pos + 1);
        renderPaths();
        persistState(true);
        return;
      }
    }

    activeColor = -1;
  }

  function handlePointerMove(e) {
    if (!isDragging || activeColor === -1 || nlState.gameOver || isGenerating) return;
    const idx = getCellFromPointer(e);
    if (idx === -1) return;

    const p = nlState.paths[activeColor];
    const last = p[p.length - 1];
    if (idx === last) return;

    const backPos = p.indexOf(idx);
    if (backPos !== -1) {
      nlState.paths[activeColor] = p.slice(0, backPos + 1);
      renderPaths();
      persistState(true);
      return;
    }

    if (!isAdj(nlState.size, last, idx)) return;
    if (endpointMap.has(idx) && endpointMap.get(idx) !== activeColor) return;
    if (isPairComplete(activeColor)) return;

    for (let id = 0; id < nlState.paths.length; id++) {
      if (id === activeColor) continue;
      const hit = nlState.paths[id].indexOf(idx);
      if (hit !== -1) {
        nlState.paths[id] = nlState.paths[id].slice(0, hit);
      }
    }

    p.push(idx);
    renderPaths();
    persistState(true);
    checkWinAndFinish();
  }

  function handlePointerEnd() {
    isDragging = false;
    activeColor = -1;
  }

  function renderStatusBar() {
    if (HUB.pageType !== "numberlink") return;
    document.querySelectorAll(".nl-diff-btn").forEach((b) => {
      b.className = b.dataset.diff === nlState.difficulty
        ? "nl-diff-btn px-2.5 py-1 rounded-lg bg-zinc-700 text-white whitespace-nowrap"
        : "nl-diff-btn px-2.5 py-1 rounded-lg text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const st = normalizeStats(nlState.stats)[nlState.difficulty];
    const completed = nlState.endpoints.filter((_, id) => isPairComplete(id)).length;
    const usedCount = getUsedCellSet().size;
    const totalCells = nlState.size * nlState.size;
    const pct = totalCells > 0 ? Math.round((usedCount / totalCells) * 100) : 0;

    const pairEl = document.getElementById("nl-pair-badge");
    const fillEl = document.getElementById("nl-fill-badge");
    const tmrEl = document.getElementById("nl-timer-badge");
    const specEl = document.getElementById("nl-spec-label");
    const bestEl = document.getElementById("nl-best-badge");

    if (pairEl) pairEl.textContent = `연결 ${completed}/${nlState.endpoints.length}`;
    if (fillEl) fillEl.textContent = `채움 ${pct}%`;
    if (tmrEl) tmrEl.textContent = HUB.formatSec(nlState.elapsedSec);
    if (specEl) specEl.textContent = NL_DIFF[nlState.difficulty]?.spec || `${nlState.size}×${nlState.size}`;
    if (bestEl) bestEl.textContent = `최단 기록 ${HUB.formatSec(st.bestSec)}`;

    const undoBtn = document.getElementById("btn-nl-undo");
    if (undoBtn) undoBtn.disabled = undoStack.length === 0 || nlState.gameOver || isGenerating;
  }

  function renderGrid() {
    const gridBg = document.getElementById("nl-grid-bg");
    if (!gridBg) return;
    const n = nlState.size;
    gridBg.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
    gridBg.innerHTML = "";
    for (let i = 0; i < n * n; i++) {
      const cell = document.createElement("div");
      cell.className = "nl-cell";
      gridBg.appendChild(cell);
    }
  }

  function centerOf(idx) {
    const [r, c] = rcOf(nlState.size, idx);
    const step = 100 / nlState.size;
    return [c * step + step / 2, r * step + step / 2];
  }

  function renderPaths() {
    const svg = document.getElementById("nl-svg");
    if (!svg) return;
    const ns = "http://www.w3.org/2000/svg";
    svg.innerHTML = "";

    const n = nlState.size;
    const cellW = 100 / n;
    const strokeW = cellW * 0.34;
    const dotR = cellW * 0.34;

    nlState.paths.forEach((p, id) => {
      if (!p || p.length < 2 || !nlState.endpoints[id]) return;
      const line = document.createElementNS(ns, "polyline");
      const pts = p.map((idx) => centerOf(idx).join(",")).join(" ");
      line.setAttribute("points", pts);
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", nlState.endpoints[id].color);
      line.setAttribute("stroke-width", String(strokeW));
      line.setAttribute("stroke-linecap", "round");
      line.setAttribute("stroke-linejoin", "round");
      line.setAttribute("opacity", "0.92");
      svg.appendChild(line);
    });

    nlState.endpoints.forEach((ep) => {
      [ep.a, ep.b].forEach((idx) => {
        const [cx, cy] = centerOf(idx);
        const g = document.createElementNS(ns, "g");

        const circle = document.createElementNS(ns, "circle");
        circle.setAttribute("cx", String(cx));
        circle.setAttribute("cy", String(cy));
        circle.setAttribute("r", String(dotR));
        circle.setAttribute("fill", ep.color);
        circle.setAttribute("stroke", "#121213");
        circle.setAttribute("stroke-width", String(cellW * 0.05));
        g.appendChild(circle);

        const txt = document.createElementNS(ns, "text");
        txt.setAttribute("x", String(cx));
        txt.setAttribute("y", String(cy));
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("dominant-baseline", "central");
        txt.setAttribute("fill", ep.textColor);
        txt.setAttribute("font-size", String(dotR * 1.15));
        txt.setAttribute("font-weight", "900");
        txt.textContent = ep.label;
        g.appendChild(txt);

        svg.appendChild(g);
      });
    });

    renderStatusBar();
  }

  function renderAll() {
    renderStatusBar();
    renderGrid();
    if (isGenerating) {
      renderGeneratingPlaceholder(NL_DIFF[nlState.difficulty]?.label || `${nlState.size}×${nlState.size}`);
      return;
    }
    renderPaths();
  }

  function bindEvents() {
    if (eventsBound || HUB.pageType !== "numberlink") return;
    eventsBound = true;

    const wrap = document.getElementById("nl-board-wrap");
    wrap?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      wrap.setPointerCapture?.(e.pointerId);
      handlePointerStart(e);
    });
    wrap?.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);

    document.querySelectorAll(".nl-diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextD = btn.dataset.diff;
        if (nextD === nlState.difficulty && !nlState.gameOver && !nlState.hasUserInput) return;
        HUB.runWithForfeitGuard(
          () => createFreshGame(nextD, true, true),
          "넘버링크에서 진행 중인 판이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다."
        );
      });
    });

    document.getElementById("btn-modal-next")?.addEventListener("click", () => {
      HUB.closeAllModals();
      createFreshGame(nlState.difficulty, true, true);
    });

    document.getElementById("btn-nl-undo")?.addEventListener("click", () => {
      if (nlState.gameOver || isGenerating || undoStack.length === 0) return;
      nlState.paths = undoStack.pop();
      renderPaths();
      persistState(true);
    });

    document.getElementById("btn-nl-clear")?.addEventListener("click", () => {
      if (nlState.gameOver || isGenerating) return;
      pushUndoSnapshot();
      nlState.paths = nlState.endpoints.map(() => []);
      renderPaths();
      persistState(true);
    });
  }

  bindEvents();

  HUB.registerGame("numberlink", {
    needsForfeit: () => !nlState.gameOver && nlState.hasUserInput,
    getForfeitMessage: (actionLabel) =>
      `넘버링크에서 진행 중인 판이 있습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`,
    onForfeitConfirmed: async () => {
      nlState.gameOver = true;
      nlState.won = false;
      stopTimer();
      cancelPendingGeneration();
      await recordOutcome(false);
    },
    startNewGame: async () => {
      createFreshGame(nlState.difficulty, true, true);
    },
    getSnapshot,
    applySavedState,
    onUserDataLoaded: ({ userId, records, savedGame }) => {
      const localBundle = readLocalBundle(userId);
      if (localBundle?.stats) {
        nlState.stats = normalizeStats(localBundle.stats);
      }
      if (Array.isArray(records) && records.length > 0) {
        recomputeStatsFromRecords(records);
      }

      const localSnap = localBundle?.snapshot || null;
      const bestSnap = HUB.parseTs(savedGame?.updatedAt) >= HUB.parseTs(localSnap?.updatedAt)
        ? savedGame
        : localSnap;

      applySavedState(bestSnap);
    },
    renderAll: () => {
      renderAll();
      if (!nlState.gameOver && !isGenerating) startTimer();
    },
    getActiveRankingFilter: () => nlState.difficulty,
    getHelpContent: () => ({
      title: "넘버링크 규칙",
      html: `
        <p><strong>1. 같은 번호 연결:</strong> 같은 번호(색상)의 양끝 점을 드래그해 선으로 연결합니다.</p>
        <p><strong>2. 모든 칸 채우기:</strong> 모든 쌍을 연결하면서 보드의 <strong>모든 칸을 빈칸 없이</strong> 채워야 완성됩니다.</p>
        <p><strong>3. 선 수정:</strong> 다른 번호의 선을 가로지르면 해당 선이 잘리고, 이미 그린 선을 거꾸로 되짚으면 되감깁니다.</p>
        <p><strong>4. 난이도:</strong> 6×6(쉬움·유일해 검증), 8×8(보통), 10×10(어려움·전칸 채우기)으로 구성됩니다.</p>
      `
    }),
    onBeforeSignOut: () => {
      stopTimer();
      cancelPendingGeneration();
      persistState(true);
    },
    updateLobbyBadge: (snap) => {
      const badge = document.getElementById("badge-numberlink");
      if (!badge) return;
      const lbl = NL_DIFF[snap?.difficulty]?.label || "6×6";
      if (snap && !snap.gameOver && snap.hasUserInput) {
        badge.textContent = `진행 중 (${lbl})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold mb-1.5";
      } else {
        badge.textContent = `새 판 (${lbl})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    }
  });
})();
