(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const UPGRADES = [
    { id: "atk", name: "공격력 강화", desc: "무기 피해 +25%", apply: (s) => { s.atkLv += 1; } },
    { id: "fireRate", name: "공격 속도", desc: "쿨타임 -12%", apply: (s) => { s.rateLv += 1; } },
    { id: "proj", name: "투사체 추가", desc: "동시 발사 수 +1", apply: (s) => { s.projLv += 1; } },
    { id: "speed", name: "이동 속도", desc: "이동속도 +15%", apply: (s) => { s.speedLv += 1; } },
    { id: "maxHp", name: "최대 체력", desc: "최대 HP +30 및 회복", apply: (s) => { s.maxHp += 30; s.hp = Math.min(s.maxHp, s.hp + 45); } }
  ];

  const state = {
    hasEntered: false,
    alive: true,
    elapsed: 0,
    kills: 0,
    level: 1,
    xp: 0,
    xpNeed: 4,
    hp: 120,
    maxHp: 120,
    atkLv: 1,
    rateLv: 1,
    projLv: 1,
    speedLv: 1,
    updatedAt: 0
  };

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;
  let fireCd = 0;
  let spawnCd = 0;
  let pendingChoices = [];
  let savedRecordOnce = false;

  const keys = new Set();
  let pointerTarget = null;
  let player = { x: 300, y: 200, r: 13 };
  let enemies = [];
  let bullets = [];
  let gems = [];

  const setT = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  function resetRunState(keepEntered = true) {
    state.hasEntered = keepEntered;
    state.alive = true;
    state.elapsed = 0;
    state.kills = 0;
    state.level = 1;
    state.xp = 0;
    state.xpNeed = 4;
    state.maxHp = 120;
    state.hp = 120;
    state.atkLv = 1;
    state.rateLv = 1;
    state.projLv = 1;
    state.speedLv = 1;
    state.updatedAt = Date.now();
    fireCd = 0;
    spawnCd = 0;
    pendingChoices = [];
    savedRecordOnce = false;
    pointerTarget = null;
    player = { x: 300, y: 200, r: 13 };
    enemies = [];
    bullets = [];
    gems = [];
    document.getElementById("levelup-overlay")?.classList.add("hidden");
    document.getElementById("gameover-overlay")?.classList.add("hidden");
  }

  function renderHudAndSummary() {
    if (hub.pageType !== "survivor") return;
    setT("hud-hp", `${Math.max(0, Math.ceil(state.hp))}`);
    setT("hud-xp", `${state.xp} / ${state.xpNeed}`);
    setT("hud-lv", `${state.level}`);
    setT("hud-kills", `${state.kills}`);
    setT("hud-time", `${state.elapsed.toFixed(1)}s`);

    const summaryEl = document.getElementById("build-summary");
    if (!summaryEl) return;
    const cells = [
      ["Lv", `Lv.${state.level}`],
      ["HP", `${Math.ceil(state.hp)}/${state.maxHp}`],
      ["공격", `Lv.${state.atkLv}`],
      ["속도", `Lv.${state.rateLv}`],
      ["투사체", `${state.projLv}발`],
      ["이속", `Lv.${state.speedLv}`],
      ["처치", `${state.kills}`],
      ["경험치", `${state.xp}/${state.xpNeed}`],
      ["생존", `${state.elapsed.toFixed(0)}s`],
      ["상태", state.alive ? "생존중" : "종료"]
    ];
    summaryEl.innerHTML = cells.map(([lbl, val]) => `
      <div class="stat-cell">
        <div class="stat-cell-top">${lbl}</div>
        <div class="stat-cell-val">${val}</div>
      </div>
    `).join("");
  }

  function openLevelUpChoices() {
    const overlay = document.getElementById("levelup-overlay");
    const wrap = document.getElementById("levelup-choices");
    if (!overlay || !wrap) return;

    const pool = [...UPGRADES].sort(() => Math.random() - 0.5).slice(0, 3);
    pendingChoices = pool;
    wrap.innerHTML = pool.map((u, idx) => `
      <button type="button" class="choice-btn" data-pick="${idx}">
        <div class="text-sm font-black text-amber-300">${idx + 1}. ${u.name}</div>
        <div class="text-xs text-zinc-300 mt-0.5">${u.desc}</div>
      </button>
    `).join("");
    wrap.querySelectorAll(".choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => pickUpgrade(Number(btn.dataset.pick)));
    });
    overlay.classList.remove("hidden");
  }

  function pickUpgrade(idx) {
    const chosen = pendingChoices[idx];
    if (!chosen) return;
    chosen.apply(state);
    pendingChoices = [];
    document.getElementById("levelup-overlay")?.classList.add("hidden");
    renderHudAndSummary();
    hub.persistActiveBundle();
  }

  async function finishRun() {
    if (!state.alive && savedRecordOnce) return;
    state.alive = false;
    state.updatedAt = Date.now();
    renderHudAndSummary();
    hub.persistActiveBundle();

    const sec = Math.max(1, Math.round(state.elapsed));
    const overlay = document.getElementById("gameover-overlay");
    const summary = document.getElementById("gameover-summary");
    if (summary) summary.textContent = `생존 ${sec}s · 처치 ${state.kills} · Lv.${state.level}`;
    overlay?.classList.remove("hidden");

    if (!savedRecordOnce) {
      savedRecordOnce = true;
      await hub.insertRecordToSupabase?.({
        game_type: "survivor",
        mode: "survival",
        target_word: `lv:${state.level}|kills:${state.kills}`,
        attempts: state.kills,
        is_win: false,
        clear_seconds: sec
      });
    }
  }

  function spawnEnemy() {
    const w = canvas?.width || 600;
    const h = canvas?.height || 400;
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = Math.random() * w; y = -12; }
    else if (edge === 1) { x = w + 12; y = Math.random() * h; }
    else if (edge === 2) { x = Math.random() * w; y = h + 12; }
    else { x = -12; y = Math.random() * h; }

    const hpScale = 1 + state.elapsed * 0.04;
    enemies.push({
      x,
      y,
      r: 11,
      hp: 26 * hpScale,
      spd: 56 + Math.min(60, state.elapsed * 0.7),
      dmg: 10 + Math.floor(state.elapsed / 25) * 3
    });
  }

  function fireWeapons() {
    if (!enemies.length) return;
    const sorted = [...enemies].sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
    const dmg = 18 * (1 + (state.atkLv - 1) * 0.25);
    const count = Math.min(state.projLv, sorted.length);
    for (let i = 0; i < count; i++) {
      const target = sorted[i];
      const ang = Math.atan2(target.y - player.y, target.x - player.x);
      bullets.push({ x: player.x, y: player.y, vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340, dmg, life: 1.2 });
    }
  }

  function stepFrame(dt) {
    if (!canvas || !ctx || hub.pageType !== "survivor") return;
    if (state.alive && pendingChoices.length === 0) {
      state.elapsed += dt;
      let dx = 0;
      let dy = 0;
      if (keys.has("w") || keys.has("arrowup")) dy -= 1;
      if (keys.has("s") || keys.has("arrowdown")) dy += 1;
      if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
      if (keys.has("d") || keys.has("arrowright")) dx += 1;

      const spd = 175 * (1 + (state.speedLv - 1) * 0.15);
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        player.x += (dx / len) * spd * dt;
        player.y += (dy / len) * spd * dt;
      } else if (pointerTarget) {
        const tx = pointerTarget.x - player.x;
        const ty = pointerTarget.y - player.y;
        const dist = Math.hypot(tx, ty);
        if (dist > 6) {
          player.x += (tx / dist) * spd * dt;
          player.y += (ty / dist) * spd * dt;
        }
      }
      player.x = Math.max(16, Math.min(canvas.width - 16, player.x));
      player.y = Math.max(16, Math.min(canvas.height - 16, player.y));

      spawnCd -= dt;
      if (spawnCd <= 0) {
        spawnEnemy();
        spawnCd = Math.max(0.28, 1.05 - state.elapsed * 0.012);
      }

      fireCd -= dt;
      if (fireCd <= 0) {
        fireWeapons();
        fireCd = Math.max(0.22, 0.72 * (0.88 ** (state.rateLv - 1)));
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        let hit = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + 5) {
            e.hp -= b.dmg;
            hit = true;
            if (e.hp <= 0) {
              gems.push({ x: e.x, y: e.y });
              enemies.splice(j, 1);
              state.kills += 1;
            }
            break;
          }
        }
        if (hit || b.life <= 0) bullets.splice(i, 1);
      }

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const ang = Math.atan2(player.y - e.y, player.x - e.x);
        e.x += Math.cos(ang) * e.spd * dt;
        e.y += Math.sin(ang) * e.spd * dt;
        if (Math.hypot(player.x - e.x, player.y - e.y) <= player.r + e.r) {
          state.hp -= e.dmg * dt * 2.2;
          if (state.hp <= 0) {
            finishRun();
            break;
          }
        }
      }

      for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i];
        const dist = Math.hypot(player.x - g.x, player.y - g.y);
        if (dist < 85) {
          g.x += ((player.x - g.x) / Math.max(1, dist)) * 240 * dt;
          g.y += ((player.y - g.y) / Math.max(1, dist)) * 240 * dt;
        }
        if (dist <= player.r + 8) {
          gems.splice(i, 1);
          state.xp += 1;
          if (state.xp >= state.xpNeed) {
            state.xp -= state.xpNeed;
            state.level += 1;
            state.xpNeed = Math.round(state.xpNeed * 1.35 + 2);
            openLevelUpChoices();
          }
        }
      }
      renderHudAndSummary();
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0b101b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(148,163,184,0.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
    for (let y = 0; y < canvas.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }

    ctx.fillStyle = "#38bdf8";
    for (const g of gems) { ctx.beginPath(); ctx.arc(g.x, g.y, 4.5, 0, Math.PI * 2); ctx.fill(); }

    ctx.fillStyle = "#fde047";
    for (const b of bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); }

    ctx.fillStyle = "#f43f5e";
    for (const e of enemies) { ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); }

    ctx.fillStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fill();
  }

  function startLoop() {
    if (rafId) return;
    lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      stepFrame(dt);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function bindEventsOnce() {
    if (hub.pageType !== "survivor") return;
    canvas = document.getElementById("survivor-canvas");
    ctx = canvas?.getContext("2d") || null;

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (pendingChoices.length > 0 && ["1", "2", "3"].includes(k)) {
        pickUpgrade(Number(k) - 1);
      }
    });
    window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

    const updatePointer = (e) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      pointerTarget = {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height
      };
    };
    canvas?.addEventListener("pointerdown", (e) => { canvas.setPointerCapture?.(e.pointerId); updatePointer(e); });
    canvas?.addEventListener("pointermove", (e) => { if (pointerTarget) updatePointer(e); });
    canvas?.addEventListener("pointerup", () => { pointerTarget = null; });
    canvas?.addEventListener("pointercancel", () => { pointerTarget = null; });

    document.getElementById("btn-new-game")?.addEventListener("click", () => {
      resetRunState(true);
      renderHudAndSummary();
      hub.persistActiveBundle();
    });
    document.getElementById("btn-gameover-retry")?.addEventListener("click", () => {
      resetRunState(true);
      renderHudAndSummary();
      hub.persistActiveBundle();
    });
  }

  function applySavedState(saved) {
    if (!saved) return;
    Object.assign(state, {
      hasEntered: Boolean(saved.hasEntered),
      alive: saved.alive === undefined ? true : Boolean(saved.alive),
      elapsed: Number(saved.elapsed) || 0,
      kills: Number(saved.kills) || 0,
      level: Math.max(1, Number(saved.level) || 1),
      xp: Math.max(0, Number(saved.xp) || 0),
      xpNeed: Math.max(4, Number(saved.xpNeed) || 4),
      hp: Number(saved.hp) || 120,
      maxHp: Math.max(120, Number(saved.maxHp) || 120),
      atkLv: Math.max(1, Number(saved.atkLv) || 1),
      rateLv: Math.max(1, Number(saved.rateLv) || 1),
      projLv: Math.max(1, Number(saved.projLv) || 1),
      speedLv: Math.max(1, Number(saved.speedLv) || 1),
      updatedAt: hub.parseTs(saved.updatedAt) || Date.now()
    });
  }

  hub.registerGame("survivor", {
    applySavedState,
    getSnapshot: () => ({ ...state, updatedAt: Date.now() }),
    updateLobbyBadge(saved) {
      const badge = document.getElementById("badge-survivor");
      if (!badge) return;
      if (!saved?.hasEntered) {
        badge.textContent = "새 판";
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
        return;
      }
      const sec = Math.max(0, Math.round(Number(saved.elapsed) || 0));
      badge.textContent = `최고/진행 ${sec}s`;
      badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold mb-1.5";
    },
    renderAll() {
      state.hasEntered = true;
      bindEventsOnce();
      renderHudAndSummary();
      startLoop();
    },
    needsForfeit: () => state.alive && state.elapsed > 3,
    getHelpContent: () => ({
      title: "서바이버 규칙",
      html: "<p>WASD/방향키 또는 터치로 이동하며 자동 발사 무기로 적을 처치하세요. 레벨업 시 1·2·3 키 또는 카드로 업그레이드를 선택합니다.</p>"
    })
  });
})();
