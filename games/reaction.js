(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const ROUNDS_PER_GAME = 5;
  const FOUL_PENALTY_MS = 500;

  const S = {
    phase: "idle", // idle | waiting | ready | result | foul
    waitTimer: null,
    readyAt: 0,
    samples: [], // { ms: number, foul: boolean }
    lastEntry: null,
    bestSingleMs: null,
    bestGameAvgMs: null,
    saving: false
  };

  function clearWaitTimer() {
    if (S.waitTimer) {
      clearTimeout(S.waitTimer);
      S.waitTimer = null;
    }
  }

  function calcStats(entries) {
    if (!entries.length) return { best: null, avg: null, fouls: 0 };
    const values = entries.map((e) => e.ms);
    const best = Math.min(...values);
    const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    const fouls = entries.filter((e) => e.foul).length;
    return { best, avg, fouls };
  }

  function parseReactionMeta(raw, clearSeconds = 0) {
    let bestMs = null;
    let avgMs = null;
    let fouls = 0;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "bestMs") bestMs = Number(v) || null;
        else if (k === "avgMs") avgMs = Number(v) || null;
        else if (k === "fouls") fouls = Number(v) || 0;
      }
    }
    const fallback = Number(clearSeconds) > 0 ? Math.round(Number(clearSeconds) * 1000) : null;
    return { bestMs: bestMs ?? fallback, avgMs: avgMs ?? fallback, fouls };
  }

  function updateLobbyBadge(records = null) {
    const el = document.getElementById("badge-reaction");
    if (!el) return;
    const recs = Array.isArray(records)
      ? records
      : (typeof hub.getUserRecordsByType === "function" ? hub.getUserRecordsByType("reaction") : []);
    let bestSingle = null;
    for (const r of recs) {
      const { bestMs } = parseReactionMeta(r.target_word, r.clear_seconds);
      if (bestMs !== null && (bestSingle === null || bestMs < bestSingle)) {
        bestSingle = bestMs;
      }
    }
    el.textContent = bestSingle !== null ? `최고 ${bestSingle}ms` : "대기 중";
    el.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 mb-1.5";
  }

  function render() {
    updateLobbyBadge();
    if (hub.pageType !== "reaction") return;

    const pad = document.getElementById("rx-pad");
    const statusEl = document.getElementById("rx-status");
    const subEl = document.getElementById("rx-sub");
    const roundEl = document.getElementById("rx-round");
    const lastEl = document.getElementById("rx-last");
    const bestEl = document.getElementById("rx-best");
    const avgEl = document.getElementById("rx-avg");
    const listEl = document.getElementById("rx-samples");

    const { best, avg } = calcStats(S.samples);
    const showBest = best ?? S.bestSingleMs;
    const showAvg = avg ?? S.bestGameAvgMs;

    if (roundEl) roundEl.textContent = `${Math.min(S.samples.length, ROUNDS_PER_GAME)} / ${ROUNDS_PER_GAME}`;
    if (lastEl) {
      lastEl.textContent = S.lastEntry
        ? `${S.lastEntry.ms}ms${S.lastEntry.foul ? " (부정)" : ""}`
        : "--";
    }
    if (bestEl) bestEl.textContent = showBest !== null ? `${showBest}ms` : "--";
    if (avgEl) avgEl.textContent = showAvg !== null ? `${showAvg}ms` : "--";

    if (listEl) {
      listEl.innerHTML = S.samples.length
        ? S.samples.map((entry, i) => {
            const cls = entry.foul
              ? "bg-amber-950/60 border-amber-500/40 text-amber-300"
              : "bg-zinc-900 border-zinc-800 text-zinc-200";
            const label = entry.foul ? `#${i + 1} ${entry.ms}ms (부정)` : `#${i + 1} ${entry.ms}ms`;
            return `<span class="px-2 py-0.5 rounded-lg border text-[11px] font-bold ${cls}">${label}</span>`;
          }).join("")
        : '<span class="text-[11px] text-zinc-500">5회 완료 시 1판 기록이 저장됩니다. (부정출발 500ms)</span>';
    }

    if (!pad || !statusEl || !subEl) return;

    if (S.phase === "waiting") {
      pad.className = "w-full h-64 sm:h-72 rounded-2xl border border-rose-500/40 bg-rose-950/60 flex flex-col items-center justify-center cursor-pointer select-none transition";
      statusEl.textContent = "기다리세요...";
      subEl.textContent = "초록색으로 바뀌면 바로 터치/클릭";
    } else if (S.phase === "ready") {
      pad.className = "w-full h-64 sm:h-72 rounded-2xl border border-emerald-400/60 bg-emerald-500/30 flex flex-col items-center justify-center cursor-pointer select-none transition";
      statusEl.textContent = "지금 터치!";
      subEl.textContent = "최대한 빠르게 누르세요";
    } else if (S.phase === "foul") {
      pad.className = "w-full h-64 sm:h-72 rounded-2xl border border-amber-500/50 bg-amber-950/50 flex flex-col items-center justify-center cursor-pointer select-none transition";
      statusEl.textContent = `${FOUL_PENALTY_MS}ms (부정출발)`;
      subEl.textContent = S.samples.length >= ROUNDS_PER_GAME
        ? "1판 완료! 눌러서 새 판 시작"
        : "패널티가 반영되었습니다. 눌러서 다음 회차";
    } else if (S.phase === "result") {
      pad.className = "w-full h-64 sm:h-72 rounded-2xl border border-sky-500/40 bg-zinc-900 flex flex-col items-center justify-center cursor-pointer select-none transition";
      statusEl.textContent = S.lastEntry ? `${S.lastEntry.ms}ms` : "완료";
      subEl.textContent = S.samples.length >= ROUNDS_PER_GAME
        ? "1판 완료! 눌러서 새 판 시작"
        : "눌러서 다음 회차";
    } else {
      pad.className = "w-full h-64 sm:h-72 rounded-2xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800/80 flex flex-col items-center justify-center cursor-pointer select-none transition";
      statusEl.textContent = "시작하려면 터치";
      subEl.textContent = "5회 1판 · 1회 최고 / 1판 최고 / 평균속도 기록";
    }
  }

  function armWaitRound() {
    clearWaitTimer();
    if (S.samples.length >= ROUNDS_PER_GAME) {
      S.samples = [];
      S.lastEntry = null;
    }
    S.phase = "waiting";
    render();

    const delayMs = 1200 + Math.floor(Math.random() * 2300);
    S.waitTimer = setTimeout(() => {
      S.phase = "ready";
      S.readyAt = performance.now();
      render();
    }, delayMs);
  }

  async function finishGameIfReady() {
    if (S.samples.length < ROUNDS_PER_GAME || S.saving) return;
    S.saving = true;
    const { best, avg, fouls } = calcStats(S.samples);
    S.bestSingleMs = S.bestSingleMs === null ? best : Math.min(S.bestSingleMs, best);
    S.bestGameAvgMs = S.bestGameAvgMs === null ? avg : Math.min(S.bestGameAvgMs, avg);

    await hub.insertRecordToSupabase({
      game_type: "reaction",
      mode: "5_round",
      target_word: `bestMs:${best}|avgMs:${avg}|rounds:${ROUNDS_PER_GAME}|fouls:${fouls}`,
      attempts: ROUNDS_PER_GAME,
      placement: 1,
      is_win: true,
      clear_seconds: Number((avg / 1000).toFixed(3)),
      knockouts: 0
    });

    S.saving = false;
    const foulNote = fouls > 0 ? ` · 부정 ${fouls}회` : "";
    hub.showToast(`1판 저장 완료 · 1회 최고 ${best}ms / 1판 평균 ${avg}ms${foulNote}`, 2600);
  }

  async function handlePadPointerDown(e) {
    if (e) e.preventDefault();
    if (hub.pageType !== "reaction" || S.saving) return;

    if (S.phase === "idle" || S.phase === "result" || S.phase === "foul") {
      armWaitRound();
      return;
    }

    if (S.phase === "waiting") {
      clearWaitTimer();
      const entry = { ms: FOUL_PENALTY_MS, foul: true };
      S.lastEntry = entry;
      S.samples.push(entry);
      S.phase = "foul";
      render();
      hub.showToast(`부정출발! ${FOUL_PENALTY_MS}ms 패널티가 기록됩니다.`, 1800);
      if (S.samples.length >= ROUNDS_PER_GAME) {
        await finishGameIfReady();
        render();
      }
      return;
    }

    if (S.phase === "ready") {
      const elapsed = Math.max(1, Math.round(performance.now() - S.readyAt));
      const entry = { ms: elapsed, foul: false };
      S.lastEntry = entry;
      S.samples.push(entry);
      S.phase = "result";
      render();
      if (S.samples.length >= ROUNDS_PER_GAME) {
        await finishGameIfReady();
        render();
      }
    }
  }

  function startNewGame() {
    clearWaitTimer();
    S.samples = [];
    S.lastEntry = null;
    S.phase = "idle";
    render();
  }

  function bindEvents() {
    if (hub.pageType !== "reaction") return;
    document.getElementById("rx-pad")?.addEventListener("pointerdown", handlePadPointerDown);
    document.getElementById("rx-reset")?.addEventListener("click", startNewGame);
  }

  bindEvents();

  hub.registerGame("reaction", {
    onUserDataLoaded(ctx) {
      const recs = Array.isArray(ctx?.records)
        ? ctx.records.filter((r) => r.game_type === "reaction")
        : null;
      if (recs) {
        let bSingle = null;
        let bAvg = null;
        for (const r of recs) {
          const { bestMs, avgMs } = parseReactionMeta(r.target_word, r.clear_seconds);
          if (bestMs !== null && (bSingle === null || bestMs < bSingle)) bSingle = bestMs;
          if (avgMs !== null && (bAvg === null || avgMs < bAvg)) bAvg = avgMs;
        }
        S.bestSingleMs = bSingle;
        S.bestGameAvgMs = bAvg;
      }
      updateLobbyBadge(recs);
      render();
    },
    updateLobbyBadge,
    renderAll: render,
    startNewGame,
    needsForfeit() {
      return S.phase === "waiting" || S.phase === "ready" || (S.samples.length > 0 && S.samples.length < ROUNDS_PER_GAME);
    },
    getForfeitMessage() {
      return "진행 중인 판이 있습니다. 새 게임을 시작하면 현재 판 기록은 <strong>저장되지 않습니다</strong>.";
    },
    getHelpContent() {
      return {
        title: "반응속도 규칙",
        html: `
          <p><strong>방법:</strong> 빨간 대기 화면이 <strong>초록색</strong>으로 바뀌는 순간 터치/클릭합니다.</p>
          <p><strong>부정출발:</strong> 초록색이 되기 전에 누르면 <strong>${FOUL_PENALTY_MS}ms 패널티</strong>가 해당 회차 기록으로 들어갑니다.</p>
          <p><strong>기록:</strong> 5회 완료 시 <strong>1회 최고</strong>(단발 최단), <strong>1판 최고</strong>(1판 평균 최단), <strong>평균속도</strong>(전체 평균)가 랭킹에 반영됩니다.</p>
        `
      };
    }
  });
})();
