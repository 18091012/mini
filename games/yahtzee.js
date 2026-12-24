(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const CATEGORIES = [
    { id: "ones", label: "1 (에이스)", hint: "1 합", upper: true },
    { id: "twos", label: "2 (듀스)", hint: "2 합", upper: true },
    { id: "threes", label: "3 (트레이)", hint: "3 합", upper: true },
    { id: "fours", label: "4 (포)", hint: "4 합", upper: true },
    { id: "fives", label: "5 (파이브)", hint: "5 합", upper: true },
    { id: "sixes", label: "6 (식스)", hint: "6 합", upper: true },
    { id: "choice", label: "찬스", hint: "전체 합" },
    { id: "fourKind", label: "4오브어카인드", hint: "4동일·합" },
    { id: "fullHouse", label: "풀하우스", hint: "3+2·25점" },
    { id: "smallStraight", label: "스몰 스트레이트", hint: "연속4·30점" },
    { id: "largeStraight", label: "라지 스트레이트", hint: "연속5·40점" },
    { id: "yahtzee", label: "야찌", hint: "5동일·50점" }
  ];

  const PIP_POSITIONS = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9]
  };

  const S = {
    dice: [1, 1, 1, 1, 1],
    held: [false, false, false, false, false],
    rollsLeft: 3,
    scores: {}, // categoryId -> number
    gameOver: false,
    rolling: false,
    previewDice: null,
    bestScore: null,
    avgScore: null,
    yahtzeeTotal: 0,
    lastScore: null,
    updatedAt: 0,
    saving: false
  };

  let rollTimer = null;

  function clearRollTimer() {
    if (rollTimer) {
      clearInterval(rollTimer);
      rollTimer = null;
    }
  }

  function rollDie() {
    return 1 + Math.floor(Math.random() * 6);
  }

  function calcCategoryScore(catId, dice) {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    let sum = 0;
    for (const d of dice) {
      counts[d] += 1;
      sum += d;
    }

    if (catId === "ones") return counts[1] * 1;
    if (catId === "twos") return counts[2] * 2;
    if (catId === "threes") return counts[3] * 3;
    if (catId === "fours") return counts[4] * 4;
    if (catId === "fives") return counts[5] * 5;
    if (catId === "sixes") return counts[6] * 6;
    if (catId === "choice") return sum;
    if (catId === "fourKind") return counts.some((c) => c >= 4) ? sum : 0;
    if (catId === "fullHouse") {
      const has3 = counts.some((c) => c === 3);
      const has2 = counts.some((c) => c === 2);
      return (has3 && has2) || counts.some((c) => c === 5) ? 25 : 0;
    }
    if (catId === "smallStraight") {
      const uniq = new Set(dice);
      const ok =
        (uniq.has(1) && uniq.has(2) && uniq.has(3) && uniq.has(4)) ||
        (uniq.has(2) && uniq.has(3) && uniq.has(4) && uniq.has(5)) ||
        (uniq.has(3) && uniq.has(4) && uniq.has(5) && uniq.has(6));
      return ok ? 30 : 0;
    }
    if (catId === "largeStraight") {
      const uniq = new Set(dice);
      const ok =
        (uniq.has(1) && uniq.has(2) && uniq.has(3) && uniq.has(4) && uniq.has(5)) ||
        (uniq.has(2) && uniq.has(3) && uniq.has(4) && uniq.has(5) && uniq.has(6));
      return ok ? 40 : 0;
    }
    if (catId === "yahtzee") return counts.some((c) => c === 5) ? 50 : 0;
    return 0;
  }

  function calcTotalScore(scores) {
    let upper = 0;
    let total = 0;
    for (const c of CATEGORIES) {
      const v = Number(scores[c.id]);
      if (!Number.isNaN(v) && scores[c.id] !== undefined) {
        total += v;
        if (c.upper) upper += v;
      }
    }
    const bonus = upper >= 63 ? 35 : 0;
    const yahtzeeCount = Number(scores.yahtzee) === 50 ? 1 : 0;
    return { upper, bonus, total: total + bonus, yahtzeeCount };
  }

  function parseYahtzeeMeta(raw, attempts = 0) {
    let score = null;
    let yahtzee = 0;
    if (raw && typeof raw === "string") {
      for (const part of raw.split("|")) {
        const [k, v] = part.split(":");
        if (k === "score") score = Number(v);
        else if (k === "yahtzee") yahtzee = Number(v) || 0;
      }
    }
    if (score === null || Number.isNaN(score)) {
      score = Number(attempts) > 0 ? Number(attempts) : null;
    }
    return { score, yahtzee };
  }

  function computeSummary(records) {
    const scores = [];
    let yahtzeeTotal = 0;
    for (const r of records || []) {
      const { score, yahtzee } = parseYahtzeeMeta(r.target_word, r.attempts);
      if (score !== null && !Number.isNaN(score)) scores.push(score);
      yahtzeeTotal += yahtzee;
    }
    if (!scores.length) return { best: null, avg: null, yahtzeeTotal: 0, count: 0, last: null };
    const best = Math.max(...scores);
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    return { best, avg, yahtzeeTotal, count: scores.length, last: scores[scores.length - 1] };
  }

  function getSnapshot() {
    return {
      dice: S.dice.slice(),
      held: S.held.slice(),
      rollsLeft: S.rollsLeft,
      scores: { ...S.scores },
      gameOver: S.gameOver,
      updatedAt: S.updatedAt || Date.now()
    };
  }

  function applySavedState(saved) {
    clearRollTimer();
    S.rolling = false;
    S.previewDice = null;
    if (!saved || typeof saved !== "object") return;
    S.dice = Array.isArray(saved.dice) && saved.dice.length === 5
      ? saved.dice.map((n) => Math.max(1, Math.min(6, Number(n) || 1)))
      : [1, 1, 1, 1, 1];
    S.held = Array.isArray(saved.held) && saved.held.length === 5
      ? saved.held.map(Boolean)
      : [false, false, false, false, false];
    S.rollsLeft = Math.max(0, Math.min(3, Number(saved.rollsLeft ?? 3)));
    S.scores = saved.scores && typeof saved.scores === "object" ? { ...saved.scores } : {};
    S.gameOver = Boolean(saved.gameOver);
    S.updatedAt = hub.parseTs(saved.updatedAt) || Date.now();
  }

  function updateLobbyBadge(savedOrRecords = null) {
    const el = document.getElementById("badge-yahtzee");
    if (!el) return;

    let saved = null;
    if (savedOrRecords && !Array.isArray(savedOrRecords) && typeof savedOrRecords === "object") {
      saved = savedOrRecords;
    } else if (typeof hub.getSavedGameByType === "function") {
      saved = hub.getSavedGameByType("yahtzee");
    }

    const src = saved || S;
    const filled = Object.keys(src.scores || {}).length;
    if (!src.gameOver && (filled > 0 || Number(src.rollsLeft) < 3)) {
      el.textContent = `진행 중 (${Math.min(filled + 1, 12)}/12R)`;
      el.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold mb-1.5";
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
    if (hub.pageType !== "yahtzee") return;

    const filled = Object.keys(S.scores).length;
    const { upper, bonus, total } = calcTotalScore(S.scores);
    const shownDice = S.previewDice || S.dice;

    const roundEl = document.getElementById("yz-round");
    const scoreEl = document.getElementById("yz-score");
    const bestEl = document.getElementById("yz-best");
    const avgEl = document.getElementById("yz-avg");
    const rollsEl = document.getElementById("yz-rolls-left");
    const bonusEl = document.getElementById("yz-upper-bonus");
    const sheetUpperEl = document.getElementById("yz-sheet-upper");
    const rollBtn = document.getElementById("yz-roll");
    const diceWrap = document.getElementById("yz-dice");
    const sheetWrap = document.getElementById("yz-sheet");

    const upperText = `상단 ${upper} / 63 (${bonus ? "+35 달성" : "+35"})`;
    if (roundEl) roundEl.textContent = `${Math.min(filled + (S.gameOver ? 0 : 1), 12)} / 12`;
    if (scoreEl) scoreEl.textContent = `${total}점`;
    if (bestEl) bestEl.textContent = S.bestScore !== null ? `${S.bestScore}점` : "--";
    if (avgEl) avgEl.textContent = S.avgScore !== null ? `${S.avgScore}점` : "--";
    if (rollsEl) rollsEl.textContent = S.gameOver ? "게임 종료" : `남은 굴림 ${S.rollsLeft}회`;
    if (bonusEl) bonusEl.textContent = upperText;
    if (sheetUpperEl) sheetUpperEl.textContent = upperText;

    if (rollBtn) {
      rollBtn.disabled = S.gameOver || S.saving || S.rolling || S.rollsLeft <= 0;
      rollBtn.textContent = S.rolling
        ? "굴리는 중..."
        : S.gameOver
          ? "완료됨"
          : `주사위 굴리기 (${S.rollsLeft}회 남음)`;
    }

    if (diceWrap) {
      const canHold = S.rollsLeft < 3 && !S.gameOver && !S.saving && !S.rolling;
      diceWrap.innerHTML = shownDice.map((val, i) => {
        const held = S.held[i];
        const spinCls = S.rolling && !held ? "rolling" : "";
        const activePips = new Set(PIP_POSITIONS[val] || []);
        const pipsHtml = Array.from({ length: 9 }, (_, idx) =>
          activePips.has(idx + 1) ? '<span class="yz-pip"></span>' : '<span></span>'
        ).join("");
        const holdBadge = held
          ? '<span class="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-400 text-zinc-950 text-[9px] font-black leading-none shadow">고정</span>'
          : "";
        return `
          <button type="button" data-yz-die="${i}" ${!canHold ? "disabled" : ""} aria-label="주사위 ${i + 1} (${val})" class="yz-die ${held ? "held" : ""} ${spinCls}">
            <div class="yz-pips">${pipsHtml}</div>
            ${holdBadge}
          </button>
        `;
      }).join("");
    }

    if (sheetWrap) {
      const hasRolled = S.rollsLeft < 3 && !S.rolling;
      const upperCats = CATEGORIES.filter((c) => c.upper);
      const lowerCats = CATEGORIES.filter((c) => !c.upper);

      const renderGroup = (title, list) => `
        <div>
          <div class="text-[11px] font-bold text-zinc-400 mb-1.5 px-0.5">${title}</div>
          <div class="grid grid-cols-2 gap-1.5">
            ${list.map((c) => {
              const used = S.scores[c.id] !== undefined;
              const preview = calcCategoryScore(c.id, S.dice);
              const valText = used ? `${S.scores[c.id]}점` : (hasRolled ? `+${preview}` : "-");
              return `
                <button type="button" data-yz-cat="${c.id}" ${used || !hasRolled || S.gameOver || S.saving ? "disabled" : ""} class="yz-cat-btn ${used ? "used" : ""}">
                  <div class="min-w-0">
                    <div class="font-bold truncate">${c.label}</div>
                    <span class="yz-hint">${c.hint}</span>
                  </div>
                  <span class="font-black shrink-0 ${used ? "text-amber-300" : "text-emerald-300"}">${valText}</span>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      `;

      const pct = Math.min(100, Math.round((upper / 63) * 100));
      sheetWrap.innerHTML = `
        ${renderGroup("상단 섹션 (63점 이상 +35)", upperCats)}
        <div class="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
          <div class="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-300" style="width:${pct}%"></div>
        </div>
        ${renderGroup("하단 족보", lowerCats)}
      `;
    }
  }

  function openYahtzeeResultModal(total, yahtzeeCount, bonus) {
    const emojiEl = document.getElementById("result-emoji");
    const titleEl = document.getElementById("result-title");
    const subEl = document.getElementById("result-subtitle");
    const box = document.getElementById("result-extra-box");
    const nextBtn = document.getElementById("btn-modal-next");

    if (emojiEl) emojiEl.textContent = yahtzeeCount > 0 ? "🎲" : (total >= 200 ? "🎉" : "👏");
    if (titleEl) titleEl.textContent = yahtzeeCount > 0 ? "야찌 달성! 게임 종료" : "12라운드 완료!";
    if (subEl) {
      subEl.textContent = bonus > 0
        ? "상단 보너스(+35점)가 합산되었습니다."
        : "기록이 랭킹에 저장되었습니다.";
    }

    if (box) {
      box.classList.remove("hidden");
      box.innerHTML = `<div class="text-xs text-zinc-400 mb-1">최종 점수</div><div class="text-2xl font-black text-amber-300">${total}점</div>`;
    }

    document.getElementById("res-lbl1").textContent = "최고점수";
    document.getElementById("res-col1").textContent = S.bestScore !== null ? `${S.bestScore}점` : "-";
    document.getElementById("res-lbl2").textContent = "평균점수";
    document.getElementById("res-col2").textContent = S.avgScore !== null ? `${S.avgScore}점` : "-";
    document.getElementById("res-lbl3").textContent = "야찌횟수";
    document.getElementById("res-col3").textContent = `${S.yahtzeeTotal}회`;

    if (nextBtn) {
      nextBtn.textContent = "다시 하기";
      nextBtn.onclick = async () => {
        hub.closeAllModals();
        await startNewGame();
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function finishGame() {
    if (S.saving) return;
    S.saving = true;
    S.gameOver = true;
    const { total, yahtzeeCount, bonus } = calcTotalScore(S.scores);
    S.lastScore = total;
    S.bestScore = S.bestScore === null ? total : Math.max(S.bestScore, total);

    await hub.insertRecordToSupabase({
      game_type: "yahtzee",
      mode: "12_cat",
      target_word: `score:${total}|yahtzee:${yahtzeeCount}`,
      attempts: total,
      placement: 1,
      is_win: total >= 180,
      clear_seconds: total,
      knockouts: yahtzeeCount
    });

    const recs = typeof hub.getUserRecordsByType === "function" ? hub.getUserRecordsByType("yahtzee") : [];
    const summary = computeSummary(recs);
    if (summary.count > 0) {
      S.bestScore = summary.best;
      S.avgScore = summary.avg;
      S.yahtzeeTotal = summary.yahtzeeTotal;
    }

    S.saving = false;
    S.updatedAt = Date.now();
    await hub.persistActiveBundle();
    render();
    hub.showToast(`야찌 완료 · ${total}점${yahtzeeCount ? " (야찌 달성!)" : ""}`, 2800);
    setTimeout(() => openYahtzeeResultModal(total, yahtzeeCount, bonus), 250);
  }

  async function rollDice() {
    if (S.gameOver || S.saving || S.rolling || S.rollsLeft <= 0) return;
    S.rolling = true;
    const finalDice = S.dice.map((v, i) => (S.held[i] ? v : rollDie()));
    S.previewDice = S.dice.slice();
    render();

    clearRollTimer();
    rollTimer = setInterval(() => {
      S.previewDice = S.dice.map((v, i) => (S.held[i] ? v : rollDie()));
      render();
    }, 75);

    await new Promise((r) => setTimeout(r, 440));
    clearRollTimer();

    S.dice = finalDice;
    S.previewDice = null;
    S.rolling = false;
    S.rollsLeft -= 1;
    S.updatedAt = Date.now();
    render();
    await hub.persistActiveBundle();
  }

  async function pickCategory(catId) {
    if (S.gameOver || S.saving || S.rolling || S.rollsLeft >= 3 || S.scores[catId] !== undefined) return;
    S.scores[catId] = calcCategoryScore(catId, S.dice);
    S.held = [false, false, false, false, false];
    S.rollsLeft = 3;
    S.updatedAt = Date.now();

    if (Object.keys(S.scores).length >= CATEGORIES.length) {
      await finishGame();
      return;
    }
    render();
    await hub.persistActiveBundle();
  }

  async function startNewGame() {
    clearRollTimer();
    S.rolling = false;
    S.previewDice = null;
    S.dice = [1, 1, 1, 1, 1];
    S.held = [false, false, false, false, false];
    S.rollsLeft = 3;
    S.scores = {};
    S.gameOver = false;
    S.updatedAt = Date.now();
    render();
    await hub.persistActiveBundle();
  }

  function bindEvents() {
    if (hub.pageType !== "yahtzee") return;
    document.getElementById("yz-roll")?.addEventListener("click", rollDice);
    document.getElementById("yz-dice")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-yz-die]");
      if (!btn || S.rollsLeft >= 3 || S.gameOver || S.rolling) return;
      const idx = Number(btn.dataset.yzDie);
      S.held[idx] = !S.held[idx];
      S.updatedAt = Date.now();
      render();
      hub.persistActiveBundle();
    });
    document.getElementById("yz-sheet")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-yz-cat]");
      if (!btn) return;
      pickCategory(btn.dataset.yzCat);
    });
  }

  bindEvents();

  hub.registerGame("yahtzee", {
    onUserDataLoaded(ctx) {
      const recs = Array.isArray(ctx?.records)
        ? ctx.records.filter((r) => r.game_type === "yahtzee")
        : null;
      if (recs) {
        const summary = computeSummary(recs);
        S.bestScore = summary.best;
        S.avgScore = summary.avg;
        S.yahtzeeTotal = summary.yahtzeeTotal;
        S.lastScore = summary.last;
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
      clearRollTimer();
      S.rolling = false;
      S.previewDice = null;
    },
    updateLobbyBadge,
    renderAll: render,
    startNewGame,
    needsForfeit() {
      const filled = Object.keys(S.scores).length;
      return !S.saving && !S.gameOver && (filled > 0 || S.rollsLeft < 3);
    },
    getForfeitMessage(actionLabel = "새 게임") {
      const filled = Object.keys(S.scores).length;
      const { total } = calcTotalScore(S.scores);
      return `진행 중인 판(${filled}/12 족보 · 현재 ${total}점)이 있습니다. ${actionLabel}하면 현재 판은 <strong>저장되지 않고 초기화</strong>됩니다.`;
    },
    getHelpContent() {
      return {
        title: "야찌 규칙",
        html: `
          <p><strong>방법:</strong> 라운드당 최대 <strong>3번</strong> 주사위를 굴려 원하는 주사위를 고정한 뒤, <strong>12개 족보</strong> 중 하나에 점수를 기록합니다.</p>
          <p><strong>보너스:</strong> 상단(1~6) 합계가 63점 이상이면 <strong>+35점</strong> 보너스가 추가됩니다.</p>
          <p><strong>기록:</strong> 12라운드 완료 시 총점과 야찌 성공 여부가 저장되며, <strong>최고점수 순</strong>·<strong>평균점수 순</strong>·<strong>야찌횟수 순</strong>으로 랭킹에 집계됩니다.</p>
        `
      };
    }
  });
})();
