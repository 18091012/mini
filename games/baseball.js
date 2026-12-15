(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const BASEBALL_MODES = {
    "3_nodup": { label: "3자리",       digits: 3, dup: false, maxTries: 8 },
    "3_dup":   { label: "3자리(중복)", digits: 3, dup: true,  maxTries: 8 },
    "4_nodup": { label: "4자리",       digits: 4, dup: false, maxTries: 10 },
    "4_dup":   { label: "4자리(중복)", digits: 4, dup: true,  maxTries: 10 }
  };

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createBaseballStats() {
    return {
      "3_nodup": { played: 0, wins: 0, winAttempts: 0, bestTries: null },
      "3_dup":   { played: 0, wins: 0, winAttempts: 0, bestTries: null },
      "4_nodup": { played: 0, wins: 0, winAttempts: 0, bestTries: null },
      "4_dup":   { played: 0, wins: 0, winAttempts: 0, bestTries: null }
    };
  }

  const baseballState = {
    digitsCount: 3,
    allowDuplicates: false,
    secret: [],
    currentInput: [],
    history: [],
    gameOver: false,
    won: false,
    updatedAt: 0,
    stats: createBaseballStats()
  };

  function getBaseballModeKey(digits = baseballState.digitsCount, dup = baseballState.allowDuplicates) {
    return `${digits}_${dup ? "dup" : "nodup"}`;
  }

  function rebuildStatsFromRecords(rows) {
    const nextStats = createBaseballStats();
    for (const r of rows) {
      if (r.game_type !== "baseball") continue;
      const mKey = BASEBALL_MODES[r.mode] ? r.mode : "3_nodup";
      const att = Number(r.attempts) || BASEBALL_MODES[mKey].maxTries;
      nextStats[mKey].played += 1;
      if (Boolean(r.is_win)) {
        nextStats[mKey].wins += 1;
        nextStats[mKey].winAttempts += att;
        if (nextStats[mKey].bestTries === null || att < nextStats[mKey].bestTries) {
          nextStats[mKey].bestTries = att;
        }
      }
    }
    baseballState.stats = nextStats;
    try {
      const uid = hub.getCurrentUser()?.id;
      if (uid) localStorage.setItem(hub.getStorageKey("baseball_stats", uid), JSON.stringify(nextStats));
    } catch (_) {}
  }

  function generateBaseballSecret(digitsCount, allowDup) {
    const pool = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
    if (!allowDup) return shuffleArr(pool).slice(0, digitsCount);
    return Array.from({ length: digitsCount }, () => pool[Math.floor(Math.random() * pool.length)]);
  }

  function evaluateBaseballGuess(guessArr, secretArr) {
    let strikes = 0;
    const secretRem = [];
    const guessRem = [];

    for (let i = 0; i < secretArr.length; i++) {
      if (guessArr[i] === secretArr[i]) strikes++;
      else {
        secretRem.push(secretArr[i]);
        guessRem.push(guessArr[i]);
      }
    }

    let balls = 0;
    const freq = {};
    for (const ch of secretRem) freq[ch] = (freq[ch] || 0) + 1;
    for (const ch of guessRem) {
      if (freq[ch] > 0) {
        balls++;
        freq[ch]--;
      }
    }
    return { strikes, balls };
  }

  function createFreshBaseballGame(
    digitsCount = baseballState.digitsCount,
    allowDup = baseballState.allowDuplicates,
    shouldPersist = true,
    shouldRender = true
  ) {
    baseballState.digitsCount = digitsCount;
    baseballState.allowDuplicates = allowDup;
    baseballState.secret = generateBaseballSecret(digitsCount, allowDup);
    baseballState.currentInput = [];
    baseballState.history = [];
    baseballState.gameOver = false;
    baseballState.won = false;
    baseballState.updatedAt = Date.now();

    if (shouldRender && hub.pageType === "baseball") renderBaseballAll();
    if (shouldPersist) hub.persistActiveBundle();
  }

  function shakeBaseballSlots() {
    const slots = document.getElementById("bb-current-slots");
    if (!slots) return;
    slots.classList.remove("row-shake");
    void slots.offsetWidth;
    slots.classList.add("row-shake");
  }

  function appendBaseballDigit(digit) {
    if (baseballState.gameOver || hub.pageType !== "baseball") return;
    if (baseballState.currentInput.length >= baseballState.digitsCount) {
      shakeBaseballSlots();
      hub.showToast(`${baseballState.digitsCount}자리 모두 입력되었습니다.`);
      return;
    }
    if (!baseballState.allowDuplicates && baseballState.currentInput.includes(digit)) {
      shakeBaseballSlots();
      hub.showToast("중복 불가 모드에서는 같은 숫자를 두 번 쓸 수 없습니다.");
      return;
    }
    baseballState.currentInput.push(digit);
    renderBaseballSlots();
    renderBaseballKeypad();
  }

  function deleteBaseballDigit() {
    if (baseballState.gameOver || baseballState.currentInput.length === 0) return;
    baseballState.currentInput.pop();
    renderBaseballSlots();
    renderBaseballKeypad();
  }

  async function recordBaseballOutcome(won) {
    const mKey = getBaseballModeKey();
    const maxTries = BASEBALL_MODES[mKey].maxTries;
    const att = won ? baseballState.history.length : maxTries;

    baseballState.stats[mKey].played += 1;
    if (won) {
      baseballState.stats[mKey].wins += 1;
      baseballState.stats[mKey].winAttempts += att;
      if (baseballState.stats[mKey].bestTries === null || att < baseballState.stats[mKey].bestTries) {
        baseballState.stats[mKey].bestTries = att;
      }
    }

    try {
      const uid = hub.getCurrentUser()?.id;
      if (uid) localStorage.setItem(hub.getStorageKey("baseball_stats", uid), JSON.stringify(baseballState.stats));
    } catch (_) {}

    await hub.insertRecordToSupabase({
      game_type: "baseball",
      mode: mKey,
      target_word: baseballState.secret.join(""),
      attempts: att,
      is_win: won
    });
  }

  function openBaseballResultModal() {
    const mKey = getBaseballModeKey();
    const st = baseballState.stats[mKey];
    const maxTries = BASEBALL_MODES[mKey].maxTries;

    document.getElementById("result-emoji").textContent = baseballState.won ? "🏆" : "⚾";
    document.getElementById("result-title").textContent = baseballState.won
      ? `${baseballState.history.length}회 만에 홈런!`
      : "기회를 모두 소진했습니다";
    document.getElementById("result-subtitle").textContent = baseballState.won
      ? `${BASEBALL_MODES[mKey].label} 숫자야구를 클리어했습니다.`
      : `총 ${maxTries}번의 시도가 끝났습니다.`;

    const box = document.getElementById("result-extra-box");
    if (box) {
      box.classList.remove("hidden");
      box.innerHTML = `<div class="text-xs text-zinc-400 mb-1">정답 숫자</div><div class="text-2xl font-black tracking-widest text-emerald-400">${baseballState.secret.join(" ")}</div>`;
    }

    document.getElementById("res-lbl1").textContent = "승수";
    document.getElementById("res-col1").textContent = `${st.wins}승`;
    document.getElementById("res-lbl2").textContent = "승률";
    document.getElementById("res-col2").textContent = `${hub.getWinRate(st.wins, st.played)}%`;
    document.getElementById("res-lbl3").textContent = "최소 시도";
    document.getElementById("res-col3").textContent = st.bestTries !== null ? `${st.bestTries}회` : "-회";

    const nextBtn = document.getElementById("btn-modal-next");
    if (nextBtn) {
      nextBtn.textContent = "다음 게임";
      nextBtn.onclick = () => {
        hub.closeAllModals();
        createFreshBaseballGame(baseballState.digitsCount, baseballState.allowDuplicates, true, true);
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function submitBaseballGuess() {
    if (baseballState.gameOver || hub.pageType !== "baseball") return;
    if (baseballState.currentInput.length !== baseballState.digitsCount) {
      shakeBaseballSlots();
      hub.showToast(`${baseballState.digitsCount}자리 숫자를 모두 입력해 주세요.`);
      return;
    }

    const guessArr = [...baseballState.currentInput];
    const { strikes, balls } = evaluateBaseballGuess(guessArr, baseballState.secret);
    baseballState.history.push({ guess: guessArr, s: strikes, b: balls });
    baseballState.currentInput = [];
    baseballState.updatedAt = Date.now();

    const maxTries = BASEBALL_MODES[getBaseballModeKey()].maxTries;
    const isWin = strikes === baseballState.digitsCount;
    const isLoss = !isWin && baseballState.history.length >= maxTries;

    if (isWin || isLoss) {
      baseballState.gameOver = true;
      baseballState.won = isWin;
      renderBaseballAll();
      await recordBaseballOutcome(isWin);
      await hub.persistActiveBundle();
      setTimeout(() => openBaseballResultModal(), 240);
      return;
    }

    renderBaseballAll();
    hub.persistActiveBundle();
  }

  function renderBaseballStatusBar() {
    if (hub.pageType !== "baseball") return;
    document.querySelectorAll(".digits-btn").forEach((btn) => {
      const active = Number(btn.dataset.digits) === baseballState.digitsCount;
      btn.className = active
        ? "digits-btn px-2 py-1 rounded-lg font-bold transition bg-zinc-700 text-white whitespace-nowrap"
        : "digits-btn px-2 py-1 rounded-lg font-bold transition text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const dupBtn = document.getElementById("btn-bb-dup-toggle");
    if (dupBtn) {
      dupBtn.textContent = baseballState.allowDuplicates ? "중복 허용" : "중복 불가";
      dupBtn.className = baseballState.allowDuplicates
        ? "px-2 py-1 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold whitespace-nowrap"
        : "px-2 py-1 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white font-bold whitespace-nowrap";
    }

    const mKey = getBaseballModeKey();
    const maxTries = BASEBALL_MODES[mKey].maxTries;
    const left = Math.max(0, maxTries - baseballState.history.length);
    const badge = document.getElementById("bb-tries-badge");
    if (badge) {
      badge.textContent = `기회 ${left}/${maxTries}`;
      badge.className = left <= 2
        ? "px-2 py-1 rounded-lg bg-rose-950/80 border border-rose-500/50 text-rose-300 text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0"
        : "px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-emerald-400 text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0";
    }

    const st = baseballState.stats[mKey];
    const hintEl = document.getElementById("bb-input-hint");
    if (hintEl) {
      hintEl.textContent = `0~9 숫자 ${baseballState.digitsCount}개 (${baseballState.allowDuplicates ? "중복 가능" : "서로 다른 숫자"})`;
    }
    const miniEl = document.getElementById("bb-record-mini");
    if (miniEl) {
      miniEl.textContent = `${st.wins}승 · ${st.played}전`;
    }
  }

  function renderBaseballSlots() {
    const wrap = document.getElementById("bb-current-slots");
    if (!wrap) return;
    wrap.className = baseballState.digitsCount === 4
      ? "grid grid-cols-4 gap-2 max-w-[300px] mx-auto"
      : "grid grid-cols-3 gap-2 max-w-[240px] mx-auto";
    wrap.innerHTML = "";

    for (let i = 0; i < baseballState.digitsCount; i++) {
      const ch = baseballState.currentInput[i] || "";
      const box = document.createElement("div");
      box.className = ch
        ? "h-12 sm:h-14 rounded-xl bg-zinc-800 border-2 border-emerald-500/80 flex items-center justify-center text-2xl font-black text-white"
        : "h-12 sm:h-14 rounded-xl bg-zinc-950 border-2 border-zinc-800 flex items-center justify-center text-2xl font-black text-zinc-600";
      box.textContent = ch || "·";
      wrap.appendChild(box);
    }
  }

  function renderBaseballHistory() {
    const list = document.getElementById("bb-history-list");
    if (!list) return;
    if (baseballState.history.length === 0) {
      list.innerHTML = `
        <div class="h-full flex items-center justify-center text-xs text-zinc-600 py-6">
          첫 숫자를 조합해 입력 확인을 눌러 보세요.
        </div>
      `;
      return;
    }

    list.innerHTML = "";
    baseballState.history.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "flex items-center justify-between gap-2 bg-zinc-900 border border-zinc-800/90 rounded-xl px-3 py-2";
      const isOut = item.s === 0 && item.b === 0;
      const isHomerun = item.s === baseballState.digitsCount;

      let badgeHtml = "";
      if (isHomerun) {
        badgeHtml = `<span class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-xs">${item.s}S 홈런!</span>`;
      } else if (isOut) {
        badgeHtml = `<span class="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-400 font-black text-xs">OUT</span>`;
      } else {
        badgeHtml = `
          <div class="flex items-center gap-1.5 font-black text-xs">
            ${item.s > 0 ? `<span class="px-2 py-1 rounded-lg bg-emerald-600/25 text-emerald-300 border border-emerald-500/40">${item.s}S</span>` : ""}
            ${item.b > 0 ? `<span class="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40">${item.b}B</span>` : ""}
          </div>
        `;
      }

      row.innerHTML = `
        <div class="flex items-center gap-2.5">
          <span class="text-[11px] font-bold text-zinc-500 w-6 tabular-nums">#${idx + 1}</span>
          <span class="text-base sm:text-lg font-black tracking-[0.25em] text-white">${item.guess.join("")}</span>
        </div>
        ${badgeHtml}
      `;
      list.appendChild(row);
    });
    list.scrollTop = list.scrollHeight;
  }

  function renderBaseballKeypad() {
    const full = baseballState.currentInput.length >= baseballState.digitsCount;
    document.querySelectorAll(".bb-num-key").forEach((btn) => {
      const d = btn.dataset.num;
      const usedInNonDup = !baseballState.allowDuplicates && baseballState.currentInput.includes(d);
      const disabled = baseballState.gameOver || full || usedInNonDup;
      btn.disabled = disabled;
      btn.className = disabled
        ? "bb-num-key h-11 rounded-xl bg-zinc-900 font-black text-base text-zinc-600 border border-zinc-800/70 opacity-45 cursor-not-allowed"
        : "bb-num-key h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 font-black text-base text-white border border-zinc-700";
    });
  }

  function renderBaseballAll() {
    renderBaseballStatusBar();
    renderBaseballSlots();
    renderBaseballHistory();
    renderBaseballKeypad();
  }

  function applySavedBaseballState(saved) {
    if (saved?.secret?.length >= 3) {
      Object.assign(baseballState, {
        digitsCount: saved.digitsCount || 3,
        allowDuplicates: Boolean(saved.allowDuplicates),
        secret: saved.secret,
        currentInput: [],
        history: Array.isArray(saved.history) ? saved.history : [],
        gameOver: Boolean(saved.gameOver),
        won: Boolean(saved.won),
        updatedAt: hub.parseTs(saved.updatedAt) || Date.now()
      });
    } else {
      createFreshBaseballGame(3, false, false, false);
    }
  }

  function bindBaseballPageEvents() {
    if (hub.pageType !== "baseball") return;
    document.querySelectorAll(".digits-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextDigits = Number(btn.dataset.digits);
        if (nextDigits === baseballState.digitsCount && !baseballState.gameOver && baseballState.history.length === 0) return;
        hub.runWithForfeitGuard(
          async () => createFreshBaseballGame(nextDigits, baseballState.allowDuplicates, true, true),
          `숫자야구에서 <strong>${baseballState.history.length}번</strong> 투구한 판이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다.`
        );
      });
    });

    document.getElementById("btn-bb-dup-toggle")?.addEventListener("click", () => {
      const nextDup = !baseballState.allowDuplicates;
      hub.runWithForfeitGuard(
        async () => {
          createFreshBaseballGame(baseballState.digitsCount, nextDup, true, true);
          hub.showToast(nextDup ? "중복 허용 모드로 시작합니다." : "중복 불가 모드로 시작합니다.");
        },
        `숫자야구에서 <strong>${baseballState.history.length}번</strong> 투구한 판이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다.`
      );
    });

    document.querySelectorAll(".bb-num-key").forEach((btn) => {
      btn.addEventListener("click", () => appendBaseballDigit(btn.dataset.num));
    });
    document.getElementById("btn-bb-backspace")?.addEventListener("click", deleteBaseballDigit);
    document.getElementById("btn-bb-submit")?.addEventListener("click", submitBaseballGuess);

    document.addEventListener("keydown", (e) => {
      if (hub.pageType !== "baseball") return;
      if (!document.getElementById("modal-forfeit")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-result")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-help")?.classList.contains("hidden")) return;
      if (!document.getElementById("modal-stats")?.classList.contains("hidden")) return;

      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        appendBaseballDigit(e.key);
      } else if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        deleteBaseballDigit();
      } else if (e.key === "Enter") {
        e.preventDefault();
        submitBaseballGuess();
      }
    });
  }

  bindBaseballPageEvents();

  hub.registerGame("baseball", {
    onUserDataLoaded({ userId, records, savedGame }) {
      try {
        const raw = localStorage.getItem(hub.getStorageKey("baseball_stats", userId));
        if (raw) baseballState.stats = { ...createBaseballStats(), ...JSON.parse(raw) };
      } catch (_) {}
      const bRecs = (records || []).filter((r) => r.game_type === "baseball");
      if (bRecs.length > 0) rebuildStatsFromRecords(bRecs);
      applySavedBaseballState(savedGame);
    },
    applySavedState: applySavedBaseballState,
    getSnapshot() {
      return {
        digitsCount: baseballState.digitsCount,
        allowDuplicates: baseballState.allowDuplicates,
        secret: baseballState.secret,
        history: baseballState.history,
        gameOver: baseballState.gameOver,
        won: baseballState.won,
        updatedAt: baseballState.updatedAt
      };
    },
    updateLobbyBadge(saved) {
      const badge = document.getElementById("lobby-baseball-status");
      if (!badge) return;
      const st = saved || baseballState;
      const mKey = `${st.digitsCount || 3}_${st.allowDuplicates ? "dup" : "nodup"}`;
      const bbLabel = BASEBALL_MODES[mKey]?.label || "3자리";
      if (!st.gameOver && Array.isArray(st.history) && st.history.length > 0) {
        badge.textContent = `진행 중 (${bbLabel} · ${st.history.length}회)`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-300 font-bold mb-1.5";
      } else {
        badge.textContent = `새 판 (${bbLabel})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    },
    renderAll: renderBaseballAll,
    needsForfeit() {
      return !baseballState.gameOver && baseballState.history.length >= 1;
    },
    getForfeitMessage(actionLabel) {
      return `숫자야구에서 <strong>${baseballState.history.length}번</strong> 투구한 판이 있습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`;
    },
    async onForfeitConfirmed() {
      baseballState.gameOver = true;
      baseballState.won = false;
      await recordBaseballOutcome(false);
    },
    async startNewGame() {
      createFreshBaseballGame(baseballState.digitsCount, baseballState.allowDuplicates, true, true);
    },
    getHelpContent() {
      return {
        title: "숫자야구 규칙",
        html: `
          <p>숨겨진 <strong>3자리(8회)</strong> 또는 <strong>4자리(10회)</strong> 숫자를 맞히는 추리 게임입니다.</p>
          <p><strong>스트라이크(S):</strong> 숫자와 자릿수가 모두 일치 · <strong>볼(B):</strong> 숫자는 포함되지만 자릿수가 다름 · <strong>OUT:</strong> 일치하는 숫자 없음</p>
          <p><strong>중복 불가</strong> 모드에서는 같은 숫자를 한 조합에 두 번 넣을 수 없습니다.</p>
        `
      };
    },
    renderMyStats({ nickname, records, getWinRate }) {
      const bRecs = (records || []).filter((r) => r.game_type === "baseball");
      if (bRecs.length > 0) rebuildStatsFromRecords(bRecs);
      const keys = ["3_nodup", "3_dup", "4_nodup", "4_dup"];
      const totalWins = keys.reduce((a, k) => a + (baseballState.stats[k]?.wins || 0), 0);
      const totalPlayed = keys.reduce((a, k) => a + (baseballState.stats[k]?.played || 0), 0);
      const totalWinAtt = keys.reduce((a, k) => a + (baseballState.stats[k]?.winAttempts || 0), 0);
      const avgWinAtt = totalWins > 0 ? (totalWinAtt / totalWins).toFixed(1) : "0.0";

      document.getElementById("stats-modal-title").textContent = "숫자야구 전적 및 랭킹";
      document.getElementById("stats-user-label").textContent = `${nickname} · 총 ${totalPlayed}전 ${totalWins}승`;
      document.getElementById("st-wins").textContent = `${totalWins}승`;
      document.getElementById("st-winrate").textContent = `${getWinRate(totalWins, totalPlayed)}%`;
      document.getElementById("st-metric3-lbl").textContent = "승리 평균";
      document.getElementById("st-metric3").textContent = `${avgWinAtt}회`;
      document.getElementById("st-metric4-lbl").textContent = "총 판수";
      document.getElementById("st-metric4").textContent = `${totalPlayed}전`;

      const subCards = document.getElementById("stats-sub-cards");
      if (subCards) {
        subCards.className = "grid grid-cols-2 gap-2 mb-3 text-xs";
        subCards.innerHTML = "";
        keys.forEach((k) => {
          const s = baseballState.stats[k] || { played: 0, wins: 0, winAttempts: 0, bestTries: null };
          const mAvg = s.wins > 0 ? (s.winAttempts / s.wins).toFixed(1) : "-";
          const el = document.createElement("div");
          el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-center";
          el.innerHTML = `
            <div class="font-black text-amber-400 mb-1">${BASEBALL_MODES[k].label}</div>
            <div class="text-white font-bold">${s.wins}승 / ${s.played}전 (${getWinRate(s.wins, s.played)}%)</div>
            <div class="text-[11px] text-zinc-400 mt-0.5">평균 ${mAvg}회 · 최소 ${s.bestTries !== null ? s.bestTries + "회" : "-"}</div>
          `;
          subCards.appendChild(el);
        });
      }
      document.getElementById("word-dist-wrap")?.classList.add("hidden");
    },
    getRankingFilters() {
      return [
        { id: "all", label: "종합" },
        { id: "3_nodup", label: "3자리" },
        { id: "4_nodup", label: "4자리" },
        { id: "dup_all", label: "중복전용" }
      ];
    },
    matchRankingFilter(record, filterId) {
      if (filterId === "dup_all") return String(record.mode).endsWith("_dup");
      return String(record.mode) === filterId;
    },
    getRankingSorts() {
      return [
        { id: "wins", label: "승수 순" },
        { id: "winrate", label: "승률 순" },
        { id: "avg", label: "평균시도 순" }
      ];
    }
  });
})();
