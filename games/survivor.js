(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const UPGRADES = [
    {
      id: "dmg",
      lvKey: "dmgLv",
      label: "공격",
      icon: "⚔️",
      title: "투사체 위력",
      apply: (p) => { p.dmg += 10; }
    },
    {
      id: "proj",
      lvKey: "projLv",
      label: "사방",
      icon: "✳️",
      title: "투사체 수",
      apply: (p) => { p.projectiles += 1; }
    },
    {
      id: "burst",
      lvKey: "burstLv",
      label: "연사",
      icon: "🔥",
      title: "투사체 연사",
      apply: (p) => { p.burstCount += 1; }
    },
    {
      id: "rate",
      lvKey: "rateLv",
      label: "속도",
      icon: "⚡",
      title: "연사 속도",
      apply: (p) => { p.fireRate = Number((p.fireRate + 0.5).toFixed(2)); }
    },
    {
      id: "pierce",
      lvKey: "pierceLv",
      label: "관통",
      icon: "🏹",
      title: "투사체 관통",
      apply: (p) => { p.pierce += 1; }
    },
    {
      id: "splash",
      lvKey: "splashLv",
      label: "폭발",
      icon: "💥",
      title: "스플래시 폭발",
      apply: (p) => { p.splashRadius += 18; }
    },
    {
      id: "orbit",
      lvKey: "orbitLv",
      label: "위성",
      icon: "🛰️",
      title: "공격 위성",
      apply: (p) => { p.orbitCount += 1; }
    },
    {
      id: "magnet",
      lvKey: "magnetLv",
      label: "자석",
      icon: "🧲",
      title: "자석 범위",
      apply: (p) => { p.magnetRadius += 35; }
    },
    {
      id: "leech",
      lvKey: "leechLv",
      label: "흡혈",
      icon: "🩸",
      title: "흡혈",
      apply: (p) => { p.leechRatio = Number((p.leechRatio + 0.008).toFixed(3)); }
    },
    {
      id: "speed",
      lvKey: "speedLv",
      label: "이속",
      icon: "👟",
      title: "이동속도",
      apply: (p) => { p.speed += 30; }
    }
  ];

  function createDefaultPlayer(w = 600, h = 400) {
    return {
      x: w * 0.5,
      y: h * 0.5,
      r: 13,
      hp: 120,
      maxHp: 120,
      dmg: 18,
      projectiles: 1,
      burstCount: 1,
      fireRate: 1.4,
      pierce: 1,
      splashRadius: 0,
      orbitCount: 0,
      magnetRadius: 95,
      leechRatio: 0,
      speed: 175,
      dmgLv: 0,
      projLv: 0,
      burstLv: 0,
      rateLv: 0,
      pierceLv: 0,
      splashLv: 0,
      orbitLv: 0,
      magnetLv: 0,
      leechLv: 0,
      speedLv: 0
    };
  }

  const state = {
    hasEntered: false,
    alive: true,
    elapsed: 0,
    kills: 0,
    level: 1,
    xp: 0,
    xpNeed: 4,
    updatedAt: 0
  };

  let p = createDefaultPlayer();
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;
  let bound = false;
  let savedRecordOnce = false;
  let pendingChoices = [];

  const keys = new Set();
  let pointerTarget = null;
  let enemies = [];
  let bullets = [];
  let gems = [];
  let bursts = [];
  let spawnCd = 0;
  let fireCd = 0;
  let burstRemain = 0;
  let burstGapCd = 0;
  let orbitAngle = 0;
  let orbitHitCd = new Map();

  const setT = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  function resetRun() {
    const w = canvas?.width || 600;
    const h = canvas?.height || 400;
    state.hasEntered = true;
    state.alive = true;
    state.elapsed = 0;
    state.kills = 0;
    state.level = 1;
    state.xp = 0;
    state.xpNeed = 4;
    state.updatedAt = Date.now();
    p = createDefaultPlayer(w, h);
    enemies = [];
    bullets = [];
    gems = [];
    bursts = [];
    spawnCd = 0;
    fireCd = 0;
    burstRemain = 0;
    burstGapCd = 0;
    orbitAngle = 0;
    orbitHitCd = new Map();
    pendingChoices = [];
    savedRecordOnce = false;
    pointerTarget = null;
    document.getElementById("levelup-overlay")?.classList.add("hidden");
    document.getElementById("gameover-overlay")?.classList.add("hidden");
  }

  function renderHud() {
    if (hub.pageType !== "survivor") return;
    setT("hud-hp", `${Math.max(0, Math.ceil(p.hp))}`);
    setT("hud-xp", `${state.xp} / ${state.xpNeed}`);
    setT("hud-lv", `${state.level}`);
    setT("hud-kills", `${state.kills}`);
    setT("hud-time", `${state.elapsed.toFixed(1)}s`);

    const summary = document.getElementById("build-summary");
    if (!summary) return;
    summary.innerHTML = UPGRADES.map((u) => {
      const lv = Number(p[u.lvKey] || 0);
      return `
        <div class="stat-cell">
          <div class="stat-cell-top"><span>${u.icon}</span><span>${u.label}</span></div>
          <div class="stat-cell-val">Lv.${lv}</div>
        </div>
      `;
    }).join("");
  }

  function openLevelUp() {
    const overlay = document.getElementById("levelup-overlay");
    const box = document.getElementById("levelup-choices");
    if (!overlay || !box) return;
    const pool = [...UPGRADES].sort(() => Math.random() - 0.5).slice(0, 3);
    pendingChoices = pool;
    box.innerHTML = pool.map((u, idx) => {
      const curLv = Number(p[u.lvKey] || 0);
      return `
        <button type="button" class="choice-btn" data-pick="${idx}">
          <div class="text-sm font-black text-amber-300">${idx + 1}. ${u.icon} ${u.title} <span class="text-xs text-zinc-400">(Lv.${curLv} → Lv.${curLv + 1})</span></div>
          <div class="text-xs text-zinc-300 mt-0.5">${u.label} 강화</div>
        </button>
      `;
    }).join("");
    box.querySelectorAll(".choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyChoice(Number(btn.dataset.pick)));
    });
    overlay.classList.remove("hidden");
  }

  function applyChoice(idx) {
    const u = pendingChoices[idx];
    if (!u) return;
    u.apply(p);
    p[u.lvKey] = Number(p[u.lvKey] || 0) + 1;
    pendingChoices = [];
    document.getElementById("levelup-overlay")?.classList.add("hidden");
    renderHud();
    hub.persistActiveBundle?.();
  }

  async function endRun() {
    if (!state.alive && savedRecordOnce) return;
    state.alive = false;
    state.updatedAt = Date.now();
    renderHud();
    hub.persistActiveBundle?.();

    const sec = Math.max(1, Math.round(state.elapsed));
    const sumEl = document.getElementById("gameover-summary");
    if (sumEl) sumEl.textContent = `생존 ${sec}s · 처치 ${state.kills} · Lv.${state.level}`;
    document.getElementById("gameover-overlay")?.classList.remove("hidden");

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

  function damageEnemy(idx, dmg) {
    const e = enemies[idx];
    if (!e) return;
    e.hp -= dmg;
    if (p.leechRatio > 0 && p.hp > 0) {
      p.hp = Math.min(p.maxHp, p.hp + dmg * p.leechRatio);
    }
    if (e.hp <= 0) {
      gems.push({ x: e.x, y: e.y });
      enemies.splice(idx, 1);
      state.kills += 1;
    }
  }

  function triggerSplash(x, y, dmg) {
    if (p.splashRadius <= 0) return;
    bursts.push({ x, y, r: p.splashRadius, life: 0.22, maxLife: 0.22 });
    const splashDmg = dmg * 0.5;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (Math.hypot(e.x - x, e.y - y) <= p.splashRadius + e.r) {
        damageEnemy(i, splashDmg);
      }
    }
  }

  function spawnEnemy() {
    const w = canvas?.width || 600;
    const h = canvas?.height || 400;
    const side = Math.floor(Math.random() * 4);
    const x = side === 1 ? w + 12 : side === 3 ? -12 : Math.random() * w;
    const y = side === 2 ? h + 12 : side === 0 ? -12 : Math.random() * h;
    const scale = 1 + state.elapsed * 0.04;
    enemies.push({
      id: `${Date.now()}-${Math.random()}`,
      x,
      y,
      r: 11,
      hp: 26 * scale,
      spd: 56 + Math.min(60, state.elapsed * 0.7),
      dmg: 10 + Math.floor(state.elapsed / 25) * 3
    });
  }

  function fireVolley() {
    if (!enemies.length) return;
    const nearest = [...enemies].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const baseAngle = nearest ? Math.atan2(nearest.y - p.y, nearest.x - p.x) : 0;
    const count = Math.max(1, p.projectiles);
    const spread = count === 1 ? 0 : Math.min(Math.PI * 2, count >= 4 ? Math.PI * 2 : 0.65);

    for (let i = 0; i < count; i++) {
      const ang = count === 1
        ? baseAngle
        : (count >= 4
          ? baseAngle + (Math.PI * 2 * i) / count
          : baseAngle - spread * 0.5 + (spread * i) / (count - 1));
      bullets.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 340,
        vy: Math.sin(ang) * 340,
        dmg: p.dmg,
        pierceLeft: Math.max(1, p.pierce),
        hitIds: new Set(),
        life: 1.25
      });
    }
  }

  function drawGrid() {
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0b101b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(148,163,184,0.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  }

  function step(dt) {
    if (!canvas || !ctx || hub.pageType !== "survivor") return;

    if (state.alive && pendingChoices.length === 0) {
      state.elapsed += dt;
      let dx = 0;
      let dy = 0;
      if (keys.has("w") || keys.has("arrowup")) dy -= 1;
      if (keys.has("s") || keys.has("arrowdown")) dy += 1;
      if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
      if (keys.has("d") || keys.has("arrowright")) dx += 1;

      if (dx || dy) {
        const len = Math.hypot(dx, dy);
        p.x += (dx / len) * p.speed * dt;
        p.y += (dy / len) * p.speed * dt;
      } else if (pointerTarget) {
        const tx = pointerTarget.x - p.x;
        const ty = pointerTarget.y - p.y;
        const d = Math.hypot(tx, ty);
        if (d > 6) {
          p.x += (tx / d) * p.speed * dt;
          p.y += (ty / d) * p.speed * dt;
        }
      }
      p.x = Math.max(16, Math.min(canvas.width - 16, p.x));
      p.y = Math.max(16, Math.min(canvas.height - 16, p.y));

      spawnCd -= dt;
      if (spawnCd <= 0) {
        spawnEnemy();
        spawnCd = Math.max(0.28, 1.05 - state.elapsed * 0.012);
      }

      if (burstRemain > 0) {
        burstGapCd -= dt;
        if (burstGapCd <= 0) {
          fireVolley();
          burstRemain -= 1;
          burstGapCd = 0.09;
        }
      } else {
        fireCd -= dt;
        if (fireCd <= 0) {
          fireVolley();
          burstRemain = Math.max(0, p.burstCount - 1);
          burstGapCd = 0.09;
          fireCd = Math.max(0.18, 1 / Math.max(0.4, p.fireRate));
        }
      }

      orbitAngle += dt * 3.2;
      for (const [eid, t] of orbitHitCd.entries()) {
        if (t - dt <= 0) orbitHitCd.delete(eid);
        else orbitHitCd.set(eid, t - dt);
      }
      if (p.orbitCount > 0) {
        const orbitR = 54;
        for (let i = 0; i < p.orbitCount; i++) {
          const ang = orbitAngle + (Math.PI * 2 * i) / p.orbitCount;
          const ox = p.x + Math.cos(ang) * orbitR;
          const oy = p.y + Math.sin(ang) * orbitR;
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if (orbitHitCd.has(e.id)) continue;
            if (Math.hypot(e.x - ox, e.y - oy) <= e.r + 8) {
              orbitHitCd.set(e.id, 0.35);
              damageEnemy(j, p.dmg * 0.65);
            }
          }
        }
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (b.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + 5) {
            b.hitIds.add(e.id);
            triggerSplash(b.x, b.y, b.dmg);
            damageEnemy(j, b.dmg);
            b.pierceLeft -= 1;
            if (b.pierceLeft <= 0) {
              b.life = 0;
              break;
            }
          }
        }
        if (b.life <= 0) bullets.splice(i, 1);
      }

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        e.x += Math.cos(ang) * e.spd * dt;
        e.y += Math.sin(ang) * e.spd * dt;
        if (Math.hypot(p.x - e.x, p.y - e.y) <= p.r + e.r) {
          p.hp -= e.dmg * dt * 2.2;
          if (p.hp <= 0) {
            endRun();
            break;
          }
        }
      }

      for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i];
        const d = Math.hypot(p.x - g.x, p.y - g.y);
        if (d < p.magnetRadius) {
          g.x += ((p.x - g.x) / Math.max(1, d)) * 260 * dt;
          g.y += ((p.y - g.y) / Math.max(1, d)) * 260 * dt;
        }
        if (d <= p.r + 8) {
          gems.splice(i, 1);
          state.xp += 1;
          if (state.xp >= state.xpNeed) {
            state.xp -= state.xpNeed;
            state.level += 1;
            state.xpNeed = Math.round(state.xpNeed * 1.35 + 2);
            openLevelUp();
          }
        }
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        bursts[i].life -= dt;
        if (bursts[i].life <= 0) bursts.splice(i, 1);
      }

      renderHud();
    }

    drawGrid();

    for (const b of bursts) {
      const alpha = Math.max(0, b.life / b.maxLife) * 0.45;
      ctx.strokeStyle = `rgba(251,146,60,${alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = "#38bdf8";
    for (const g of gems) { ctx.beginPath(); ctx.arc(g.x, g.y, 4.5, 0, Math.PI * 2); ctx.fill(); }

    ctx.fillStyle = "#fde047";
    for (const b of bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); }

    ctx.fillStyle = "#f43f5e";
    for (const e of enemies) { ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); }

    if (p.orbitCount > 0) {
      const orbitR = 54;
      ctx.fillStyle = "#a855f7";
      for (let i = 0; i < p.orbitCount; i++) {
        const ang = orbitAngle + (Math.PI * 2 * i) / p.orbitCount;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(ang) * orbitR, p.y + Math.sin(ang) * orbitR, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  function startLoop() {
    if (rafId) return;
    lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      step(dt);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function bindOnce() {
    if (bound || hub.pageType !== "survivor") return;
    bound = true;
    canvas = document.getElementById("survivor-canvas");
    ctx = canvas?.getContext("2d") || null;

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (pendingChoices.length > 0 && ["1", "2", "3"].includes(k)) {
        applyChoice(Number(k) - 1);
      }
    });
    window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

    const setPointer = (e) => {
      if (!canvas) return;
      const r = canvas.getBoundingClientRect();
      pointerTarget = {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * canvas.width,
        y: ((e.clientY - r.top) / Math.max(1, r.height)) * canvas.height
      };
    };
    canvas?.addEventListener("pointerdown", (e) => { canvas.setPointerCapture?.(e.pointerId); setPointer(e); });
    canvas?.addEventListener("pointermove", (e) => { if (pointerTarget) setPointer(e); });
    canvas?.addEventListener("pointerup", () => { pointerTarget = null; });
    canvas?.addEventListener("pointercancel", () => { pointerTarget = null; });

    document.getElementById("btn-new-game")?.addEventListener("click", () => { resetRun(); renderHud(); hub.persistActiveBundle?.(); });
    document.getElementById("btn-gameover-retry")?.addEventListener("click", () => { resetRun(); renderHud(); hub.persistActiveBundle?.(); });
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
      updatedAt: hub.parseTs?.(saved.updatedAt) || Date.now()
    });
    if (saved.player && typeof saved.player === "object") {
      p = { ...createDefaultPlayer(), ...saved.player };
    }
  }

  hub.registerGame("survivor", {
    applySavedState,
    getSnapshot: () => ({ ...state, player: { ...p }, updatedAt: Date.now() }),
    updateLobbyBadge(saved) {
      const badge = document.getElementById("badge-survivor");
      if (!badge) return;
      if (!saved?.hasEntered) {
        badge.textContent = "새 판";
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
        return;
      }
      const sec = Math.max(0, Math.round(Number(saved.elapsed) || 0));
      badge.textContent = `진행 중 (${sec}s)`;
      badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold mb-1.5";
    },
    renderAll() {
      state.hasEntered = true;
      bindOnce();
      renderHud();
      startLoop();
    },
    needsForfeit: () => state.alive && state.elapsed > 3,
    getHelpContent: () => ({
      title: "서바이버 규칙",
      html: "<p>WASD/방향키 또는 터치로 이동하며 자동 발사 무기로 적을 처치하세요. 레벨업 시 1·2·3 키 또는 카드로 10종 업그레이드를 선택합니다.</p>"
    })
  });
})();
