(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const PRIZE_MAP = {
    1: 2000000,
    2: 50000,
    3: 1500,
    4: 50,
    5: 5,
    0: 0
  };

  const S = {
    selected: new Set(),
    drawing: false,
    lastWinNums: [],
    lastBonus: null,
    lastRank: 0,
    lastMatch: 0,
    lastBonusHit: false,
    lastDelta: 0
  };

  function getBallColorClass(n) {
    if (n <= 10) return "bg-amber-400 text-zinc-950";
    if (n <= 20) return "bg-sky-500 text-white";
    if (n <= 30) return "bg-rose-500 text-white";
    if (n <= 40) return "bg-zinc-500 text-white";
    return "bg-emerald-500 text-white";
  }

  function pickRandomNumbers(count, max) {
    const pool = Array.from({ length: max }, (_, i) => i + 1);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, count);
  }

  function judgeRank(myNums, winNums, bonus) {
    const winSet = new Set(winNums);
    let match = 0;
    for (const n of myNums) {
      if (winSet.has(n)) match += 1;
    }
    const bonusHit = myNums.includes(bonus);
    let rank = 0;
    if (match === 6) rank = 1;
    else if (match === 5 && bonusHit) rank = 2;
    else if (match === 5) rank = 3;
    else if (match === 4) rank = 4;
    else if (match === 3) rank = 5;
    return { rank, match, bonusHit };
  }

  function buildGrid() {
    const grid = document.getElementById("lt-grid");
    if (!grid || grid.childElementCount > 0) return;
    for (let n = 1; n <= 45; n++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.num = String(n);
      btn.className = "lt-num-btn";
      btn.textContent = String(n);
      grid.appendChild(btn);
    }
  }

  function updateLobbyBadge(records = null) {
    const el = document.getElementById("badge-lotto");
    if (!el) return;
    const recs = Array.isArray(records)
      ? records
      : (typeof hub.getUserRecordsByType === "function" ? hub.getUserRecordsByType("lotto") : []);
    const played = recs.length;
    el.textContent = played > 0 ? `${played}회` : "대기 중";
    el.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 mb-1.5";
  }

  function renderMyBalls() {
    const wrap = document.getElementById("lt-my-balls");
    if (!wrap) return;
    const arr = Array.from(S.selected).sort((a, b) => a - b);
    if (arr.length === 0) {
      wrap.innerHTML = '<span class="text-xs text-zinc-500">선택된 번호 없음</span>';
      return;
    }
    wrap.innerHTML = arr
      .map((n) => `<span class="lt-ball ${getBallColorClass(n)}">${n}</span>`)
      .join("");
  }

  function renderDrawBalls() {
    const wrap = document.getElementById("lt-draw-balls");
    const banner = document.getElementById("lt-result-banner");
    if (!wrap) return;

    if (S.lastWinNums.length === 0) {
      wrap.innerHTML = '<span class="text-xs text-zinc-500">번호 6개를 선택하고 추첨을 눌러주세요</span>';
      if (banner) banner.textContent = "";
      return;
    }

    const winHtml = S.lastWinNums
      .map((n) => {
        const hit = S.selected.has(n);
        const ring = hit ? " ring-2 ring-white scale-105" : "";
        return `<span class="lt-ball ${getBallColorClass(n)}${ring}">${n}</span>`;
      })
      .join("");
    const bonusHit = S.selected.has(S.lastBonus);
    const bonusRing = bonusHit ? " ring-2 ring-white scale-105" : "";
    wrap.innerHTML = `
      ${winHtml}
      <span class="text-zinc-500 font-black px-0.5">+</span>
      <span class="lt-ball ${getBallColorClass(S.lastBonus)}${bonusRing}">${S.lastBonus}</span>
    `;

    if (banner) {
      const rankLabel = S.lastRank > 0 ? `${S.lastRank}등 당첨!` : "낙첨";
      const deltaStr = `${S.lastDelta >= 0 ? "+" : ""}${S.lastDelta.toLocaleString()}pt`;
      banner.className = S.lastRank > 0
        ? "mt-3 text-xs sm:text-sm font-black text-emerald-400 min-h-[1.25rem]"
        : "mt-3 text-xs sm:text-sm font-black text-zinc-400 min-h-[1.25rem]";
      banner.textContent = `${rankLabel} (${S.lastMatch}개 일치${S.lastBonusHit ? " + 보너스" : ""}) · ${deltaStr}`;
    }
  }

  function render() {
    updateLobbyBadge();
    if (hub.pageType !== "lotto") return;

    document.querySelectorAll("[data-num]").forEach((btn) => {
      const n = Number(btn.dataset.num);
      btn.classList.toggle("selected", S.selected.has(n));
    });

    const cntEl = document.getElementById("lt-selected-count");
    if (cntEl) cntEl.textContent = `선택 ${S.selected.size} / 6`;

    const drawBtn = document.getElementById("lt-draw");
    if (drawBtn) {
      drawBtn.disabled = S.drawing || S.selected.size !== 6;
      drawBtn.textContent = S.drawing ? "추첨 중..." : "추첨 (1pt)";
    }

    renderMyBalls();
    renderDrawBalls();
  }

  async function drawOnce() {
    if (S.drawing || S.selected.size !== 6) return;
    S.drawing = true;
    render();

    const myNums = Array.from(S.selected).sort((a, b) => a - b);
    const picked = pickRandomNumbers(7, 45);
    const winNums = picked.slice(0, 6).sort((a, b) => a - b);
    const bonus = picked[6];

    const { rank, match, bonusHit } = judgeRank(myNums, winNums, bonus);
    const prize = PRIZE_MAP[rank] || 0;
    const delta = prize - 1;
    const isWin = rank > 0;

    S.lastWinNums = winNums;
    S.lastBonus = bonus;
    S.lastRank = rank;
    S.lastMatch = match;
    S.lastBonusHit = bonusHit;
    S.lastDelta = delta;
    S.drawing = false;

    await hub.insertRecordToSupabase({
      game_type: "lotto",
      mode: "6_45",
      target_word: `delta:${delta}|rank:${rank}|match:${match}|bonus:${bonusHit ? 1 : 0}|nums:${myNums.join(",")}|win:${winNums.join(",")}|bn:${bonus}`,
      attempts: 1,
      placement: rank > 0 ? rank : 6,
      is_win: isWin,
      clear_seconds: 0,
      knockouts: 0
    });

    render();
    const label = rank > 0 ? `${rank}등 당첨!` : "낙첨";
    hub.showToast(`로또 ${label} (${delta >= 0 ? "+" : ""}${delta.toLocaleString()}pt)`, 2800);
  }

  function bindEvents() {
    if (hub.pageType !== "lotto") return;
    buildGrid();

    document.querySelectorAll("[data-num]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (S.drawing) return;
        const n = Number(btn.dataset.num);
        if (S.selected.has(n)) {
          S.selected.delete(n);
        } else {
          if (S.selected.size >= 6) {
            hub.showToast("6개까지 선택할 수 있습니다.", 1500);
            return;
          }
          S.selected.add(n);
        }
        render();
      });
    });

    document.getElementById("lt-auto")?.addEventListener("click", () => {
      if (S.drawing) return;
      S.selected = new Set(pickRandomNumbers(6, 45));
      render();
    });

    document.getElementById("lt-clear")?.addEventListener("click", () => {
      if (S.drawing) return;
      S.selected.clear();
      render();
    });

    document.getElementById("lt-draw")?.addEventListener("click", drawOnce);
  }

  bindEvents();

  hub.registerGame("lotto", {
    onUserDataLoaded(ctx) {
      const recs = Array.isArray(ctx?.records)
        ? ctx.records.filter((r) => r.game_type === "lotto")
        : null;
      updateLobbyBadge(recs);
      render();
    },
    updateLobbyBadge,
    renderAll: render,
    getHelpContent() {
      return {
        title: "로또 규칙",
        html: `
          <p><strong>선택:</strong> 1~45 중 6개 번호를 고릅니다. 추첨 후에도 선택한 번호는 유지됩니다.</p>
          <p><strong>배팅:</strong> 1회 추첨당 <strong>1pt</strong>가 차감됩니다.</p>
          <p><strong>당첨 포인트:</strong> 1등(6개) <strong>2,000,000pt</strong> · 2등(5개+보너스) <strong>50,000pt</strong> · 3등(5개) <strong>1,500pt</strong> · 4등(4개) <strong>50pt</strong> · 5등(3개) <strong>5pt</strong></p>
        `
      };
    }
  });
})();
