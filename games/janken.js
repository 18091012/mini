(function () {
  const internal = window.__HubInternal;
  if (!internal) return;

  const {
    PAGE_TYPE, hubState, setText, getWinRate, parseTs,
    showToast, closeAllModals, registerGame, persistActiveBundle,
    insertRecordToSupabase, getUserRecordsByType
  } = internal;

  const CHOICES = ["rock", "scissors", "paper"];
  const CHOICE_META = {
    rock: { label: "묵", icon: "✊", ledId: "led-rock", activeCls: "active-rock" },
    scissors: { label: "찌", icon: "✌️", ledId: "led-scissors", activeCls: "active-scissors" },
    paper: { label: "빠", icon: "🖐️", ledId: "led-paper", activeCls: "active-paper" }
  };
  const TARGET_STREAK = 5;
  const WIN_5_POINTS = 30;
  const FAIL_POINTS = -1;

  const state = {
    streak: 0,          // 현재 5연승 도전 내 누적 승수 (0~4)
    rounds: 0,          // 현재 도전 내 진행 판수
    lastPlayer: null,
    lastCpu: null,
    lastOutcome: null,  // "win" | "draw" | "lose" | null
    spinning: false,
    updatedAt: 0,
    stats: {
      points: 0,
      fiveWins: 0,
      wins: 0,
      played: 0
    }
  };

  function judge(player, cpu) {
    if (player === cpu) return "draw";
    if (
      (player === "rock" && cpu === "scissors") ||
      (player === "scissors" && cpu === "paper") ||
      (player === "paper" && cpu === "rock")
    ) return "win";
    return "lose";
  }

  function rebuildStatsFromRecords(rows) {
    const next = { points: 0, fiveWins: 0, wins: 0, played: 0 };
    for (const r of rows || []) {
      if (r.game_type !== "janken") continue;
      const won = Boolean(r.is_win);
      const winsInChallenge = won ? TARGET_STREAK : Math.max(0, Math.min(4, Number(r.attempts) || 0));
      next.played += 1;
      next.wins += winsInChallenge;
      if (won) {
        next.fiveWins += 1;
        next.points += WIN_5_POINTS;
      } else {
        next.points += FAIL_POINTS;
      }
    }
    state.stats = next;
  }

  function highlightLed(choice) {
    CHOICES.forEach((c) => {
      const el = document.getElementById(CHOICE_META[c].ledId);
      if (!el) return;
      el.classList.remove("active-rock", "active-scissors", "active-paper");
      el.classList.add("opacity-45");
      if (c === choice) {
        el.classList.remove("opacity-45");
        el.classList.add(CHOICE_META[c].activeCls);
      }
    });
  }

  function playSpinSoundTick(step) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = 420 + (step % 6) * 110;
      gain.gain.value = 0.03;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.055);
      setTimeout(() => ctx.close().catch(() => {}), 120);
    } catch (_) {}
  }

  function renderStreakDots() {
    const wrap = document.getElementById("janken-streak-dots");
    if (!wrap) return;
    wrap.innerHTML = Array.from({ length: TARGET_STREAK }, (_, idx) => {
      const filled = idx < state.streak;
      return `<span class="w-3.5 h-3.5 rounded-full border ${
        filled ? "bg-amber-400 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.85)]" : "bg-zinc-900 border-zinc-700"
      }"></span>`;
    }).join("");
    setText("janken-streak-text", `${state.streak} / ${TARGET_STREAK}`);
  }

  function renderHud() {
    const ptStr = `${state.stats.points >= 0 ? "+" : ""}${state.stats.points.toLocaleString()}pt`;
    setText("jk-hud-points", ptStr);
    setText("jk-hud-5wins", `${state.stats.fiveWins}회`);
    setText("jk-hud-wins", `${state.stats.wins}승`);
  }

  function renderAll() {
    renderStreakDots();
    renderHud();
    if (state.lastCpu) highlightLed(state.lastCpu);
    else highlightLed(null);

    document.querySelectorAll(".janken-pick").forEach((btn) => {
      btn.disabled = state.spinning;
    });
  }

  async function finishChallenge(won) {
    const winsInRun = won ? TARGET_STREAK : state.streak;
    const delta = won ? WIN_5_POINTS : FAIL_POINTS;

    state.stats.played += 1;
    state.stats.wins += winsInRun;
    if (won) state.stats.fiveWins += 1;
    state.stats.points += delta;

    const meta = `streak:${winsInRun}|delta:${delta}|cpu:${state.lastCpu || ""}`;
    await insertRecordToSupabase({
      game_type: "janken",
      mode: "5_streak",
      target_word: meta,
      attempts: winsInRun,
      is_win: won
    });

    // 다음 5연승 도전으로 리셋
    state.streak = 0;
    state.rounds = 0;
    state.updatedAt = Date.now();
    await persistActiveBundle();
    renderAll();

    document.getElementById("result-emoji").textContent = won ? "🏆" : "💥";
    document.getElementById("result-title").textContent = won ? "5연승 달성! (+30pt)" : "도전 실패 (-1pt)";
    document.getElementById("result-subtitle").textContent = won
      ? "오락기 5연승을 완주해 30포인트를 획득했습니다."
      : `${winsInRun}연승에서 패배해 연승이 초기화되었습니다.`;

    const extra = document.getElementById("result-extra-box");
    if (extra) {
      extra.classList.remove("hidden");
      extra.innerHTML = `<span class="text-xs text-zinc-400">이번 정산: </span><strong class="text-sm ${won ? "text-emerald-400" : "text-rose-400"}">${delta >= 0 ? `+${delta}pt` : `${delta}pt`}</strong>`;
    }

    setText("res-lbl1", "포인트");
    setText("res-col1", `${state.stats.points >= 0 ? "+" : ""}${state.stats.points.toLocaleString()}pt`);
    setText("res-lbl2", "5승 횟수");
    setText("res-col2", `${state.stats.fiveWins}회`);
    setText("res-lbl3", "승수");
    setText("res-col3", `${state.stats.wins}승`);

    const nextBtn = document.getElementById("btn-modal-next");
    if (nextBtn) {
      nextBtn.textContent = "다음 5연승 도전";
      nextBtn.onclick = () => {
        closeAllModals();
        renderAll();
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  function runLedSpin(playerChoice) {
    if (state.spinning) return;
    state.spinning = true;
    state.lastPlayer = playerChoice;
    renderAll();

    const finalCpu = CHOICES[Math.floor(Math.random() * CHOICES.length)];
    const totalSteps = 12; // 뾰로로롱 회전 스텝
    let step = 0;

    setText("janken-status-banner", "LED 회전 중... 뾰로로롱!");
    setText("janken-detail-sub", `내 선택: ${CHOICE_META[playerChoice].label}`);

    const timer = setInterval(() => {
      const idx = step % CHOICES.length;
      highlightLed(CHOICES[idx]);
      playSpinSoundTick(step);
      step += 1;

      if (step >= totalSteps) {
        clearInterval(timer);
        state.lastCpu = finalCpu;
        highlightLed(finalCpu);

        const outcome = judge(playerChoice, finalCpu);
        state.lastOutcome = outcome;
        state.rounds += 1;
        state.spinning = false;
        state.updatedAt = Date.now();

        if (outcome === "draw") {
          setText("janken-status-banner", `무승부! (내 ${CHOICE_META[playerChoice].label} vs LED ${CHOICE_META[finalCpu].label})`);
          setText("janken-detail-sub", `연승 유지 (${state.streak}/${TARGET_STREAK}) · 다시 선택하세요`);
          persistActiveBundle();
          renderAll();
          return;
        }

        if (outcome === "win") {
          state.streak += 1;
          setText("janken-status-banner", `승리! (${state.streak}/${TARGET_STREAK}연승)`);
          setText("janken-detail-sub", `내 ${CHOICE_META[playerChoice].label} > LED ${CHOICE_META[finalCpu].label}`);
          persistActiveBundle();
          renderAll();

          if (state.streak >= TARGET_STREAK) {
            setTimeout(() => finishChallenge(true), 320);
          }
          return;
        }

        // 패배 -> 즉시 5연승 도전 실패(-1pt) 및 리셋
        setText("janken-status-banner", `패배! (내 ${CHOICE_META[playerChoice].label} < LED ${CHOICE_META[finalCpu].label})`);
        setText("janken-detail-sub", "5연승 도전 실패 · -1pt 정산");
        setTimeout(() => finishChallenge(false), 320);
      }
    }, 75);
  }

  function applySavedState(saved) {
    if (!saved) return;
    state.streak = Math.max(0, Math.min(4, Number(saved.streak) || 0));
    state.rounds = Math.max(0, Number(saved.rounds) || 0);
    state.lastPlayer = CHOICE_META[saved.lastPlayer] ? saved.lastPlayer : null;
    state.lastCpu = CHOICE_META[saved.lastCpu] ? saved.lastCpu : null;
    state.lastOutcome = saved.lastOutcome || null;
    state.updatedAt = parseTs(saved.updatedAt) || Date.now();
  }

  function bindEvents() {
    if (PAGE_TYPE !== "janken") return;
    document.querySelectorAll(".janken-pick").forEach((btn) => {
      btn.addEventListener("click", () => runLedSpin(btn.dataset.choice));
    });

    // 진행 중 이탈 시 저장 보장
    const saveOnLeave = () => {
      if (!hubState.currentUser) return;
      try {
        const key = internal.getStorageKey("active_bundle", hubState.currentUser.id);
        const raw = localStorage.getItem(key);
        const base = raw ? JSON.parse(raw) : { updatedAt: Date.now() };
        base.updatedAt = Date.now();
        base.janken = {
          streak: state.streak,
          rounds: state.rounds,
          lastPlayer: state.lastPlayer,
          lastCpu: state.lastCpu,
          lastOutcome: state.lastOutcome,
          updatedAt: Date.now()
        };
        localStorage.setItem(key, JSON.stringify(base));
      } catch (_) {}
      persistActiveBundle().catch(() => {});
    };
    window.addEventListener("pagehide", saveOnLeave);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") saveOnLeave();
    });
  }

  bindEvents();

  registerGame("janken", {
    onUserDataLoaded({ records, savedGame }) {
      const rows = (records || []).filter((r) => r.game_type === "janken");
      rebuildStatsFromRecords(rows);
      applySavedState(savedGame);
    },
    applySavedState,
    getSnapshot() {
      return {
        streak: state.streak,
        rounds: state.rounds,
        lastPlayer: state.lastPlayer,
        lastCpu: state.lastCpu,
        lastOutcome: state.lastOutcome,
        updatedAt: state.updatedAt
      };
    },
    updateLobbyBadge(saved) {
      const badge = document.getElementById("badge-janken");
      if (!badge) return;
      const st = saved || state;
      if ((st.streak || 0) > 0) {
        badge.textContent = `도전 중 (${st.streak}/5연승)`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold mb-1.5";
      } else {
        badge.textContent = "5연승 도전";
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    },
    renderAll,
    needsForfeit() {
      return !state.spinning && (state.streak > 0 || state.rounds > 0);
    },
    getForfeitMessage(actionLabel) {
      return `현재 <strong>${state.streak}연승</strong> 도전 중입니다. ${actionLabel}하면 도전 실패로 <strong>-1pt</strong> 패배 기록됩니다.`;
    },
    async onForfeitConfirmed() {
      await finishChallenge(false);
    },
    async startNewGame() {
      state.streak = 0;
      state.rounds = 0;
      state.lastPlayer = null;
      state.lastCpu = null;
      state.lastOutcome = null;
      state.updatedAt = Date.now();
      await persistActiveBundle();
      setText("janken-status-banner", "묵 · 찌 · 빠 중 선택하세요");
      setText("janken-detail-sub", "중간 포기 불가 · 5연승 시 +30pt, 패배 시 -1pt");
      highlightLed(null);
      renderAll();
      showToast("새 5연승 도전을 시작합니다.");
    },
    getHelpContent() {
      return {
        title: "짱깬뽀 오락기 규칙",
        html: `
          <p>아래 <strong>빨강(묵) · 초록(찌) · 파랑(빠)</strong> 버튼 중 하나를 누르면 LED가 회전한 뒤 승·무·패가 결정됩니다.</p>
          <p><strong>중간 수령 없이 5연승</strong>을 달성하면 <strong>+30pt</strong>와 5승 횟수 +1이 기록되고, 패배 시 <strong>-1pt</strong>와 함께 연승이 초기화됩니다.</p>
          <p>무승부는 연승을 유지하며, 진행 중 새 게임·이탈 시 연승 상태가 저장되고 새 게임은 패배 처리됩니다.</p>
        `
      };
    }
  });
})();
