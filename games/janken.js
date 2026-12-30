(function () {
  const internal = window.__HubInternal;
  const LOCAL_KEY = "janken_standalone_v1";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const CHOICES = ["rock", "scissors", "paper"];
  const LABEL = { rock: "묵", scissors: "찌", paper: "빠" };
  const COLOR = {
    rock: "#ef4444",     // 빨강
    scissors: "#22c55e", // 초록
    paper: "#3b82f6"     // 파랑
  };
  const TARGET_STREAK = 5;

  // 16x16 도트 매트릭스 기준 각 손모양 좌표 (켜질 때 해당 색깔 1색으로 통일)
  // 0 = 꺼짐, 1 = 켜짐
  const HAND_PATTERNS = {
    rock: [
      "0000000000000000",
      "0000000000000000",
      "0000111111100000",
      "0001100100110000",
      "0011011011011000",
      "0010010010011000",
      "0010010010011000",
      "0011111111111000",
      "0010000000011000",
      "0010001110010000",
      "0001100000110000",
      "0000111111100000",
      "0000010001000000",
      "0000010001000000",
      "0000000000000000",
      "0000000000000000"
    ],
    scissors: [
      "0000011001100000",
      "0000100110010000",
      "0000100110010000",
      "0000100110010000",
      "0000100110010000",
      "0000011001100000",
      "0001111111110000",
      "0010001001001000",
      "0010011001101000",
      "0010000000001000",
      "0001100000110000",
      "0000111111100000",
      "0000010001000000",
      "0000010001000000",
      "0000000000000000",
      "0000000000000000"
    ],
    paper: [
      "0000011011000000",
      "0001101010110000",
      "0001001010010000",
      "0001001010010110",
      "0001001010011001",
      "0001000000001001",
      "0111000000001010",
      "1001000000001100",
      "1001000000001000",
      "0110000000011000",
      "0001000000110000",
      "0000111111100000",
      "0000010001000000",
      "0000010001000000",
      "0000000000000000",
      "0000000000000000"
    ]
  };

  const state = {
    streak: 0,
    rounds: 0,
    spinning: false,
    lastCpu: null,
    stats: { points: 0, fiveWins: 0, wins: 0, played: 0 }
  };

  const GRID_SIZE = 16;
  let dotMatrix = [];

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function buildLedSvg() {
    const svg = document.getElementById("janken-led-svg");
    if (!svg) return;
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.replaceChildren();
    dotMatrix = [];

    const pad = 6;
    const step = (100 - pad * 2) / (GRID_SIZE - 1);

    for (let r = 0; r < GRID_SIZE; r++) {
      const row = [];
      for (let c = 0; c < GRID_SIZE; c++) {
        const cx = pad + c * step;
        const cy = pad + r * step;
        const circle = createSvgEl("circle", {
          cx: cx.toFixed(2),
          cy: cy.toFixed(2),
          r: "2.35",
          fill: "#1f2433",
          opacity: "0.45"
        });
        svg.appendChild(circle);
        row.push(circle);
      }
      dotMatrix.push(row);
    }
  }

  function setLedMode(mode) {
    if (!dotMatrix.length) buildLedSvg();

    // 대기("all")일 때는 기본 빨강(묵) 테두리로 대기 표시
    const targetMode = HAND_PATTERNS[mode] ? mode : "rock";
    const pattern = HAND_PATTERNS[targetMode];
    const activeColor = COLOR[targetMode];

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const el = dotMatrix[r][c];
        const isOn = pattern[r][c] === "1";
        if (isOn) {
          el.setAttribute("fill", activeColor);
          el.setAttribute("opacity", "1");
          el.setAttribute("r", "2.75");
        } else {
          el.setAttribute("fill", "#1f2433");
          el.setAttribute("opacity", "0.35");
          el.setAttribute("r", "1.9");
        }
      }
    }
  }

  function saveStandalone() {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify({
        streak: state.streak, rounds: state.rounds, lastCpu: state.lastCpu, stats: state.stats
      }));
    } catch (_) {}
  }

  function loadStandalone() {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      state.streak = Math.max(0, Math.min(4, Number(d.streak) || 0));
      state.rounds = Math.max(0, Number(d.rounds) || 0);
      state.lastCpu = d.lastCpu || null;
      if (d.stats) state.stats = { ...state.stats, ...d.stats };
    } catch (_) {}
  }

  function renderHud() {
    setText("janken-streak-text", `${state.streak} / ${TARGET_STREAK}`);
    setText("jk-hud-points", `${state.stats.points >= 0 ? "+" : ""}${state.stats.points}pt`);
    setText("jk-hud-5wins", `${state.stats.fiveWins}회`);
    setText("jk-hud-wins", `${state.stats.wins}승`);
    document.querySelectorAll(".janken-pick").forEach((b) => { b.disabled = state.spinning; });
  }

  function judge(p, c) {
    if (p === c) return "draw";
    if ((p === "rock" && c === "scissors") || (p === "scissors" && c === "paper") || (p === "paper" && c === "rock")) return "win";
    return "lose";
  }

  function playTone(step) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 520 + (step % 7) * 120;
      gain.gain.value = 0.03;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.055);
      setTimeout(() => ctx.close().catch(() => {}), 130);
    } catch (_) {}
  }

  async function finishChallenge(won) {
    const winsInRun = won ? TARGET_STREAK : state.streak;
    const delta = won ? 30 : -1;
    state.stats.played += 1;
    state.stats.wins += winsInRun;
    if (won) state.stats.fiveWins += 1;
    state.stats.points += delta;

    if (internal?.hubState?.currentUser) {
      await internal.insertRecordToSupabase({
        game_type: "janken",
        mode: "5_streak",
        target_word: `streak:${winsInRun}|delta:${delta}|cpu:${state.lastCpu || ""}`,
        attempts: winsInRun,
        is_win: won
      });
    }

    state.streak = 0;
    state.rounds = 0;
    saveStandalone();
    if (internal?.hubState?.currentUser) await internal.persistActiveBundle();
    renderHud();

    document.getElementById("result-emoji").textContent = won ? "🏆" : "💥";
    document.getElementById("result-title").textContent = won ? "5연승 성공! (+30pt)" : "도전 실패 (-1pt)";
    document.getElementById("result-subtitle").textContent = won ? "30pt가 적립되었습니다." : `${winsInRun}연승에서 패배했습니다.`;
    setText("res-col1", `${state.stats.points >= 0 ? "+" : ""}${state.stats.points}pt`);
    setText("res-col2", `${state.stats.fiveWins}회`);
    setText("res-col3", `${state.stats.wins}승`);
    document.getElementById("btn-modal-next").onclick = () => {
      document.getElementById("modal-result")?.classList.add("hidden");
      setLedMode(state.lastCpu || "rock");
    };
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  function spin(playerChoice) {
    if (state.spinning) return;
    state.spinning = true;
    renderHud();

    const finalCpu = CHOICES[Math.floor(Math.random() * CHOICES.length)];
    let step = 0;
    const totalSteps = 14;
    setText("janken-status-banner", `LED 뾰로로롱... (내 선택: ${LABEL[playerChoice]})`);

    const timer = setInterval(() => {
      setLedMode(CHOICES[step % 3]);
      playTone(step);
      step += 1;

      if (step >= totalSteps) {
        clearInterval(timer);
        state.lastCpu = finalCpu;
        state.rounds += 1;
        state.spinning = false;
        setLedMode(finalCpu);

        const res = judge(playerChoice, finalCpu);
        if (res === "draw") {
          setText("janken-status-banner", `무승부! (내 ${LABEL[playerChoice]} vs LED ${LABEL[finalCpu]}) · 연승 유지`);
          saveStandalone();
          if (internal?.hubState?.currentUser) internal.persistActiveBundle();
          renderHud();
          return;
        }
        if (res === "win") {
          state.streak += 1;
          setText("janken-status-banner", `승리! (${state.streak}/5연승) · 내 ${LABEL[playerChoice]} > LED ${LABEL[finalCpu]}`);
          saveStandalone();
          if (internal?.hubState?.currentUser) internal.persistActiveBundle();
          renderHud();
          if (state.streak >= TARGET_STREAK) setTimeout(() => finishChallenge(true), 360);
          return;
        }
        setText("janken-status-banner", `패배! 내 ${LABEL[playerChoice]} < LED ${LABEL[finalCpu]} · -1pt`);
        setTimeout(() => finishChallenge(false), 360);
      }
    }, 75);
  }

  function startNewGameDirect() {
    state.streak = 0;
    state.rounds = 0;
    state.lastCpu = null;
    saveStandalone();
    if (internal?.hubState?.currentUser) internal.persistActiveBundle();
    setLedMode("rock");
    setText("janken-status-banner", "새 5연승 도전을 시작합니다.");
    renderHud();
  }

  function bindStandaloneButtons() {
    buildLedSvg();
    loadStandalone();
    setLedMode(state.lastCpu || "rock");
    renderHud();

    document.querySelectorAll(".janken-pick").forEach((btn) => {
      btn.addEventListener("click", () => spin(btn.dataset.choice));
    });

    const saveOnHide = () => saveStandalone();
    window.addEventListener("pagehide", saveOnHide);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveOnHide(); });

    if (!internal) {
      document.getElementById("btn-new-game")?.addEventListener("click", () => {
        if (state.streak > 0 || state.rounds > 0) {
          document.getElementById("forfeit-desc").textContent = `현재 ${state.streak}연승 도전 중입니다. 새 게임 시 -1pt 패배 처리됩니다.`;
          document.getElementById("btn-cancel-forfeit").onclick = () => document.getElementById("modal-forfeit").classList.add("hidden");
          document.getElementById("btn-confirm-forfeit").onclick = async () => {
            document.getElementById("modal-forfeit").classList.add("hidden");
            await finishChallenge(false);
          };
          document.getElementById("modal-forfeit").classList.remove("hidden");
        } else {
          startNewGameDirect();
        }
      });
      document.getElementById("btn-help")?.addEventListener("click", () => {
        setText("help-title", "짱깸뽀 규칙");
        document.getElementById("help-body").innerHTML = "<p>묵(빨강)·찌(초록)·빠(파랑) 중 선택해 LED 회전 후 승패를 겨룹니다. 중간 포기 없이 5연승 시 +30pt, 패배 시 -1pt입니다.</p>";
        document.getElementById("modal-help").classList.remove("hidden");
      });
      document.getElementById("btn-close-help")?.addEventListener("click", () => document.getElementById("modal-help").classList.add("hidden"));
      document.getElementById("btn-confirm-help")?.addEventListener("click", () => document.getElementById("modal-help").classList.add("hidden"));
      document.getElementById("btn-stats")?.addEventListener("click", () => {
        setText("st-wins", `${state.stats.points >= 0 ? "+" : ""}${state.stats.points}pt`);
        setText("st-winrate", `${state.stats.fiveWins}회`);
        setText("st-metric3", `${state.stats.wins}승`);
        setText("st-metric4", `${state.stats.played}회`);
        document.getElementById("modal-stats").classList.remove("hidden");
      });
      document.getElementById("btn-close-stats")?.addEventListener("click", () => document.getElementById("modal-stats").classList.add("hidden"));
      return;
    }

    internal.registerGame("janken", {
      onUserDataLoaded({ records, savedGame }) {
        const rows = (records || []).filter((r) => r.game_type === "janken");
        if (rows.length) {
          const next = { points: 0, fiveWins: 0, wins: 0, played: 0 };
          for (const r of rows) {
            const won = Boolean(r.is_win);
            next.played += 1;
            next.wins += won ? 5 : Math.max(0, Math.min(4, Number(r.attempts) || 0));
            if (won) { next.fiveWins += 1; next.points += 30; } else { next.points -= 1; }
          }
          state.stats = next;
        }
        if (savedGame) {
          state.streak = Math.max(0, Math.min(4, Number(savedGame.streak) || 0));
          state.rounds = Math.max(0, Number(savedGame.rounds) || 0);
          state.lastCpu = savedGame.lastCpu || null;
          setLedMode(state.lastCpu || "rock");
        }
        renderHud();
      },
      getSnapshot() {
        return { streak: state.streak, rounds: state.rounds, lastCpu: state.lastCpu, updatedAt: Date.now() };
      },
      updateLobbyBadge(saved) {
        const b = document.getElementById("badge-janken");
        if (!b) return;
        const s = saved?.streak || 0;
        b.textContent = s > 0 ? `도전 중 (${s}/5연승)` : "5연승 도전";
      },
      renderAll: renderHud,
      needsForfeit() { return !state.spinning && (state.streak > 0 || state.rounds > 0); },
      getForfeitMessage(label) { return `현재 <strong>${state.streak}연승</strong> 도전 중입니다. ${label}하면 <strong>-1pt</strong> 패배 처리됩니다.`; },
      async onForfeitConfirmed() { await finishChallenge(false); },
      async startNewGame() { startNewGameDirect(); },
      getHelpContent() {
        return {
          title: "짱깸뽀 규칙",
          html: "<p>빨강(묵)·초록(찌)·파랑(빠) 버튼을 누르면 LED 손모양이 회전합니다. 중간 수령 없이 5연승 시 +30pt, 패배 시 -1pt입니다.</p>"
        };
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindStandaloneButtons);
  } else {
    bindStandaloneButtons();
  }
})();
