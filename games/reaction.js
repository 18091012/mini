(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const ROUNDS_PER_GAME = 5;
  const FOUL_PENALTY_MS = 500;

  const S = {
    phase: "idle", // idle | waiting | ready | result | foul
    waitTimer: null,
    waitTargetAtMs: 0,
    readyAtPerf: 0,
    readyAtMs: 0,
    samples: [], // { ms: number, foul: boolean }
    lastEntry: null,
    bestSingleMs: null,
    bestGameAvgMs: null,
    updatedAt: 0,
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

  function getSnapshot() {
    return {
      phase: S.phase,
      waitTargetAtMs: S.phase === "waiting" ? S.waitTargetAtMs : 0,
      readyAtMs: S.phase === "ready" ? S.readyAtMs : 0,
      samples: S.samples.map((x) => ({ ms: Number(x.ms) || 0, foul: Boolean(x.foul) })),
      lastEntry: S.lastEntry ? { ms: Number(S.lastEntry.ms) || 0, foul: Boolean(S.lastEntry.foul) } : null,
      updatedAt: S.updatedAt || Date.now()
    };
  }

  function scheduleWaitUntil(targetAtMs) {
    clearWaitTimer();
    const remain = Math.max(0, targetAtMs - Date.now());
    S.waitTargetAtMs = targetAtMs;
    S.waitTimer = setTimeout(() => {
      S.waitTimer = null;
      S.phase = "ready";
      S.readyAtPerf = performance.now();
      S.readyAtMs = Date.now();
      S.updatedAt = Date.now();
      render();
      hub.persistActiveBundle();
    }, remain);
  }

  function applySavedState(saved) {
    clearWaitTimer();
    if (!saved || typeof saved !== "object") return;

    const samples = Array.isArray(saved.samples)
      ? saved.samples
          .slice(0, ROUNDS_PER_GAME)
          .map((x) => ({ ms: Number(x?.ms) || 0, foul: Boolean(x?.foul) }))
      : [];

    S.samples = samples;
    S.lastEntry = saved.lastEntry
      ? { ms: Number(saved.lastEntry.ms) || 0, foul: Boolean(saved.lastEntry.foul) }
      : (samples.length ? samples[samples.length - 1] : null);
    S.updatedAt = hub.parseTs(saved.updatedAt) || Date.now();

    const savedPhase = saved.phase || "idle";
    if (savedPhase === "waiting") {
      const targetAt = Number(saved.waitTargetAtMs) || 0;
      if (targetAt > Date.now()) {
        S.phase = "waiting";
        scheduleWaitUntil(targetAt);
      } else {
        S.phase = "ready";
        S.readyAtMs = targetAt || Date.now();
        S.readyAtPerf = performance.now();
      }
    } else if (savedPhase === "ready") {
      S.phase = "ready";
      S.readyAtMs = Number(saved.readyAtMs) || Date.now();
      S.readyAtPerf = performance.now();
    } else {
      S.phase = ["idle", "result", "foul"].includes(savedPhase) ? savedPhase : "idle";
    }
  }

  function updateLobbyBadge(savedOrRecords = null) {
    const el = document.getElementById("badge-reaction");
    if (!el) return;

    let saved = null;
    if (savedOrRecords && !Array.isArray(savedOrRecords) && typeof savedOrRecords === "object") {
      saved = savedOrRecords;
    } else if (typeof hub.getSavedGameByType === "function") {
      saved = hub.getSavedGameByType("reaction");
    }

    if (saved && Array.isArray(saved.samples) && saved.samples.length > 0 && saved.samples.length < ROUNDS_PER_GAME) {
      el.textContent = `진행 중 (${saved.samples.length}/${ROUNDS_PER_GAME})`;
      el.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold mb-1.5";
      return;
    }

    if (S.samples.length > 0 && S.samples.length < ROUNDS_PER_GAME) {
      el.textContent = `진행 중 (${S.samples.length}/${ROUNDS_PER_GAME})`;
      el.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold mb-1.5";
      return;
    }

    el.textContent = "새 판";
    el.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
  }

  function render() {
    if (hub.pageType === "lobby") {
      updateLobbyBadge();
      return;
    }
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

  function openReactionResultModal(best, avg, fouls) {
    const emojiEl = document.getElementById("result-emoji");
    const titleEl = document.getElementById("result-title");
    const subEl = document.getElementById("result-subtitle");
    const box = document.getElementById("result-extra-box");
    const nextBtn = document.getElementById("btn-modal-next");

    const isNewBest = S.bestSingleMs !== null && best <= S.bestSingleMs;
    if (emojiEl) emojiEl.textContent = isNewBest ? "🏆" : (fouls === 0 ? "⚡" : "🎯");
    if (titleEl) titleEl.textContent = isNewBest ? "1회 최고기록!" : "5회 1판 완료!";
    if (subEl) {
      subEl.textContent = fouls > 0
        ? `부정출발 ${fouls}회 포함 · 랭킹에 저장되었습니다.`
        : "기록이 랭킹에 저장되었습니다.";
    }

    if (box) {
      box.classList.remove("hidden");
      box.innerHTML = `<div class="text-xs text-zinc-400 mb-1">1판 평균속도</div><div class="text-2xl font-black text-sky-400">${avg}ms</div>`;
    }

    document.getElementById("res-lbl1").textContent = "1회 최고";
    document.getElementById("res-col1").textContent = `${best}ms`;
    document.getElementById("res-lbl2").textContent = "1판 평균";
    document.getElementById("res-col2").textContent = `${avg}ms`;
    document.getElementById("res-lbl3").textContent = "부정출발";
    document.getElementById("res-col3").textContent = `${fouls}회`;

    if (nextBtn) {
      nextBtn.textContent = "다시 시작";
      nextBtn.onclick = async () => {
        hub.closeAllModals();
        await startNewGame();
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  function armWaitRound() {
    clearWaitTimer();
    if (S.samples.length >= ROUNDS_PER_GAME) {
      S.samples = [];
      S.lastEntry = null;
    }
    S.phase = "waiting";
    S.updatedAt = Date.now();
    const delayMs = 1200 + Math.floor(Math.random() * 2300);
    scheduleWaitUntil(Date.now() + delayMs);
    render();
    hub.persistActiveBundle();
  }

  async function finishGameIfReady() {
    if (S.samples.length < ROUNDS_PER_GAME || S.saving) return;
    S.saving = true;
    const { best, avg, fouls } = calcStats(S.samples);
    const prevBest = S.bestSingleMs;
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
    S.updatedAt = Date.now();
    await hub.persistActiveBundle();
    const foulNote = fouls > 0 ? ` · 부정 ${fouls}회` : "";
    hub.showToast(`1판 저장 완료 · 1회 최고 ${best}ms / 1판 평균 ${avg}ms${foulNote}`, 2600);
    const wasNewRecord = prevBest === null || best <= prevBest;
    setTimeout(() => openReactionResultModal(best, avg, fouls, wasNewRecord), 250);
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
      S.waitTargetAtMs = 0;
      const entry = { ms: FOUL_PENALTY_MS, foul: true };
      S.lastEntry = entry;
      S.samples.push(entry);
      S.phase = "foul";
      S.updatedAt = Date.now();
      render();
      hub.showToast(`부정출발! ${FOUL_PENALTY_MS}ms 패널티가 기록됩니다.`, 1800);
      if (S.samples.length >= ROUNDS_PER_GAME) {
        await finishGameIfReady();
        render();
      } else {
        await hub.persistActiveBundle();
      }
      return;
    }

    if (S.phase === "ready") {
      const elapsed = S.readyAtPerf > 0
        ? Math.max(1, Math.round(performance.now() - S.readyAtPerf))
        : Math.max(1, Math.round(Date.now() - (S.readyAtMs || Date.now())));
      const entry = { ms: elapsed, foul: false };
      S.lastEntry = entry;
      S.samples.push(entry);
      S.phase = "result";
      S.updatedAt = Date.now();
      render();
      if (S.samples.length >= ROUNDS_PER_GAME) {
        await finishGameIfReady();
        render();
      } else {
        await hub.persistActiveBundle();
      }
    }
  }

  async function startNewGame() {
    clearWaitTimer();
    S.waitTargetAtMs = 0;
    S.readyAtPerf = 0;
    S.readyAtMs = 0;
    S.samples = [];
    S.lastEntry = null;
    S.phase = "idle";
    S.updatedAt = Date.now();
    render();
    await hub.persistActiveBundle();
  }

  function bindEvents() {
    if (hub.pageType !== "reaction") return;
    document.getElementById("rx-pad")?.addEventListener("pointerdown", handlePadPointerDown);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && S.phase === "waiting") {
        hub.persistActiveBundle();
      } else if (!document.hidden && S.phase === "waiting" && S.waitTargetAtMs > 0) {
        scheduleWaitUntil(S.waitTargetAtMs);
      }
    });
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
      if (ctx?.savedGame) {
        applySavedState(ctx.savedGame);
      }
      updateLobbyBadge(ctx?.savedGame || recs);
      render();
    },
    applySavedState,
    getSnapshot,
    onBeforeSignOut() {
      clearWaitTimer();
    },
    updateLobbyBadge,
    renderAll: render,
    startNewGame,
    needsForfeit() {
      return !S.saving && (S.phase === "waiting" || S.phase === "ready" || (S.samples.length > 0 && S.samples.length < ROUNDS_PER_GAME));
    },
    getForfeitMessage(actionLabel = "새 게임") {
      const remaining = Math.max(1, ROUNDS_PER_GAME - S.samples.length);
      return `진행 중인 판(${S.samples.length}/${ROUNDS_PER_GAME}회)이 있습니다. ${actionLabel}하면 <strong>나머지 ${remaining}회가 모두 ${FOUL_PENALTY_MS}ms(부정출발)로 기록</strong>되고 저장됩니다.`;
    },
    async onForfeitConfirmed() {
      if (S.saving) return;
      clearWaitTimer();
      S.waitTargetAtMs = 0;
      S.readyAtPerf = 0;
      S.readyAtMs = 0;
      while (S.samples.length < ROUNDS_PER_GAME) {
        const entry = { ms: FOUL_PENALTY_MS, foul: true };
        S.samples.push(entry);
        S.lastEntry = entry;
      }
      S.phase = "foul";
      S.updatedAt = Date.now();
      render();
      await finishGameIfReady();
    },
    getHelpContent() {
      return {
        title: "반응속도 규칙",
        html: `
          <p><strong>방법:</strong> 빨간 대기 화면이 <strong>초록색</strong>으로 바뀌는 순간 터치/클릭합니다.</p>
          <p><strong>부정출발:</strong> 초록색이 되기 전에 누르면 <strong>${FOUL_PENALTY_MS}ms 패널티</strong>가 해당 회차 기록으로 들어갑니다.</p>
          <p><strong>새 게임:</strong> 진행 중 새 게임을 시작하면 <strong>나머지 회차가 모두 ${FOUL_PENALTY_MS}ms로 기록</strong>된 뒤 저장됩니다.</p>
          <p><strong>진행 저장:</strong> 중간에 나가도 현재 판 진행상황이 자동 저장되며, 5회 완료 시 <strong>1회 최고</strong>·<strong>1판 최고</strong>·<strong>평균속도</strong>가 랭킹에 반영됩니다.</p>
        `
      };
    }
  });
})();
