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

  const UPGRADES = [
    { id: "bolt", title: "독침 강화", desc: "공격력 +10, 투사체 쿨감 6%", apply: (p) => { p.atk += 10; p.fireInterval = Math.max(0.16, p.fireInterval * 0.94); } },
    { id: "chain", title: "스태틱 연쇄 번개", desc: "10타마다 주변 적 연쇄 번개 (+1레벨)", apply: (p) => { p.chainLv += 1; } },
    { id: "zone", title: "리안드리 독 장판", desc: "적중 시 파란 장판 생성 (최대HP 1%/s)", apply: (p) => { p.zoneLv += 1; } },
    { id: "crit", title: "치명타 강화", desc: "치명률 +12%, 치명피해 +35%", apply: (p) => { p.critChance = Math.min(95, p.critChance + 12); p.critMult += 0.35; } },
    { id: "haste", title: "신속한 발걸음", desc: "이동속도 +18%, 최대HP +20 및 회복", apply: (p) => { p.speed *= 1.18; p.maxHp += 20; p.hp = Math.min(p.maxHp, p.hp + 35); } }
  ];

  const keys = new Set();
  let pointerTarget = null;
  let player, enemies, darts, zones, bolts, popups;
  let spawnCd, elapsed, kills, levelUpChoices, finished, recordedThisRun, started, lastTime;

  function resetRun() {
    const w = canvas.width || 600;
    const h = canvas.height || 400;
    player = {
      x: w / 2, y: h / 2, r: 12,
      speed: 205, hp: 100, maxHp: 100,
      atk: 20, fireCd: 0, fireInterval: 0.42,
      atkCount: 0, xp: 0, lv: 1,
      chainLv: 0, zoneLv: 0, critChance: 10, critMult: 2.0
    };
    enemies = [];
    darts = [];
    zones = [];
    bolts = [];
    popups = [];
    spawnCd = 0.2;
    elapsed = 0;
    kills = 0;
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
    setT("build-summary", `다트 Lv.${player.lv} · 연쇄번개 Lv.${player.chainLv} · 독장판 Lv.${player.zoneLv} · 치명 ${player.critChance}%`);
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 0.65 });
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
    const hp = 32 + elapsed * 1.6;
    enemies.push({ x: pos.x, y: pos.y, r: 11, hp, maxHp: hp, speed: 64 + Math.min(70, elapsed * 0.9), dot: 0 });
  }

  function triggerChainLightning(origin) {
    const count = Math.min(4, 2 + player.chainLv);
    const alive = enemies.filter((e) => e.hp > 0);
    const targets = [origin, ...alive.filter((e) => e !== origin)].slice(0, count);
    for (let i = 0; i < targets.length - 1; i++) {
      bolts.push({ a: { x: targets[i].x, y: targets[i].y }, b: { x: targets[i + 1].x, y: targets[i + 1].y }, life: 0.38 });
    }
    targets.forEach((t) => {
      const dmg = Math.round(player.atk * (0.65 + player.chainLv * 0.2));
      t.hp -= dmg;
      t.dot = Math.max(t.dot, 3.0);
      addPopup(t.x, t.y - 12, `⚡${dmg}`, "#7dd3fc");
    });
  }

  function update(dt) {
    if (finished || levelUpChoices) return;
    elapsed += dt;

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
      spawnCd = Math.max(0.24, 1.1 - elapsed * 0.014);
    }

    player.fireCd -= dt;
    if (player.fireCd <= 0 && enemies.length) {
      const nearest = enemies.reduce((best, e) =>
        Math.hypot(e.x - player.x, e.y - player.y) < Math.hypot(best.x - player.x, best.y - player.y) ? e : best
      );
      const ang = Math.atan2(nearest.y - player.y, nearest.x - player.x);
      darts.push({ x: player.x, y: player.y, vx: Math.cos(ang) * 430, vy: Math.sin(ang) * 430, life: 1.25 });
      player.fireCd = player.fireInterval;
    }

    for (let i = darts.length - 1; i >= 0; i--) {
      const d = darts[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      let hit = false;
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - d.x, e.y - d.y) < e.r + 6) {
          const isCrit = Math.random() * 100 < player.critChance;
          const dmg = Math.round(player.atk * (isCrit ? player.critMult : 1));
          e.hp -= dmg;
          addPopup(e.x, e.y - 8, `${dmg}`, isCrit ? "#ef4444" : "#f8fafc");
          player.atkCount += 1;
          if (player.chainLv > 0 && player.atkCount % 10 === 0) triggerChainLightning(e);
          if (player.zoneLv > 0) zones.push({ x: e.x, y: e.y, r: 42 + player.zoneLv * 6, life: 3.2 });
          hit = true;
          break;
        }
      }
      if (hit || d.life <= 0) darts.splice(i, 1);
    }

    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      z.life -= dt;
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - z.x, e.y - z.y) < z.r + e.r) {
          e.hp -= e.maxHp * 0.01 * dt;
        }
      }
      if (z.life <= 0) zones.splice(i, 1);
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dot > 0) {
        e.dot -= dt;
        e.hp -= e.maxHp * 0.015 * dt;
      }
      const ang = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += Math.cos(ang) * e.speed * dt;
      e.y += Math.sin(ang) * e.speed * dt;

      if (Math.hypot(e.x - player.x, e.y - player.y) < e.r + player.r) {
        player.hp -= 19 * dt;
      }
      if (e.hp <= 0) {
        enemies.splice(i, 1);
        kills += 1;
        player.xp += 1;
        if (player.xp >= player.lv * 7) {
          player.lv += 1;
          player.xp = 0;
          openLevelUpChoices();
        }
      }
    }

    for (let i = bolts.length - 1; i >= 0; i--) {
      bolts[i].life -= dt;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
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
    ctx.clearRect(0, 0, w, h);

    for (const z of zones) {
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.fill();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fillStyle = "#4ade80";
    ctx.fill();

    ctx.fillStyle = "#ef4444";
    for (const e of enemies) {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#fde047";
    for (const d of darts) ctx.fillRect(d.x - 4, d.y - 2, 8, 4);

    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 3;
    for (const b of bolts) {
      ctx.beginPath();
      ctx.moveTo(b.a.x, b.a.y);
      ctx.lineTo(b.b.x, b.b.y);
      ctx.stroke();
    }

    ctx.font = "900 12px sans-serif";
    ctx.textAlign = "center";
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, p.life / 0.65);
      ctx.fillStyle = "#000";
      ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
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
      title: "티모 서바이버 규칙",
      html: "<p>WASD/방향키 또는 터치로 이동하며 자동 공격합니다. 레벨업 시 1/2/3으로 연쇄 번개·독 장판·치명타 빌드를 강화하세요.</p>"
    })
  });
})();
