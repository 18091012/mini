(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const canvas = document.getElementById("survivor-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const levelupOverlay = document.getElementById("levelup-overlay");
  const levelupChoicesEl = document.getElementById("levelup-choices");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const gameoverSummaryEl = document.getElementById("gameover-summary");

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

  const CAPS = {
    burstCount: 4,
    projectiles: 8,
    fireRate: 5.5,
    pierce: 4,
    splashLv: 5,
    orbitCount: 4,
    dmg: 140,
    magnetLv: 6,
    leechRatio: 0.032
  };

  const UPGRADES = [
    {
      id: "burst_count",
      title: "투사체 연사 +1",
      desc: "같은 쿨타임 안에서 따당- 하고 연속 발사 횟수 +1.",
      isAvailable: (p) => p.burstCount < CAPS.burstCount,
      apply: (p) => { p.burstCount = Math.min(CAPS.burstCount, p.burstCount + 1); }
    },
    {
      id: "multi_way",
      title: "투사체 수 +1",
      desc: "사방 균등 분배 (2발 180°, 3발 120°, N발 360°/N).",
      isAvailable: (p) => p.projectiles < CAPS.projectiles,
      apply: (p) => { p.projectiles = Math.min(CAPS.projectiles, p.projectiles + 1); }
    },
    {
      id: "fire_rate",
      title: "연사 속도 +0.50/s",
      desc: "초당 발사 횟수가 단리로 0.50 증가합니다.",
      isAvailable: (p) => p.fireRate < CAPS.fireRate,
      apply: (p) => { p.fireRate = Math.min(CAPS.fireRate, Number((p.fireRate + 0.5).toFixed(2))); }
    },
    {
      id: "pierce",
      title: "투사체 관통 +1",
      desc: "탄환이 적을 뚫고 추가 대상에게 적중합니다.",
      isAvailable: (p) => p.pierce < CAPS.pierce,
      apply: (p) => { p.pierce = Math.min(CAPS.pierce, p.pierce + 1); }
    },
    {
      id: "splash",
      title: "스플래시 폭발 강화",
      desc: "적중 시 범위 폭발 피해와 반경이 증가합니다.",
      isAvailable: (p) => p.splashLv < CAPS.splashLv,
      apply: (p) => {
        p.splashLv = Math.min(CAPS.splashLv, p.splashLv + 1);
        p.splashRadius += 18;
      }
    },
    {
      id: "orbit_shield",
      title: "궤도 방어막 +1",
      desc: "주변을 공전하는 실드 코어를 추가합니다.",
      isAvailable: (p) => p.orbitCount < CAPS.orbitCount,
      apply: (p) => { p.orbitCount = Math.min(CAPS.orbitCount, p.orbitCount + 1); }
    },
    {
      id: "magnet",
      title: "자석 코어 +35",
      desc: "경험치 코어 흡입 범위를 단리로 35 늘립니다.",
      isAvailable: (p) => p.magnetLv < CAPS.magnetLv,
      apply: (p) => {
        p.magnetLv = Math.min(CAPS.magnetLv, p.magnetLv + 1);
        p.magnetRadius += 35;
      }
    },
    {
      id: "power_flat",
      title: "탄환 위력 +6",
      desc: "기본 공격력이 단리로 6 증가합니다.",
      isAvailable: (p) => p.dmg < CAPS.dmg,
      apply: (p) => { p.dmg = Math.min(CAPS.dmg, p.dmg + 6); }
    },
    {
      id: "leech_lite",
      title: "미약한 흡혈 +0.8%",
      desc: "처치 시 최대HP의 0.8% 회복 (상한 3.2%).",
      isAvailable: (p) => p.leechRatio < CAPS.leechRatio,
      apply: (p) => { p.leechRatio = Math.min(CAPS.leechRatio, Number((p.leechRatio + 0.008).toFixed(3))); }
    }
  ];

  const keys = new Set();
  let pointerTarget = null;
  let player, enemies, bullets, explosions, gems, popups;
  let spawnCd, elapsed, kills, levelUpChoices, finished, recordedThisRun, started, lastTime;
  let shakeTimer = 0, orbitAngle = 0, aimAngle = 0;
  let burstRemaining = 0, burstGapTimer = 0;

  function resetRun() {
    const w = canvas.width || 600;
    const h = canvas.height || 400;
    player = {
      x: w / 2, y: h / 2, r: 12,
      speed: 225, hp: 120, maxHp: 120,
      dmg: 30, fireCd: 0, fireRate: 1.5,
      burstCount: 1, burstInterval: 0.08,
      projectiles: 1, pierce: 1,
      splashLv: 0, splashRadius: 38,
      orbitCount: 0, magnetLv: 0, magnetRadius: 115, leechRatio: 0,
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
    shakeTimer = 0;
    orbitAngle = 0;
    aimAngle = 0;
    burstRemaining = 0;
    burstGapTimer = 0;
    levelUpChoices = null;
    finished = false;
    recordedThisRun = false;
    pointerTarget = null;
    levelupOverlay?.classList.add("hidden");
    gameoverOverlay?.classList.add("hidden");
    syncHud();
  }

  function syncHud() {
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT("hud-hp", Math.max(0, Math.ceil(player.hp)));
    setT("hud-lv", player.lv);
    setT("hud-kills", kills);
    setT("hud-time", `${elapsed.toFixed(1)}s`);
    setT(
      "build-summary",
      `공격력 ${player.dmg}/${CAPS.dmg} · 사방 ${player.projectiles}/${CAPS.projectiles} · 연사 ${player.burstCount}/${CAPS.burstCount} · 속도 ${player.fireRate.toFixed(2)}/s · 관통 ${player.pierce}/${CAPS.pierce} · 폭발 ${player.splashLv}/${CAPS.splashLv} · 궤도 ${player.orbitCount}/${CAPS.orbitCount} · 자석 ${player.magnetLv}/${CAPS.magnetLv} · 흡혈 ${(player.leechRatio * 100).toFixed(1)}%/${(CAPS.leechRatio * 100).toFixed(1)}%`
    );
    setT("xp-summary", `XP ${player.xp} / ${player.xpNeed}`);
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 0.6 });
  }

  function openLevelUpChoices() {
    const available = UPGRADES.filter((u) => u.isAvailable(player));
    if (!available.length) {
      levelUpChoices = null;
      levelupOverlay?.classList.add("hidden");
      syncHud();
      return;
    }

    const pool = [...available].sort(() => Math.random() - 0.5);
    levelUpChoices = pool.slice(0, Math.min(3, pool.length));
    if (!levelupOverlay || !levelupChoicesEl) return;

    levelupChoicesEl.innerHTML = "";
    levelUpChoices.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.innerHTML = `<div class="text-xs font-black text-amber-300">[${idx + 1}] ${opt.title}</div><div class="text-[11px] text-zinc-300 mt-0.5">${opt.desc}</div>`;
      btn.addEventListener("click", () => applyChoice(idx));
      levelupChoicesEl.appendChild(btn);
    });
    levelupOverlay.classList.remove("hidden");
  }

  function applyChoice(idx) {
    if (!levelUpChoices || !levelUpChoices[idx]) return;
    levelUpChoices[idx].apply(player);
    levelUpChoices = null;
    levelupOverlay?.classList.add("hidden");
    syncHud();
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
      x: pos.x, y: pos.y,
      r: isTank ? 15 : 10.5,
      hp, maxHp: hp,
      speed: (isTank ? 44 : 62) + elapsed * 0.75,
      contactDmg: (isTank ? 20 : 12) + Math.floor(elapsed / 25) * 3,
      isTank,
      flash: 0
    });
  }

  function fireVolley(baseAng) {
    const count = Math.max(1, player.projectiles);
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (Math.PI * 2 * i) / count;
      bullets.push({
        x: player.x, y: player.y,
        vx: Math.cos(ang) * 480, vy: Math.sin(ang) * 480,
        pierceLeft: player.pierce,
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
    if (finished || levelUpChoices) return;

    elapsed += dt;
    orbitAngle += dt * 3.5;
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
    } else if (pointerTarget) {
      const dx = pointerTarget.x - player.x;
      const dy = pointerTarget.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        player.x += (dx / dist) * player.speed * dt;
        player.y += (dy / dist) * player.speed * dt;
      }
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
        if (e.hp <= 0 || b.hitIds.has(j)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6.5) {
          b.hitIds.add(j);
          const dmg = Math.round(player.dmg);
          e.hp -= dmg;
          e.flash = 0.08;
          addPopup(e.x, e.y - 8, `${dmg}`, COLORS.bullet);
          triggerSplash(b.x, b.y, e);
          if (b.pierceLeft > 0) b.pierceLeft -= 1;
          else removeBullet = true;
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

      const ang = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += Math.cos(ang) * e.speed * dt;
      e.y += Math.sin(ang) * e.speed * dt;

      for (const op of orbitPositions) {
        if (Math.hypot(e.x - op.x, e.y - op.y) < e.r + 10) {
          e.hp -= player.dmg * 2.2 * dt;
          e.flash = 0.06;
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
      if (gameoverSummaryEl) {
        gameoverSummaryEl.textContent = `생존 ${elapsed.toFixed(1)}초 · 처치 ${kills} · Lv.${player.lv}`;
      }
      gameoverOverlay?.classList.remove("hidden");
      if (!recordedThisRun) {
        recordedThisRun = true;
        hub.insertRecordToSupabase?.({
          game_type: "survivor",
          mode: "survival",
          target_word: `kills:${kills}|lv:${player.lv}`,
          attempts: kills,
          is_win: false,
          clear_seconds: Math.floor(elapsed)
        });
      }
    }
    syncHud();
  }

  function draw() {
    const w = canvas.width || 600;
    const h = canvas.height || 400;
    ctx.save();
    ctx.clearRect(0, 0, w, h);

    if (shakeTimer > 0) {
      const mag = shakeTimer * 24;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    for (const g of gems) {
      ctx.fillStyle = g.val > 1 ? COLORS.gemRare : COLORS.gem;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.val > 1 ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const ex of explosions) {
      const ratio = Math.max(0, ex.life / ex.maxLife);
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ex.r * (1.15 - ratio * 0.35), 0, Math.PI * 2);
      ctx.fillStyle = COLORS.explosionFill;
      ctx.fill();
      ctx.strokeStyle = COLORS.explosionStroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const blinkHide = player.flash > 0 && Math.floor(player.flash * 26) % 2 === 0;
    if (!blinkHide) {
      ctx.save();
      ctx.translate(player.x, player.y);
      const squash = player.hitAnim > 0 ? 1 + Math.sin((player.hitAnim / 0.24) * Math.PI) * 0.25 : 1;
      ctx.scale(squash, 2 - squash);
      ctx.beginPath();
      ctx.arc(0, 0, player.r, 0, Math.PI * 2);
      ctx.fillStyle = player.flash > 0 ? COLORS.playerFlash : COLORS.player;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = player.flash > 0 ? COLORS.playerFlashStroke : "#86efac";
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < player.orbitCount; i++) {
      const a = orbitAngle + (Math.PI * 2 * i) / player.orbitCount;
      const ox = player.x + Math.cos(a) * 48;
      const oy = player.y + Math.sin(a) * 48;
      ctx.beginPath();
      ctx.arc(ox, oy, 8, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.orbit;
      ctx.fill();
    }

    for (const e of enemies) {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fillStyle = e.flash > 0 ? "#ffffff" : (e.isTank ? COLORS.tank : COLORS.enemy);
      ctx.fill();
    }

    ctx.fillStyle = COLORS.bullet;
    for (const b of bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = "900 12px sans-serif";
    ctx.textAlign = "center";
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, p.life / 0.6);
      ctx.fillStyle = "#000";
      ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function toCanvasPos(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / Math.max(1, r.width)) * (canvas.width || 600),
      y: ((clientY - r.top) / Math.max(1, r.height)) * (canvas.height || 400)
    };
  }

  canvas.addEventListener("pointerdown", (e) => { pointerTarget = toCanvasPos(e.clientX, e.clientY); });
  canvas.addEventListener("pointermove", (e) => { if (pointerTarget) pointerTarget = toCanvasPos(e.clientX, e.clientY); });
  window.addEventListener("pointerup", () => { pointerTarget = null; });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (levelUpChoices && ["1", "2", "3"].includes(k)) applyChoice(Number(k) - 1);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

  document.getElementById("btn-restart")?.addEventListener("click", resetRun);
  document.getElementById("btn-gameover-retry")?.addEventListener("click", resetRun);

  hub.registerGame?.("survivor", {
    renderAll() {
      if (!started) {
        started = true;
        resetRun();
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
    needsForfeit: () => !finished,
    getHelpContent: () => ({
      title: "코어 서바이버 규칙",
      html: "<p>WASD/방향키 또는 터치로 이동하며 자동 사격합니다. 레벨업 시 1/2/3으로 사방 탄환·연사 횟수·연사 속도·관통·폭발·궤도 방어막·자석·흡혈을 강화하세요.</p>"
    })
  });
})();
