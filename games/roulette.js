(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const WHEEL_ORDER = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
  ];
  const RED_SET = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

  const S = {
    selected: new Set(), // 각 구역당 1pt 고정
    spinning: false,
    wheelAngle: 0,
    ballAngle: 0,
    lastNumber: null,
    lastDelta: 0,
    lastMaxOdds: 0,
    spunToday: false
  };

  function getKstDateKey(dateLike = Date.now()) {
    const kst = new Date(new Date(dateLike).getTime() + 9 * 3600 * 1000);
    return kst.toISOString().slice(0, 10);
  }

  function hasSpunToday(recordsOverride = null) {
    const today = getKstDateKey();
    const recs = Array.isArray(recordsOverride)
      ? recordsOverride
      : (typeof hub.getUserRecordsByType === "function" ? hub.getUserRecordsByType("roulette") : []);
    return recs.some((r) => getKstDateKey(r.created_at) === today);
  }

  function betOdds(betKey) {
    if (betKey.startsWith("num:")) return 35;
    if (betKey.startsWith("dozen:")) return 2;
    return 1; // color, parity, half
  }

  function isBetHit(betKey, num) {
    const [type, val] = betKey.split(":");
    const n = Number(val);
    if (type === "num") return num === n;
    if (type === "dozen") {
      if (num === 0) return false;
      return n === 1 ? num <= 12 : n === 2 ? num >= 13 && num <= 24 : num >= 25;
    }
    if (type === "half") {
      if (num === 0) return false;
      return val === "low" ? num <= 18 : num >= 19;
    }
    if (type === "parity") {
      if (num === 0) return false;
      return val === "even" ? num % 2 === 0 : num % 2 === 1;
    }
    if (type === "color") {
      if (num === 0) return false;
      return val === "red" ? RED_SET.has(num) : !RED_SET.has(num);
    }
    return false;
  }

  function buildNumberGrid() {
    const grid = document.getElementById("rl-grid");
    if (!grid || grid.childElementCount > 0) return;
    const rows = [3, 2, 1];
    for (const r of rows) {
      for (let c = 0; c < 12; c++) {
        const n = c * 3 + r;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.bet = `num:${n}`;
        btn.className = `rl-cell ${RED_SET.has(n) ? "rl-red" : "rl-black"}`;
        btn.textContent = String(n);
        grid.appendChild(btn);
      }
    }
  }

  function drawWheel() {
    const canvas = document.getElementById("rl-wheel");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = cx - 8;
    const step = (Math.PI * 2) / WHEEL_ORDER.length;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(S.wheelAngle);

    WHEEL_ORDER.forEach((num, i) => {
      const a0 = i * step - Math.PI / 2 - step / 2;
      const a1 = a0 + step;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = num === 0 ? "#15803d" : RED_SET.has(num) ? "#b91c1c" : "#18181b";
      ctx.fill();
      ctx.strokeStyle = "#d4af37";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.rotate(a0 + step / 2);
      ctx.fillStyle = "#f9fafb";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(String(num), r - 8, 0);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = "#272014";
    ctx.fill();
    ctx.restore();

    const bx = cx + Math.cos(S.ballAngle) * (r * 0.8);
    const by = cy + Math.sin(S.ballAngle) * (r * 0.8);
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#fef08a";
    ctx.fill();
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function updateLobbyBadge(records = null) {
    const el = document.getElementById("badge-roulette");
    if (!el) return;
    const done = hasSpunToday(records);
    el.textContent = done ? "오늘 완료" : "오늘 가능";
    el.className = done
      ? "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 mb-1.5"
      : "inline-block text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold mb-1.5";
  }

  function render() {
    updateLobbyBadge();
    if (hub.pageType !== "roulette") return;
    S.spunToday = hasSpunToday();

    document.querySelectorAll("[data-bet]").forEach((el) => {
      const key = el.dataset.bet;
      const active = S.selected.has(key);
      el.classList.toggle("selected", active);
      el.querySelectorAll(".rl-chip").forEach((c) => c.remove());
      if (active) {
        const chip = document.createElement("span");
        chip.className = "rl-chip";
        chip.textContent = "1";
        el.appendChild(chip);
      }
    });

    const count = S.selected.size;
    const maxPayout = Array.from(S.selected).reduce((acc, k) => Math.max(acc, betOdds(k) + 1), 0);
    const countEl = document.getElementById("rl-bet-count");
    const totalEl = document.getElementById("rl-bet-total");
    const maxEl = document.getElementById("rl-max-payout");
    if (countEl) countEl.textContent = String(count);
    if (totalEl) totalEl.textContent = String(count);
    if (maxEl) maxEl.textContent = String(count ? maxPayout : 0);

    const statusEl = document.getElementById("rl-daily-status");
    const spinBtn = document.getElementById("rl-spin");
    if (statusEl) {
      statusEl.textContent = S.spunToday ? "오늘 스핀 완료 (내일 00:00 KST 초기화)" : "오늘 스핀 가능 (1일 1회)";
      statusEl.className = S.spunToday
        ? "px-2.5 py-1 rounded-full bg-zinc-800 text-zinc-400 font-bold"
        : "px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 font-bold";
    }
    if (spinBtn) spinBtn.disabled = S.spinning || S.spunToday || count === 0;

    drawWheel();
  }

  async function spinOnce() {
    if (S.spinning || S.spunToday || S.selected.size === 0) return;
    S.spinning = true;
    render();

    const bets = Array.from(S.selected);
    const stakeTotal = bets.length;
    const targetIdx = Math.floor(Math.random() * WHEEL_ORDER.length);
    const targetNum = WHEEL_ORDER[targetIdx];
    const step = (Math.PI * 2) / WHEEL_ORDER.length;

    const startWheel = S.wheelAngle;
    const targetWheel = startWheel + Math.PI * 6;
    const pocketAngle = targetIdx * step - Math.PI / 2;
    const targetBall = targetWheel + pocketAngle - Math.PI * 8;
    const startBall = S.ballAngle;
    const duration = 2600;
    const t0 = performance.now();

    await new Promise((resolve) => {
      function tick(now) {
        const p = Math.min(1, (now - t0) / duration);
        const ease = 1 - Math.pow(1 - p, 3);
        S.wheelAngle = startWheel + (targetWheel - startWheel) * ease;
        S.ballAngle = startBall + (targetBall - startBall) * ease;
        drawWheel();
        if (p < 1) requestAnimationFrame(tick);
        else resolve();
      }
      requestAnimationFrame(tick);
    });

    let returnSum = 0;
    let maxOdds = 0;
    let hitCount = 0;
    for (const k of bets) {
      if (isBetHit(k, targetNum)) {
        const odds = betOdds(k);
        returnSum += odds + 1;
        hitCount += 1;
        if (odds > maxOdds) maxOdds = odds;
      }
    }
    const delta = returnSum - stakeTotal;
    const isWin = hitCount > 0;
    const returnRatio = stakeTotal > 0 ? Number((returnSum / stakeTotal).toFixed(1)) : 0;

    S.lastNumber = targetNum;
    S.lastDelta = delta;
    S.lastMaxOdds = maxOdds;
    S.spinning = false;

    const banner = document.getElementById("rl-result-banner");
    if (banner) {
      banner.textContent = `결과 ${targetNum} · 적중 ${hitCount}/${stakeTotal}곳 · ${delta >= 0 ? "+" : ""}${delta}pt (${returnRatio.toFixed(1)}배)`;
    }

    await hub.insertRecordToSupabase({
      game_type: "roulette",
      mode: "euro_0",
      target_word: `delta:${delta}|maxOdds:${maxOdds}|ratio:${returnRatio}|hits:${hitCount}|bets:${stakeTotal}|num:${targetNum}`,
      attempts: stakeTotal,
      placement: isWin ? 1 : 2,
      is_win: isWin,
      clear_seconds: 0,
      knockouts: 0
    });

    S.selected.clear();
    render();
    hub.showToast(`룰렛 정산: ${delta >= 0 ? "+" : ""}${delta}pt (${returnRatio.toFixed(1)}배)`, 2800);
  }

  function bindEvents() {
    if (hub.pageType !== "roulette") return;
    buildNumberGrid();
    document.querySelectorAll("[data-bet]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (S.spinning || S.spunToday) return;
        const key = btn.dataset.bet;
        if (S.selected.has(key)) S.selected.delete(key);
        else S.selected.add(key);
        render();
      });
    });
    document.getElementById("rl-clear")?.addEventListener("click", () => {
      if (S.spinning) return;
      S.selected.clear();
      render();
    });
    document.getElementById("rl-spin")?.addEventListener("click", spinOnce);
  }

  bindEvents();

  hub.registerGame("roulette", {
    onUserDataLoaded(ctx) {
      const recs = Array.isArray(ctx?.records)
        ? ctx.records.filter((r) => r.game_type === "roulette")
        : null;
      updateLobbyBadge(recs);
      render();
    },
    updateLobbyBadge,
    renderAll: render,
    getHelpContent() {
      return {
        title: "유러피언 룰렛 규칙",
        html: `
          <p><strong>1일 1스핀 (KST):</strong> 하루 한 번만 돌릴 수 있습니다.</p>
          <p><strong>베팅:</strong> 구역당 <strong>1pt</strong> 고정이며 여러 구역에 동시 선택 가능합니다.</p>
          <p><strong>정산:</strong> (원금+배당 합계) − (선택 구역 수)가 포인트에 합산됩니다. 회수배율은 <strong>총 회수 ÷ 총 베팅</strong>입니다.</p>
        `
      };
    }
  });
})();
