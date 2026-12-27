(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const canvas = document.getElementById("survivor-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;

  const viewSurvivor = document.getElementById("view-survivor");
  const levelupOverlay = document.getElementById("levelup-overlay");
  const levelupChoicesEl = document.getElementById("levelup-choices");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const gameoverSummaryEl = document.getElementById("gameover-summary");
  const buildSummaryEl = document.getElementById("build-summary");

  const MAX_LV = 4;
  const HP_REGEN_PER_SEC = 0.5;
  const ORBIT_HIT_CD = 0.35;
  const JOY_MAX_RADIUS = 48;
  const JOY_DEADZONE = 10;

  const COLORS = {
    player: "#22c55e",
    playerFlash: "#a3e635",
    playerFlashStroke: "#ecfccb",
    enemy: "#ef4444",
    tank: "#a855f7",
    bullet: "#fbbf24",
    gem: "#38bdf8",
    gemRare: "#e879f9",
    orbit: "#f97316",
    explosionFill: "rgba(251, 146, 60, 0.32)",
    explosionStroke: "rgba(253, 186, 116, 0.85)"
  };

  const UPGRADES = [
    { id: "dmg", lvKey: "dmgLv", label: "공격", icon: "⚔️", title: "투사체 위력", apply: (p) => { p.dmg += 10; } },
    { id: "proj", lvKey: "projLv", label: "사방", icon: "✳️", title: "투사체 수", apply: (p) => { p.projectiles += 1; } },
    { id: "burst", lvKey: "burstLv", label: "연사", icon: "🔥", title: "투사체 연사", apply: (p) => { p.burstCount += 1; } },
    { id: "rate", lvKey: "rateLv", label: "속도", icon: "⚡", title: "연사 속도", apply: (p) => { p.fireRate = Number((p.fireRate + 0.5).toFixed(2)); } },
    { id: "pierce", lvKey: "pierceLv", label: "관통", icon: "🏹", title: "투사체 관통", apply: (p) => { p.pierce += 1; } },
    { id: "splash", lvKey: "splashLv", label: "폭발", icon: "💥", title: "스플래시 폭발", apply: (p) => { p.splashRadius += 18; } },
    { id: "orbit", lvKey: "orbitLv", label: "위성", icon: "🛰️", title: "공격 위성", apply: (p) => { p.orbitCount += 1; } },
    { id: "magnet", lvKey: "magnetLv", label: "자석", icon: "🧲", title: "자석 범위", apply: (p) => { p.magnetRadius += 35; } },
    { id: "leech", lvKey: "leechLv", label: "흡혈", icon: "🩸", title: "흡혈", apply: (p) => { p.leechRatio = Number((p.leechRatio + 0.005).toFixed(4)); } },
    { id: "speed", lvKey: "speedLv", label: "이속", icon: "👟", title: "이동속도", apply: (p) => { p.speed += 30; } }
  ];

  const UPGRADE_MAP = new Map(UPGRADES.map((u) => [u.id, u]));

  const keys = new Set();
  let joystick = null;
  let player, enemies, bullets, explosions, gems, popups;
  let spawnCd, elapsed, kills, levelUpChoices, finished, recordedThisRun, started, lastTime, hasEntered;
  let shakeTimer = 0, orbitAngle = 0, aimAngle = 0, enemySeq = 0;
  let burstRemaining = 0, burstGapTimer = 0;

  const joystickOverlay = (() => {
    if (!canvas || !viewSurvivor) return null;
    const base = document.createElement("div");
    base.id = "survivor-joystick-base";
    base.style.cssText =
      "position:fixed;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:9999px;" +
      "background:rgba(255,255,255,0.06);border:2px solid rgba(255,255,255,0.25);" +
      "pointer-events:none;z-index:25;display:none;";
    const knob = document.createElement("div");
    knob.style.cssText =
      "position:absolute;left:50%;top:50%;width:36px;height:36px;margin:-18px 0 0 -18px;" +
      "border-radius:9999px;background:rgba(251,191,36,0.5);border:2px solid rgba(254,240,138,0.9);" +
      "transform:translate(0px,0px);";
    base.appendChild(knob);
    document.body.appendChild(base);
    return { base, knob };
  })();

  function setJoystickVisual(active, originX = 0, originY = 0, dx = 0, dy = 0) {
    if (!joystickOverlay) return;
    if (!active) {
      joystickOverlay.base.style.display = "none";
      return;
    }
    joystickOverlay.base.style.display = "block";
    joystickOverlay.base.style.left = `${originX}px`;
    joystickOverlay.base.style.top = `${originY}px`;
    joystickOverlay.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function buildSnapshot() {
    return {
      hasEntered: Boolean(hasEntered),
      finished: Boolean(finished),
      recordedThisRun: Boolean(recordedThisRun),
      elapsed: Number(elapsed) || 0,
      kills: Number(kills) || 0,
      lv: Number(player?.lv) || 1,
      enemySeq: Number(enemySeq) || 0,
      spawnCd: Number(spawnCd) || 0.35,
      orbitAngle: Number(orbitAngle) || 0,
      aimAngle: Number(aimAngle) || 0,
      burstRemaining: Number(burstRemaining) || 0,
      burstGapTimer: Number(burstGapTimer) || 0,
      pendingLevelUpIds: Array.isArray(levelUpChoices) ? levelUpChoices.map((u) => u.id) : [],
      enemies: Array.isArray(enemies)
        ? enemies.slice(0, 120).map((e) => ({
            id: e.id, x: Math.round(e.x), y: Math.round(e.y), r: e.r,
            hp: Math.round(e.hp * 10) / 10, maxHp: Math.round(e.maxHp * 10) / 10,
            speed: e.speed, contactDmg: e.contactDmg, isTank: e.isTank, orbitCd: e.orbitCd || 0
          }))
        : [],
      gems: Array.isArray(gems)
        ? gems.slice(0, 120).map((g) => ({ x: Math.round(g.x), y: Math.round(g.y), val: g.val }))
        : [],
      player: player ? { ...player } : null,
      updatedAt: Date.now()
    };
  }

  function persistNow() {
    if (!hasEntered) return;
    try {
      const uid = hub.getCurrentUser?.()?.id;
      if (uid && hub.getStorageKey) {
        const key = hub.getStorageKey("active_bundle", uid);
        const existing = JSON.parse(localStorage.getItem(key) || "null") || { updatedAt: 0 };
        const snap = buildSnapshot();
        existing.updatedAt = snap.updatedAt;
        existing.survivor = snap;
        localStorage.setItem(key, JSON.stringify(existing));
      }
    } catch (_) {}
    hub.persistActiveBundle?.();
  }

  function renderBuildGrid() {
    if (!buildSummaryEl || !player) return;
    buildSummaryEl.innerHTML = UPGRADES.map((u) => {
      const lv = Math.min(MAX_LV, player[u.lvKey] || 0);
      return `
        <div class="stat-cell">
          <div class="stat-cell-top"><span>${u.icon}</span><span>${u.label}</span></div>
          <div class="stat-cell-val">${lv}/${MAX_LV}</div>
        </div>
      `;
    }).join("");
  }

  function resetRun() {
    if (!canvas) return;
    const w = canvas.width || 600;
    const h = canvas.height || 400;
    player = {
      x: w / 2, y: h / 2, r: 12,
      speed: 225, hp: 120, maxHp: 120,
      dmg: 30, fireCd: 0, fireRate: 1.5,
      burstCount: 1, burstInterval: 0.08,
      projectiles: 1, pierce: 0,
      splashRadius: 38, orbitCount: 0,
      magnetRadius: 115, leechRatio: 0,
      dmgLv: 0, projLv: 0, burstLv: 0, rateLv: 0, pierceLv: 0,
      splashLv: 0, orbitLv: 0, magnetLv: 0, leechLv: 0, speedLv: 0,
      xp: 0, xpNeed: 4, lv: 1,
      invuln: 0, flash: 0, hitAnim: 0
    };
    enemies = [];
    bullets = [];
    explosions = [];
    gems = [];
    popups = [];
    spawnCd = 0.35;
    elapsed = 0;
    kills = 0;
    enemySeq = 0;
    hasEntered = true;
    shakeTimer = 0;
    orbitAngle = 0;
    aimAngle = 0;
    burstRemaining = 0;
    burstGapTimer = 0;
    levelUpChoices = null;
    finished = false;
    recordedThisRun = false;
    joystick = null;
    setJoystickVisual(false);
    levelupOverlay?.classList.add("hidden");
    gameoverOverlay?.classList.add("hidden");
    hub.closeAllModals?.();
    syncHud();
    persistNow();
  }

  function syncHud() {
    if (!player) return;
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT("hud-hp", Math.max(0, Math.ceil(player.hp)));
    setT("hud-xp", `${player.xp} / ${player.xpNeed}`);
    setT("hud-lv", player.lv);
    setT("hud-kills", kills);
    setT("hud-time", `${elapsed.toFixed(1)}s`);
    renderBuildGrid();
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 0.6 });
  }

  function renderLevelUpOverlay() {
    if (!levelUpChoices || !levelUpChoices.length || !levelupOverlay || !levelupChoicesEl || !player) return;
    joystick = null;
    setJoystickVisual(false);
    levelupChoicesEl.innerHTML = "";
    levelUpChoices.forEach((opt, idx) => {
      const nextLv = (player[opt.lvKey] || 0) + 1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn flex items-center justify-between gap-2.5";
      btn.innerHTML = `
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center text-lg sm:text-2xl shrink-0">${opt.icon}</span>
          <span class="text-sm sm:text-lg font-black text-amber-300 truncate">[${idx + 1}] ${opt.title}</span>
        </div>
        <span class="text-sm sm:text-lg font-black text-sky-300 shrink-0 tabular-nums">${nextLv}/${MAX_LV}</span>
      `;
      btn.addEventListener("click", () => applyChoice(idx));
      levelupChoicesEl.appendChild(btn);
    });
    levelupOverlay.classList.remove("hidden");
  }

  function openLevelUpChoices() {
    const available = UPGRADES.filter((u) => (player[u.lvKey] || 0) < MAX_LV);
    if (!available.length) {
      levelUpChoices = null;
      levelupOverlay?.classList.add("hidden");
      syncHud();
      return;
    }

    const pool = [...available].sort(() => Math.random() - 0.5);
    levelUpChoices = pool.slice(0, Math.min(3, pool.length));
    renderLevelUpOverlay();
  }

  function applyChoice(idx) {
    if (!levelUpChoices || !levelUpChoices[idx]) return;
    const opt = levelUpChoices[idx];
    if ((player[opt.lvKey] || 0) < MAX_LV) {
      player[opt.lvKey] += 1;
      opt.apply(player);
    }
    levelUpChoices = null;
    levelupOverlay?.classList.add("hidden");
    syncHud();
    persistNow();
  }

  function openSurvivorResultModal() {
    const sec = Math.floor(elapsed);
    const emoji = document.getElementById("result-emoji");
    const title = document.getElementById("result-title");
    const subtitle = document.getElementById("result-subtitle");
    const box = document.getElementById("result-extra-box");
    if (emoji) emoji.textContent = "💀";
    if (title) title.textContent = "게임 오버";
    if (subtitle) subtitle.textContent = `${sec}초 동안 생존했습니다.`;
    if (box) {
      box.classList.remove("hidden");
      box.innerHTML = `<div class="text-xs text-zinc-400 mb-1">최종 달성</div><div class="text-xl font-black text-amber-400">Lv.${player.lv} · 처치 ${kills}</div>`;
    }
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT("res-lbl1", "생존시간"); setT("res-col1", `${sec}s`);
    setT("res-lbl2", "처치수"); setT("res-col2", `${kills}`);
    setT("res-lbl3", "레벨"); setT("res-col3", `Lv.${player.lv}`);
    const nextBtn = document.getElementById("btn-modal-next");
    if (nextBtn) {
      nextBtn.textContent = "다시 시작";
      nextBtn.onclick = () => resetRun();
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function recordSurvivorOutcome() {
    if (recordedThisRun) return;
    recordedThisRun = true;
    await hub.insertRecordToSupabase?.({
      game_type: "survivor",
      mode: "survival",
      target_word: `kills:${kills}|lv:${player.lv}`,
      attempts: kills,
      is_win: false,
      clear_seconds: Math.floor(elapsed)
    });
  }

  function spawnEnemy() {
    const w = canvas.width || 600;
    const h = canvas.height || 400;
    const edge = Math.floor(Math.random() * 4);
    const pos = [
      { x: Math.random() * w, y: -16 },
      { x: Math.random() * w, y: h + 16 },
      { x: -16, y: Math.random() * h },
      { x: w + 16, y: Math.random() * h }
    ][edge];
    const isTank = elapsed > 20 && Math.random() < Math.min(0.28, (elapsed - 20) * 0.004);
    const hp = (isTank ? 75 : 26) * Math.pow(1.03, elapsed / 14);
    enemies.push({
      id: ++enemySeq,
      x: pos.x, y: pos.y,
      r: isTank ? 15 : 10.5,
      hp, maxHp: hp,
      speed: (isTank ? 44 : 62) + elapsed * 0.75,
      contactDmg: (isTank ? 20 : 12) + Math.floor(elapsed / 25) * 3,
      isTank,
      flash: 0,
      orbitCd: 0
    });
  }

  function fireVolley(baseAng) {
    const count = Math.max(1, player.projectiles);
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (Math.PI * 2 * i) / count;
      bullets.push({
        x: player.x, y: player.y,
        vx: Math.cos(ang) * 480, vy: Math.sin(ang) * 480,
        pierceLeft: Math.max(0, player.pierce),
        hitIds: new Set(),
        life: 1.4
      });
    }
  }

  function triggerSplash(x, y, originEnemy) {
    if (player.splashLv <= 0) return;
    const r = player.splashRadius;
    const dmg = Math.round(player.dmg * (0.55 + player.splashLv * 0.25));
    explosions.push({ x, y, r, life: 0.25, maxLife: 0.25 });
    for (const e of enemies) {
      if (e !== originEnemy && e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= r + e.r) {
        e.hp -= dmg;
        e.flash = 0.1;
        addPopup(e.x, e.y - 10, `💥${dmg}`, "#fb923c");
      }
    }
  }

  function damagePlayer(amount) {
    if (player.invuln > 0 || finished) return;
    player.hp -= amount;
    player.invuln = 0.55;
    player.flash = 0.42;
    player.hitAnim = 0.24;
    shakeTimer = 0.18;
    addPopup(player.x, player.y - 18, `-${Math.ceil(amount)}`, "#f43f5e");
  }

  function update(dt) {
    if (!player || finished || levelUpChoices) return;

    elapsed += dt;
    orbitAngle += dt * 3.5;
    if (player.hp > 0 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + HP_REGEN_PER_SEC * dt);
    }
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if (player.flash > 0) player.flash = Math.max(0, player.flash - dt);
    if (player.hitAnim > 0) player.hitAnim = Math.max(0, player.hitAnim - dt);

    const w = canvas.width || 600;
    const h = canvas.height || 400;

    let mx = 0, my = 0;
    if (keys.has("w") || keys.has("arrowup")) my -= 1;
    if (keys.has("s") || keys.has("arrowdown")) my += 1;
    if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
    if (keys.has("d") || keys.has("arrowright")) mx += 1;

    if (mx || my) {
      const len = Math.hypot(mx, my);
      player.x += (mx / len) * player.speed * dt;
      player.y += (my / len) * player.speed * dt;
    } else if (joystick && (joystick.vx || joystick.vy)) {
      player.x += joystick.vx * player.speed * dt;
      player.y += joystick.vy * player.speed * dt;
    }
    player.x = Math.max(player.r, Math.min(w - player.r, player.x));
    player.y = Math.max(player.r, Math.min(h - player.r, player.y));

    spawnCd -= dt;
    if (spawnCd <= 0) {
      spawnEnemy();
      spawnCd = Math.max(0.16, 1.2 - elapsed * 0.014);
    }

    player.fireCd -= dt;
    if (player.fireCd <= 0 && enemies.length && burstRemaining === 0) {
      const nearest = enemies.reduce((best, e) =>
        Math.hypot(e.x - player.x, e.y - player.y) < Math.hypot(best.x - player.x, best.y - player.y) ? e : best
      );
      aimAngle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
      burstRemaining = Math.max(1, player.burstCount);
      burstGapTimer = 0;
      player.fireCd = 1 / Math.max(0.4, player.fireRate);
    }

    if (burstRemaining > 0) {
      burstGapTimer -= dt;
      if (burstGapTimer <= 0) {
        fireVolley(aimAngle);
        burstRemaining -= 1;
        burstGapTimer = player.burstInterval;
      }
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      let removeBullet = b.life <= 0 || b.x < -30 || b.x > w + 30 || b.y < -30 || b.y > h + 30;
      for (let j = 0; j < enemies.length && !removeBullet; j++) {
        const e = enemies[j];
        if (e.hp <= 0 || b.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6.5) {
          b.hitIds.add(e.id);
          const dmg = Math.round(player.dmg);
          e.hp -= dmg;
          e.flash = 0.08;
          addPopup(e.x, e.y - 8, `${dmg}`, COLORS.bullet);
          triggerSplash(b.x, b.y, e);
          b.pierceLeft -= 1;
          if (b.pierceLeft < 0) removeBullet = true;
        }
      }
      if (removeBullet) bullets.splice(i, 1);
    }

    const orbitRadius = 48;
    const orbitPositions = [];
    for (let i = 0; i < player.orbitCount; i++) {
      const a = orbitAngle + (Math.PI * 2 * i) / player.orbitCount;
      orbitPositions.push({ x: player.x + Math.cos(a) * orbitRadius, y: player.y + Math.sin(a) * orbitRadius });
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
      if (e.orbitCd > 0) e.orbitCd = Math.max(0, e.orbitCd - dt);

      const ang = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += Math.cos(ang) * e.speed * dt;
      e.y += Math.sin(ang) * e.speed * dt;

      if (e.orbitCd <= 0) {
        for (const op of orbitPositions) {
          if (Math.hypot(e.x - op.x, e.y - op.y) < e.r + 10) {
            const oDmg = Math.max(1, Math.round(player.dmg * 0.85));
            e.hp -= oDmg;
            e.flash = 0.1;
            e.orbitCd = ORBIT_HIT_CD;
            addPopup(e.x, e.y - 10, `🛰️${oDmg}`, COLORS.orbit);
            break;
          }
        }
      }

      if (Math.hypot(e.x - player.x, e.y - player.y) < e.r + player.r) {
        damagePlayer(e.contactDmg);
      }

      if (e.hp <= 0) {
        gems.push({ x: e.x, y: e.y, val: e.isTank ? 3 : 1 });
        enemies.splice(i, 1);
        kills += 1;
        if (player.leechRatio > 0) {
          player.hp = Math.min(player.maxHp, player.hp + player.maxHp * player.leechRatio);
        }
        persistNow();
      }
    }

    for (let i = gems.length - 1; i >= 0; i--) {
      const g = gems[i];
      const dist = Math.hypot(player.x - g.x, player.y - g.y);
      if (dist < player.magnetRadius) {
        const pull = Math.max(200, (player.magnetRadius - dist) * 6);
        g.x += ((player.x - g.x) / Math.max(1, dist)) * pull * dt;
        g.y += ((player.y - g.y) / Math.max(1, dist)) * pull * dt;
      }
      if (dist < player.r + 9) {
        player.xp += g.val;
        gems.splice(i, 1);
        if (player.xp >= player.xpNeed) {
          player.lv += 1;
          player.xp = 0;
          player.xpNeed = Math.round(player.xpNeed * 1.25 + 3);
          openLevelUpChoices();
          persistNow();
          break;
        }
      }
    }

    for (let i = explosions.length - 1; i >= 0; i--) {
      explosions[i].life -= dt;
      if (explosions[i].life <= 0) explosions.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 28 * dt;
      popups[i].life -= dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    if (player.hp <= 0 && !finished) {
      finished = true;
      joystick = null;
      setJoystickVisual(false);
      if (gameoverSummaryEl) {
        gameoverSummaryEl.textContent = `생존 ${elapsed.toFixed(1)}초 · 처치 ${kills} · Lv.${player.lv}`;
      }
      gameoverOverlay?.classList.remove("hidden");
      persistNow();
      recordSurvivorOutcome().then(() => openSurvivorResultModal());
    }
    syncHud();
  }

  function draw() {
    if (!ctx || !canvas || !player) return;
    const w = canvas.width || 600;
    const h = canvas.height || 400;
    ctx.save();
    ctx.clearRect(0, 0, w, h);

    if (shakeTimer > 0) {
      const mag = shakeTimer * 24;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    ctx.fillStyle = "#0b101b";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(148,163,184,0.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    for (const g of gems) {
      ctx.fillStyle = g.val > 1 ? COLORS.gemRare : COLORS.gem;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.val > 1 ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    }

    for (const ex of explosions) {
      const ratio = Math.max(0, ex.life / ex.maxLife);
      ctx.beginPath(); ctx.arc(ex.x, ex.y, ex.r * (1.15 - ratio * 0.35), 0, Math.PI * 2);
      ctx.fillStyle = COLORS.explosionFill; ctx.fill();
      ctx.strokeStyle = COLORS.explosionStroke; ctx.lineWidth = 2; ctx.stroke();
    }

    const blinkHide = player.flash > 0 && Math.floor(player.flash * 26) % 2 === 0;
    if (!blinkHide) {
      ctx.save();
      ctx.translate(player.x, player.y);
      const squash = player.hitAnim > 0 ? 1 + Math.sin((player.hitAnim / 0.24) * Math.PI) * 0.25 : 1;
      ctx.scale(squash, 2 - squash);
      ctx.beginPath(); ctx.arc(0, 0, player.r, 0, Math.PI * 2);
      ctx.fillStyle = player.flash > 0 ? COLORS.playerFlash : COLORS.player; ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = player.flash > 0 ? COLORS.playerFlashStroke : "#86efac"; ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < player.orbitCount; i++) {
      const a = orbitAngle + (Math.PI * 2 * i) / player.orbitCount;
      const ox = player.x + Math.cos(a) * 48;
      const oy = player.y + Math.sin(a) * 48;
      ctx.beginPath(); ctx.arc(ox, oy, 8, 0, Math.PI * 2); ctx.fillStyle = COLORS.orbit; ctx.fill();
    }

    for (const e of enemies) {
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fillStyle = e.flash > 0 ? "#ffffff" : (e.isTank ? COLORS.tank : COLORS.enemy); ctx.fill();
    }

    ctx.fillStyle = COLORS.bullet;
    for (const b of bullets) {
      ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    ctx.font = "900 12px sans-serif";
    ctx.textAlign = "center";
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, p.life / 0.6);
      ctx.fillStyle = "#000"; ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function updateJoystickFromClient(clientX, clientY) {
    if (!joystick) return;
    const dx = clientX - joystick.originClientX;
    const dy = clientY - joystick.originClientY;
    const dist = Math.hypot(dx, dy);
    if (dist < JOY_DEADZONE) {
      joystick.vx = 0;
      joystick.vy = 0;
      setJoystickVisual(true, joystick.originClientX, joystick.originClientY, 0, 0);
      return;
    }
    const clamped = Math.min(JOY_MAX_RADIUS, dist);
    const nx = dx / dist;
    const ny = dy / dist;
    const power = Math.min(1, (dist - JOY_DEADZONE) / (JOY_MAX_RADIUS - JOY_DEADZONE));
    joystick.vx = nx * power;
    joystick.vy = ny * power;
    setJoystickVisual(true, joystick.originClientX, joystick.originClientY, nx * clamped, ny * clamped);
  }

  if (canvas) {
    (viewSurvivor || canvas).addEventListener("pointerdown", (e) => {
      if (finished || levelUpChoices) return;
      if (e.target.closest("button, a, input, [role='dialog'], #levelup-overlay, #gameover-overlay")) return;
      joystick = {
        pointerId: e.pointerId,
        originClientX: e.clientX,
        originClientY: e.clientY,
        vx: 0,
        vy: 0
      };
      setJoystickVisual(true, e.clientX, e.clientY, 0, 0);
    });

    window.addEventListener("pointermove", (e) => {
      if (!joystick || e.pointerId !== joystick.pointerId) return;
      updateJoystickFromClient(e.clientX, e.clientY);
    });

    const releaseJoystick = (e) => {
      if (!joystick || (e && e.pointerId !== joystick.pointerId)) return;
      joystick = null;
      setJoystickVisual(false);
    };
    window.addEventListener("pointerup", releaseJoystick);
    window.addEventListener("pointercancel", releaseJoystick);

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (levelUpChoices && ["1", "2", "3"].includes(k)) applyChoice(Number(k) - 1);
    });
    window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

    document.getElementById("btn-new-game")?.addEventListener("click", () => {
      if (hub.runWithForfeitGuard && !finished && (elapsed || 0) > 0) {
        hub.runWithForfeitGuard(
          async () => resetRun(),
          `서바이버에서 <strong>${Math.floor(elapsed)}초</strong> 생존(처치 ${kills}, Lv.${player?.lv || 1})했습니다. 새 게임을 시작하면 현재 상태로 결과가 저장되고 초기화됩니다.`
        );
        return;
      }
      resetRun();
    });
    document.getElementById("btn-restart")?.addEventListener("click", resetRun);
    document.getElementById("btn-gameover-retry")?.addEventListener("click", resetRun);

    document.addEventListener("visibilitychange", () => { if (document.hidden) persistNow(); });
    window.addEventListener("pagehide", persistNow);
    window.addEventListener("beforeunload", persistNow);
  }

  function applySavedState(saved) {
    if (!saved || typeof saved !== "object" || !saved.player) return;
    const w = canvas?.width || 600;
    const h = canvas?.height || 400;
    player = {
      x: w / 2, y: h / 2, r: 12,
      speed: 225, hp: 120, maxHp: 120,
      dmg: 30, fireCd: 0, fireRate: 1.5,
      burstCount: 1, burstInterval: 0.08,
      projectiles: 1, pierce: 0,
      splashRadius: 38, orbitCount: 0,
      magnetRadius: 115, leechRatio: 0,
      dmgLv: 0, projLv: 0, burstLv: 0, rateLv: 0, pierceLv: 0,
      splashLv: 0, orbitLv: 0, magnetLv: 0, leechLv: 0, speedLv: 0,
      xp: 0, xpNeed: 4, lv: 1,
      invuln: 0, flash: 0, hitAnim: 0,
      ...saved.player
    };

    enemies = Array.isArray(saved.enemies)
      ? saved.enemies.map((e) => ({
          id: Number(e.id) || ++enemySeq,
          x: Number(e.x) || 0,
          y: Number(e.y) || 0,
          r: Number(e.r) || 10.5,
          hp: Number(e.hp) || 1,
          maxHp: Number(e.maxHp) || Number(e.hp) || 1,
          speed: Number(e.speed) || 62,
          contactDmg: Number(e.contactDmg) || 12,
          isTank: Boolean(e.isTank),
          flash: 0,
          orbitCd: Number(e.orbitCd) || 0
        }))
      : [];
    enemySeq = enemies.reduce((m, e) => Math.max(m, e.id), Number(saved.enemySeq) || 0);

    gems = Array.isArray(saved.gems)
      ? saved.gems.map((g) => ({ x: Number(g.x) || 0, y: Number(g.y) || 0, val: Number(g.val) || 1 }))
      : [];

    bullets = [];
    explosions = [];
    popups = [];
    joystick = null;
    setJoystickVisual(false);
    spawnCd = Number(saved.spawnCd) || 0.35;
    elapsed = Number(saved.elapsed) || 0;
    kills = Number(saved.kills) || 0;
    orbitAngle = Number(saved.orbitAngle) || 0;
    aimAngle = Number(saved.aimAngle) || 0;
    burstRemaining = Number(saved.burstRemaining) || 0;
    burstGapTimer = Number(saved.burstGapTimer) || 0;
    finished = Boolean(saved.finished);
    hasEntered = Boolean(saved.hasEntered) || elapsed > 0 || (Number(player.lv) || 1) > 1 || enemies.length > 0;
    recordedThisRun = Boolean(saved.recordedThisRun);

    const pendingIds = Array.isArray(saved.pendingLevelUpIds) ? saved.pendingLevelUpIds : [];
    const restoredChoices = pendingIds
      .map((id) => UPGRADE_MAP.get(id))
      .filter((u) => u && (player[u.lvKey] || 0) < MAX_LV);

    if (!finished && restoredChoices.length > 0) {
      levelUpChoices = restoredChoices;
      renderLevelUpOverlay();
    } else {
      levelUpChoices = null;
      levelupOverlay?.classList.add("hidden");
    }

    syncHud();
  }

  function updateLobbyBadge(savedOrRecords = null) {
    const badge = document.getElementById("badge-survivor");
    if (!badge) return;

    let saved = null;
    if (savedOrRecords && !Array.isArray(savedOrRecords) && typeof savedOrRecords === "object") {
      saved = savedOrRecords;
    } else if (typeof hub.getSavedGameByType === "function") {
      saved = hub.getSavedGameByType("survivor");
    }

    const src = saved || (hasEntered ? buildSnapshot() : null);
    if (!src) {
      badge.textContent = "새 판";
      badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      return;
    }

    const lv = Math.max(1, Number(src.player?.lv ?? src.lv) || 1);
    const sec = Math.max(0, Math.round(Number(src.elapsed) || 0));
    const enemyCnt = Array.isArray(src.enemies) ? src.enemies.length : 0;
    const inProgress = Boolean(src.hasEntered) || sec > 0 || lv > 1 || enemyCnt > 0;

    if (!inProgress) {
      badge.textContent = "새 판";
      badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      return;
    }

    badge.textContent = src.finished ? `최고 ${sec}s` : `진행 중 (Lv.${lv})`;
    badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold mb-1.5";
  }

  hub.registerGame?.("survivor", {
    onUserDataLoaded(ctx) {
      if (ctx?.savedGame) applySavedState(ctx.savedGame);
      updateLobbyBadge(ctx?.savedGame);
    },
    applySavedState,
    getSnapshot: buildSnapshot,
    updateLobbyBadge,
    renderAll() {
      if (!canvas) {
        updateLobbyBadge();
        return;
      }
      if (!player) resetRun();
      else {
        if (levelUpChoices?.length) renderLevelUpOverlay();
        syncHud();
      }
      if (!started) {
        started = true;
        lastTime = performance.now();
        const tick = (now) => {
          const dt = Math.min(0.05, (now - lastTime) / 1000);
          lastTime = now;
          update(dt);
          draw();
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    },
    needsForfeit: () => !finished && (elapsed || 0) > 0,
    getForfeitMessage(actionLabel) {
      return `서바이버에서 <strong>${Math.floor(elapsed)}초</strong> 생존했습니다. ${actionLabel}하면 현재 상태로 결과가 저장되고 새 게임이 시작됩니다.`;
    },
    async onForfeitConfirmed() {
      finished = true;
      persistNow();
      await recordSurvivorOutcome();
    },
    async startNewGame() {
      resetRun();
    },
    getHelpContent: () => ({
      title: "서바이버 규칙",
      html: "<p>WASD/방향키 또는 화면 어디서든 드래그하는 가상 조이스틱으로 이동하며 자동 사격합니다. 레벨업 시 1/2/3으로 10종 업그레이드(각 4단계)를 선택하세요.</p>"
    })
  });
})();
