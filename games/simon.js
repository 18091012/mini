(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const FREQS = [329.63, 261.63, 220.0, 392.0]; // 초록, 빨강, 노랑, 파랑

  const S = {
    sequence: [],
    userIndex: 0,
    phase: "idle", // idle | showing | input | gameover
    soundOn: true,
    playingToken: 0,
    bestScore: null,
    avgScore: null,
    lastCleared: null,
    updatedAt: 0,
    saving: false
  };

  let audioCtx = null;

  function beep(freq, ms = 240, type = "sine") {
    if (!S.soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + ms / 1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + ms / 1000);
    } catch (_) {}
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function parseSimonMeta(raw, attempts = 0) {
    let cleared = null;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "cleared") cleared = Number(v);
      }
    }
    if (cleared === null || Number.isNaN(cleared)) {
      cleared = Number(attempts) > 0 ? Number(attempts) : null;
    }
    return { cleared };
  }

  function computeSummary(records) {
    const scores = [];
    for (const r of records || []) {
      const { cleared } = parseSimonMeta(r.target_word, r.attempts);
      if (cleared !== null && !Number.isNaN(cleared)) scores.push(cleared);
    }
    if (!scores.length) return { best: null, avg: null, count: 0, last: null };
    const best = Math.max(...scores);
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    return { best, avg, count: scores.length, last: scores[scores.length - 1] };
  }

  function getSnapshot() {
    return {
      sequence: S.sequence.slice(),
      userIndex: S.userIndex,
      phase: S.phase === "showing" ? "input" : S.phase,
      soundOn: S.soundOn,
      updatedAt: S.updatedAt || Date.now()
    };
  }

  function applySavedState(saved) {
    S.playingToken += 1;
    if (!saved || typeof saved !== "object") return;
    S.sequence = Array.isArray(saved.sequence)
      ? saved.sequence.map((n) => Number(n)).filter((n) => n >= 0 && n <= 3)
      : [];
    S.userIndex = Math.max(0, Math.min(Number(saved.userIndex) || 0, S.sequence.length));
    const savedPhase = saved.phase || "idle";
    if (S.sequence.length > 0 && savedPhase !== "gameover") {
      S.phase = "input";
    } else if (savedPhase === "gameover") {
      S.phase = "gameover";
    } else {
      S.phase = "idle";
    }
    S.soundOn = saved.soundOn !== false;
    S.updatedAt = hub.parseTs(saved.updatedAt) || Date.now();
  }

  function updateLobbyBadge(savedOrRecords = null) {
    const el = document.getElementById("badge-simon");
    if (!el) return;

    let saved = null;
    if (savedOrRecords && !Array.isArray(savedOrRecords) && typeof savedOrRecords === "object") {
      saved = savedOrRecords;
    } else if (typeof hub.getSavedGameByType === "function") {
      saved = hub.getSavedGameByType("simon");
    }

    const activeSeq = saved?.sequence || (S.phase !== "idle" && S.phase !== "gameover" ? S.sequence : []);
    const activePhase = saved?.phase || S.phase;
    if (Array.isArray(activeSeq) && activeSeq.length > 0 && activePhase !== "gameover") {
      el.textContent = `진행 중 (${activeSeq.length}라운드)`;
      el.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold mb-1.5";
      return;
    }

    el.textContent = "새 판";
    el.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
  }

  function setPadsEnabled(enabled) {
    document.querySelectorAll("[data-sm-color]").forEach((btn) => {
      btn.disabled = !enabled;
    });
  }

  async function flash(colorIdx, duration = 360) {
    const pad = document.querySelector(`[data-sm-color="${colorIdx}"]`);
    if (!pad) return;
    pad.classList.add("lit");
    beep(FREQS[colorIdx], duration);
    await sleep(duration);
    pad.classList.remove("lit");
  }

  function render() {
    if (hub.pageType === "lobby") {
      updateLobbyBadge();
      return;
    }
    if (hub.pageType !== "simon") return;

    const roundEl = document.getElementById("sm-round");
    const bestEl = document.getElementById("sm-best");
    const avgEl = document.getElementById("sm-avg");
    const statusEl = document.getElementById("sm-status");
    const progressEl = document.getElementById("sm-progress");
    const startBtn = document.getElementById("sm-start");
    const soundBtn = document.getElementById("sm-sound");

    if (roundEl) roundEl.textContent = String(S.sequence.length);
    if (bestEl) bestEl.textContent = S.bestScore !== null ? `${S.bestScore}R` : "--";
    if (avgEl) avgEl.textContent = S.avgScore !== null ? `${S.avgScore}R` : "--";
    if (progressEl) progressEl.textContent = `${S.userIndex} / ${S.sequence.length}`;
    if (soundBtn) soundBtn.textContent = S.soundOn ? "소리 ON" : "소리 OFF";

    if (statusEl) {
      if (S.phase === "showing") statusEl.textContent = "순서를 잘 보세요...";
      else if (S.phase === "input") statusEl.textContent = "따라 누르세요!";
      else if (S.phase === "gameover") {
        statusEl.textContent = `종료 · ${S.lastCleared ?? 0}라운드 통과`;
      } else {
        statusEl.textContent = "반짝이는 순서를 기억해서 따라 누르세요";
      }
    }

    if (startBtn) {
      const busy = S.phase === "showing" || S.phase === "input" || S.saving;
      startBtn.disabled = busy;
      startBtn.textContent = busy ? "진행 중..." : (S.phase === "gameover" ? "다시 시작" : "게임 시작");
    }

    setPadsEnabled(S.phase === "input" && !S.saving);
  }

  async function playSequence(token) {
    S.phase = "showing";
    S.userIndex = 0;
    render();
    await sleep(450);
    if (token !== S.playingToken) return;

    const stepDur = Math.max(180, 420 - S.sequence.length * 14);
    const gap = Math.max(90, 180 - S.sequence.length * 6);

    for (const c of S.sequence) {
      if (token !== S.playingToken) return;
      await flash(c, stepDur);
      await sleep(gap);
    }

    if (token !== S.playingToken) return;
    S.phase = "input";
    S.updatedAt = Date.now();
    render();
    hub.persistActiveBundle();
  }

  async function nextRound(token) {
    S.sequence.push(Math.floor(Math.random() * 4));
    S.userIndex = 0;
    S.updatedAt = Date.now();
    await hub.persistActiveBundle();
    await playSequence(token);
  }

  async function startSession() {
    if (S.saving) return;
    S.playingToken += 1;
    const token = S.playingToken;
    S.sequence = [];
    S.userIndex = 0;
    S.phase = "showing";
    S.updatedAt = Date.now();
    await nextRound(token);
  }

  async function commitClearedScore(cleared) {
    if (S.saving) return;
    S.saving = true;
    const safeCleared = Math.max(0, Number(cleared) || 0);
    S.lastCleared = safeCleared;
    S.bestScore = S.bestScore === null ? safeCleared : Math.max(S.bestScore, safeCleared);

    await hub.insertRecordToSupabase({
      game_type: "simon",
      mode: "classic",
      target_word: `cleared:${safeCleared}`,
      attempts: safeCleared,
      placement: 1,
      is_win: safeCleared > 0,
      clear_seconds: safeCleared,
      knockouts: 0
    });

    const recs = typeof hub.getUserRecordsByType === "function" ? hub.getUserRecordsByType("simon") : [];
    const summary = computeSummary(recs);
    if (summary.count > 0) {
      S.bestScore = summary.best;
      S.avgScore = summary.avg;
    }

    S.saving = false;
    S.updatedAt = Date.now();
    await hub.persistActiveBundle();
  }

  function openSimonResultModal(cleared) {
    const emojiEl = document.getElementById("result-emoji");
    const titleEl = document.getElementById("result-title");
    const subEl = document.getElementById("result-subtitle");
    const box = document.getElementById("result-extra-box");
    const nextBtn = document.getElementById("btn-modal-next");

    const isNewBest = S.bestScore !== null && cleared >= S.bestScore && cleared > 0;
    if (emojiEl) emojiEl.textContent = isNewBest ? "🏆" : (cleared > 0 ? "🎯" : "😢");
    if (titleEl) titleEl.textContent = isNewBest ? "최고기록!" : "게임 종료";
    if (subEl) subEl.textContent = cleared > 0 ? "기록이 랭킹에 저장되었습니다." : "다음 판에서 다시 도전해보세요.";

    if (box) {
      box.classList.remove("hidden");
      box.innerHTML = `<div class="text-xs text-zinc-400 mb-1">통과 라운드</div><div class="text-2xl font-black text-emerald-400">${cleared}R</div>`;
    }

    const recs = typeof hub.getUserRecordsByType === "function" ? hub.getUserRecordsByType("simon") : [];
    document.getElementById("res-lbl1").textContent = "최고기록";
    document.getElementById("res-col1").textContent = S.bestScore !== null ? `${S.bestScore}R` : "-";
    document.getElementById("res-lbl2").textContent = "평균기록";
    document.getElementById("res-col2").textContent = S.avgScore !== null ? `${S.avgScore}R` : "-";
    document.getElementById("res-lbl3").textContent = "총 판수";
    document.getElementById("res-col3").textContent = `${recs.length}판`;

    if (nextBtn) {
      nextBtn.textContent = "다시 시작";
      nextBtn.onclick = async () => {
        hub.closeAllModals();
        await startSession();
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function handlePadInput(colorIdx) {
    if (hub.pageType !== "simon" || S.phase !== "input" || S.saving) return;
    const token = S.playingToken;
    await flash(colorIdx, 180);
    if (token !== S.playingToken) return;

    if (colorIdx !== S.sequence[S.userIndex]) {
      S.phase = "gameover";
      beep(120, 420, "sawtooth");
      const cleared = Math.max(0, S.sequence.length - 1);
      render();
      await commitClearedScore(cleared);
      render();
      hub.showToast(`게임 종료 · ${cleared}라운드 기록 저장 완료`, 2600);
      setTimeout(() => openSimonResultModal(cleared), 300);
      return;
    }

    S.userIndex += 1;
    S.updatedAt = Date.now();
    render();
    hub.persistActiveBundle();

    if (S.userIndex >= S.sequence.length) {
      S.phase = "showing";
      render();
      await sleep(550);
      if (token !== S.playingToken) return;
      await nextRound(token);
    }
  }

  async function resetGame() {
    S.playingToken += 1;
    S.sequence = [];
    S.userIndex = 0;
    S.phase = "idle";
    S.updatedAt = Date.now();
    render();
    await hub.persistActiveBundle();
  }

  function bindEvents() {
    if (hub.pageType !== "simon") return;
    document.querySelectorAll("[data-sm-color]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        handlePadInput(Number(btn.dataset.smColor));
      });
    });
    document.getElementById("sm-start")?.addEventListener("click", startSession);
    document.getElementById("sm-sound")?.addEventListener("click", () => {
      S.soundOn = !S.soundOn;
      S.updatedAt = Date.now();
      render();
      hub.persistActiveBundle();
    });
  }

  bindEvents();

  hub.registerGame("simon", {
    onUserDataLoaded(ctx) {
      const recs = Array.isArray(ctx?.records)
        ? ctx.records.filter((r) => r.game_type === "simon")
        : null;
      if (recs) {
        const summary = computeSummary(recs);
        S.bestScore = summary.best;
        S.avgScore = summary.avg;
        S.lastCleared = summary.last;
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
      S.playingToken += 1;
    },
    updateLobbyBadge,
    renderAll: render,
    startNewGame: resetGame,
    needsForfeit() {
      return !S.saving && S.sequence.length > 0 && (S.phase === "showing" || S.phase === "input");
    },
    getForfeitMessage(actionLabel = "새 게임") {
      const cleared = Math.max(0, S.sequence.length - 1);
      return `진행 중인 판(${S.sequence.length}라운드)이 있습니다. ${actionLabel}하면 현재 <strong>${cleared}라운드 통과 기록이 저장</strong>되고 새 판을 시작합니다.`;
    },
    async onForfeitConfirmed() {
      S.playingToken += 1;
      const cleared = Math.max(0, S.sequence.length - 1);
      S.phase = "gameover";
      render();
      await commitClearedScore(cleared);
    },
    getHelpContent() {
      return {
        title: "사이먼 규칙",
        html: `
          <p><strong>방법:</strong> 4색 패드가 반짝이는 순서를 기억해 같은 순서로 누릅니다.</p>
          <p><strong>기록:</strong> 틀리면 그 직전까지 통과한 라운드가 저장되며, <strong>최고기록</strong>과 <strong>평균기록</strong>으로 집계됩니다.</p>
          <p><strong>진행 저장:</strong> 중간에 나가도 현재 라운드 진행상황이 자동 저장됩니다.</p>
        `
      };
    }
  });
})();
