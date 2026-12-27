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

  const UPGRADES = [
    {
      id: "burst_count",
      title: "투사체 연사 +1",
      desc: "같은 쿨타임 안에서 따당- 하고 연속 발사 횟수 +1.",
      apply: (p) => { p.burstCount += 1; }
    },
    {
      id: "multi_way",
      title: "투사체 수 +1",
      desc: "사방 균등 분배 (2발 180°, 3발 120°, N발 360°/N).",
      apply: (p) => { p.projectiles += 1; }
    },
    {
      id: "fire_rate",
      title: "연사 속도 +20%",
      desc: "발사 쿨타임이 20% 빨라집니다.",
      apply: (p) => { p.fireRate *= 1.2; }
    },
    {
      id: "pierce",
      title: "투사체 관통 +1",
      desc: "탄환이 적을 뚫고 추가 대상에게 적중합니다.",
      apply: (p) => { p.pierce += 1; }
    },
    {
      id: "splash",
      title: "스플래시 폭발 강화",
      desc: "적중 시 범위 폭발 피해와 반경이 커집니다.",
      apply: (p) => { p.splashLv += 1; p.splashRadius += 16; }
    },
    {
      id: "orbit_shield",
      title: "궤도 방어막 +1",
      desc: "주변을 공전하는 실드 코어를 추가합니다.",
      apply: (p) => { p.orbitCount = Math.min(6, p.orbitCount + 1); }
    },
    {
      id: "magnet",
      title: "자석 코어 확장",
      desc: "경험치 코어 흡입 범위 +40%, 공격력 +12%.",
      apply: (p) => { p.magnetRadius *= 1.4; p.dmg *= 1.12; }
    },
    {
      id: "leech_lite",
      title: "미약한 흡혈",
      desc: "처치 시 최대HP의 0.8% 회복 (과도한 유지력 방지).",
      apply: (p) => { p.leechRatio = Math.min(0.032, p.leechRatio + 0.008); }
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
      speed: 215, hp: 100, maxHp: 100,
      dmg: 22, fireCd: 0, fireRate: 1.6,
      burstCount: 1, burstInterval: 0.09,
      projectiles: 1, pierce: 0,
      splashLv: 0, splashRadius: 34,
      orbitCount: 0, magnetRadius: 95, leechRatio: 0,
      xp: 0, xpNeed: 6, lv: 1,
      invuln: 0, flash: 0, hitAnim: 0
    };
    enemies = [];
    bullets = [];
    explosions = [];
    gems = [];
    popups = [];
    spawnCd = 0.25;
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
      `사방 ${player.projectiles}발 · 연사 ${player.burstCount}회 · 속도 ${player.fireRate.toFixed(1)}/s · 관통 ${player.pierce} · 폭발 Lv.${player.splashLv}`
    );
    setT("xp-summary", `XP ${player.xp} / ${player.xpNeed}`);
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 0.6 });
  }

  function openLevelUpChoices() {
    const pool = [...UPGRADES].sort(() => Math.random() - 0.5);
    levelUpChoices = pool.slice(0, 3);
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
    const isTank = Math.random() < Math.min(0.35, elapsed * 0.005);
    const hp = (isTank ? 95 : 34) + elapsed * (isTank ? 3.2 : 1.5);
    enemies.push({
      x: pos.x, y: pos.y,
      r: isTank ? 16 : 11,
      hp, maxHp: hp,
      speed: (isTank ? 46 : 68) + Math.min(68, elapsed * 0.85),
      contactDmg: isTank ? 24 : 14,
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
        vx: Math.cos(ang) * 460, vy: Math.sin(ang) * 460,
        pierceLeft: player.pierce,
        hitIds: new Set(),
        life: 1.35
      });
    }
  }

  function triggerSplash(x, y, originEnemy) {
    if (player.splashLv <= 0) return;
    const r = player.splashRadius;
    const dmg = Math.round(player.dmg * (0.45 + player.splashLv * 0.22));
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
    orbitAngle += dt * 3.2;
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
      spawnCd = Math.max(0.22, 1.05 - elapsed * 0.014);
    }

    // 쿨타임마다 버스트 시작, 남은 연사는 짧은 간격으로 연속 발사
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
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6) {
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

    const orbitRadius = 46;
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
        if (Math.hypot(e.x - op.x, e.y - op.y) < e.r + 9) {
          e.hp -= player.dmg * 1.6 * dt;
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
        const pull = Math.max(180, (player.magnetRadius - dist) * 5.5);
        g.x += ((player.x - g.x) / Math.max(1, dist)) * pull * dt;
        g.y += ((player.y - g.y) / Math.max(1, dist)) * pull * dt;
      }
      if (dist < player.r + 8) {
        player.xp += g.val;
        gems.splice(i, 1);
        if (player.xp >= player.xpNeed) {
          player.lv += 1;
          player.xp -= player.xpNeed;
          player.xpNeed = Math.round(player.xpNeed * 1.35 + 3);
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
      const ox = player.x + Math.cos(a) * 46;
      const oy = player.y + Math.sin(a) * 46;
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
      html: "<p>WASD/방향키 또는 터치로 이동하며 자동 사격합니다. 레벨업 시 1/2/3으로 사방 탄환·연사 횟수·연사 속도·관통·폭발·궤도 방어막을 강화하세요.</p>"
    })
  });
})();
