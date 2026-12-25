(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const TEEMO_URL = "/games/assets/models/티모.glb";
  const TEEMO_R_URL = "/games/assets/models/티모R.glb";
  const MODEL_BASE = "/games/assets/models/";
  const BG_IMAGE_URL = "/games/assets/bg/lane_bg.png";
  const THREE_BASE = "https://cdn.jsdelivr.net/npm/three@0.169.0";

  const TEEMO_FACE_Y = Math.PI / 2;
  const MOB_FACE_Y = -Math.PI / 2;
  const BOSS_TIME_LIMIT = 30;
  const MAX_MP = 200;
  const MAX_OFFLINE_SEC = 6 * 3600; // 최대 6시간 방치 보상
  const OFFLINE_MIN_SEC = 10;     // 10초 이상 경과 시 보상 계산

  // 업로드된 보스 36종 목록 (파일명 기준, 확장자 제외)
  const BOSS_NAMES = [
    "산타_요릭",
    "겨울_동화_나미",
    "눈싸움_대장_볼리베어",
    "승리의_리븐",
    "dj_소나_얼티밋_리믹스",
    "귀염둥이_카페_니코",
    "k_da_firestarter_카이사",
    "프레스티지_true_damage_know_my_name_에코",
    "true_damage_know_my_name_키아나",
    "true_damage_know_my_name_세나",
    "true_damage_know_my_name_야스오",
    "프레스티지_heartsteel_live_my_life_세트",
    "heartsteel_live_my_life_이즈리얼",
    "heartsteel_live_my_life_크산테",
    "heartsteel_live_my_life_케인",
    "heartsteel_live_my_life_요네",
    "프레스티지_클래식_코그모_남작",
    "악의_여단_멜",
    "고대_신_우르곳",
    "고대_신_애니비아",
    "떠오른_전설_오리아나",
    "떠오른_전설_트리스타나",
    "바다의_노래_징크스",
    "바다의_노래_소라카",
    "요정_왕국_그웬",
    "요정_왕국_룰루",
    "프레스티지_마그마_전당_잭스",
    "프레스티지_마그마_전당_베이가",
    "더욱_녹슨_블리츠크랭크",
    "더더욱_녹슨_블리츠크랭크",
    "고스족_애니_모던",
    "검은_알리스타_모던",
    "람머스_남작",
    "t1_갈리오",
    "t1_신_짜오",
    "승리의_렝가"
  ];

  // 미니언만 별도 유지, 티모 및 보스 36종은 개별 스케일(1.2 이상) 지정
  const UNIT_SCALE = {
    melee: 1.0,
    ranged: 1.0,
    siege: 1.15,
    teemoR: 1.2,
    bossDefault: 1.8
  };

  const UNIT_SCALE_BY_NAME = {
    티모: 1.2,
    산타_요릭: 1.85,
    겨울_동화_나미: 1.75,
    눈싸움_대장_볼리베어: 2.0,
    승리의_리븐: 1.8,
    dj_소나_얼티밋_리믹스: 1.75,
    귀염둥이_카페_니코: 1.7,
    k_da_firestarter_카이사: 1.75,
    프레스티지_true_damage_know_my_name_에코: 1.75,
    true_damage_know_my_name_키아나: 1.75,
    true_damage_know_my_name_세나: 1.75,
    true_damage_know_my_name_야스오: 1.8,
    프레스티지_heartsteel_live_my_life_세트: 1.9,
    heartsteel_live_my_life_이즈리얼: 1.75,
    heartsteel_live_my_life_크산테: 1.95,
    heartsteel_live_my_life_케인: 1.85,
    heartsteel_live_my_life_요네: 1.85,
    프레스티지_클래식_코그모_남작: 1.65,
    악의_여단_멜: 1.8,
    고대_신_우르곳: 2.05,
    고대_신_애니비아: 2.0,
    떠오른_전설_오리아나: 1.75,
    떠오른_전설_트리스타나: 1.25,
    바다의_노래_징크스: 1.75,
    바다의_노래_소라카: 1.75,
    요정_왕국_그웬: 1.7,
    요정_왕국_룰루: 1.2,
    프레스티지_마그마_전당_잭스: 1.85,
    프레스티지_마그마_전당_베이가: 1.25,
    더욱_녹슨_블리츠크랭크: 1.95,
    더더욱_녹슨_블리츠크랭크: 1.95,
    고스족_애니_모던: 1.6,
    검은_알리스타_모던: 2.0,
    람머스_남작: 1.85,
    t1_갈리오: 2.15,
    t1_신_짜오: 1.85,
    승리의_렝가: 1.85
  };

  const FACTION_MODELS = {
    order: {
      melee: ["melee_minion_-_order.glb"],
      ranged: ["ranged_minion_-_order.glb"],
      siege: ["siege_minion_-_order.glb"]
    },
    chaos: {
      melee: ["melee_minion_-_chaos.glb"],
      ranged: ["ranged_minion_-_chaos.glb"],
      siege: ["siege_minion_-_chaos.glb"]
    }
  };

  const Q_MULT = [1.5, 2.0, 2.5, 3.0, 3.5];
  const Q_MP = [70, 75, 80, 85, 90];
  const W_AS = [0.24, 0.32, 0.40, 0.48, 0.56];
  const E_MP_PER_SEC = [1, 2, 3, 4, 5];
  const E_DOT_MULT = [0.1, 0.2, 0.3, 0.4, 0.5];
  const R_CD = [35, 30, 25];
  const R_MP = [75, 55, 35];
  const R_MULT = [1.5, 2.0, 2.5, 3.0, 3.5];
  const R_DOT_MULT = [0.1, 0.2, 0.3, 0.4, 0.5];

  const CYCLE_GROUPS = [
    ["melee", "melee", "melee", "ranged", "ranged", "ranged"],
    ["melee", "melee", "melee", "ranged", "ranged", "ranged"],
    ["melee", "melee", "melee", "ranged", "ranged", "ranged", "siege"]
  ];

  const state = {
    gold: 0,
    waveSet: 1,
    cs: 0,
    mp: MAX_MP,
    lvAd: 1,
    lvAs: 1,
    lvCrit: 1,
    lvCdr: 0,
    lvMpRegen: 1,
    lvGold: 1,
    skQ: 0,
    skW: 0,
    skE: 0,
    skR: 0,
    eEnabled: false,
    lastActiveAt: 0,
    updatedAt: 0
  };

  let speedMul = 1;
  let atkCd = 0;
  let hitFlash = 0;
  let shake = 0;
  let wBuffTimer = 0;
  let bossTimer = 0;
  let activeBossName = "";
  let cd = { q: 0, w: 0, r: 0 };
  let cycleStep = 0;
  let mobs = [];
  let popups = [];
  let spawnSeq = 0;
  let simTime = 0;
  let lastAttackSimTime = -999;
  const pendingHits = [];

  let teemoPlayAnimHook = null;
  let syncMobs3DHook = null;
  let mobDeath3DHook = null;
  let spawnDartHook = null;
  let throwTeemoRHook = null;
  let syncWBuffHook = null;
  let projectMobHeadHook = null;

  let persistTimer = null;
  let engineStarted = false;
  let pendingOfflineReward = null;
  let lastOfflineClaimAt = 0;

  const fmt = (n) => Math.floor(Number(n) || 0).toLocaleString("ko-KR");
  const setLog = (m) => {
    const el = document.getElementById("ui-log");
    if (el) el.textContent = m;
  };
  const getWaveLabel = () => (cycleStep === 3 ? `웨이브${state.waveSet}-보스` : `웨이브${state.waveSet}-${cycleStep + 1}`);
  const getAd = () => Math.round(10 + (state.lvAd - 1) * 5.5 + (state.lvAd - 1) ** 1.3 * 1.8);
  const getBaseAs = () => 1.0 + (state.lvAs - 1) * 0.07;
  const getAs = () => getBaseAs() * (wBuffTimer > 0 ? 1 + W_AS[Math.max(0, state.skW - 1)] : 1);
  const getCritChance = () => 10 + (state.lvCrit - 1) * 4;
  const getCritDmgMult = () => 2.0 + Math.max(0, getCritChance() - 100) * 0.015;
  const getGoldMult = () => 1 + (state.lvGold - 1) * 0.18;
  const getMpRegen = () => 8 + (state.lvMpRegen - 1) * 2.2;
  const getCdrPct = () => Math.min(45, state.lvCdr * 3);
  const getCdMul = () => 1 - getCdrPct() / 100;
  const getDps = () => {
    const critProb = Math.min(1, getCritChance() / 100);
    const eDps = (state.eEnabled && state.skE > 0) ? getAd() * E_DOT_MULT[state.skE - 1] : 0;
    return getAd() * getAs() * (1 + critProb * (getCritDmgMult() - 1)) + eDps;
  };

  const costAd = () => Math.floor(25 * 1.38 ** (state.lvAd - 1));
  const costAs = () => Math.floor(35 * 1.42 ** (state.lvAs - 1));
  const costCrit = () => Math.floor(50 * 1.44 ** (state.lvCrit - 1));
  const costCdr = () => (getCdrPct() >= 45 ? null : Math.floor(60 * 1.48 ** state.lvCdr));
  const costMpRegen = () => Math.floor(40 * 1.38 ** (state.lvMpRegen - 1));
  const costGold = () => Math.floor(45 * 1.40 ** (state.lvGold - 1));
  const skillUpCost = (lv, maxLv, base) => (lv >= maxLv ? null : Math.floor(base * 2.6 ** lv));
  const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function touchLastActive() {
    const now = Date.now();
    state.lastActiveAt = now;
    state.updatedAt = now;
  }

  function schedulePersist() {
    touchLastActive();
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      hub.persistActiveBundle();
    }, 400);
  }

  function calcWaveMinionRewards() {
    const wallBoost = (state.waveSet % 3 === 0) ? 1.35 : 1.0;
    const scale = (1.36 ** (state.waveSet - 1)) * wallBoost;
    const gMul = getGoldMult();
    const rewards = [];
    for (let step = 0; step < 3; step++) {
      for (const type of CYCLE_GROUPS[step]) {
        const base = type === "siege" ? 42 : 13;
        rewards.push(Math.max(1, Math.round(base * gMul * scale)));
      }
    }
    const avgReward = rewards.reduce((a, b) => a + b, 0) / rewards.length;
    return { avgReward, cycleCount: rewards.length };
  }

  function formatDurationKo(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0) return `${h}시간 ${m}분`;
    if (m > 0) return `${m}분`;
    return `${Math.max(1, Math.floor(sec))}초`;
  }

  function collectOfflineRewardIfDue() {
    const now = Date.now();
    const last = Number(state.lastActiveAt || state.updatedAt || 0);
    if (!last) {
      touchLastActive();
      return;
    }
    if (now - lastOfflineClaimAt < 2000) return;

    const elapsedSec = Math.min(MAX_OFFLINE_SEC, Math.max(0, Math.floor((now - last) / 1000)));
    touchLastActive();
    if (elapsedSec < OFFLINE_MIN_SEC) return;

    const { avgReward, cycleCount } = calcWaveMinionRewards();
    const kills = Math.max(1, Math.round((elapsedSec / 18) * cycleCount));
    const goldGain = Math.max(1, Math.round(kills * avgReward));

    state.gold += goldGain;
    state.cs += kills;
    lastOfflineClaimAt = now;
    pendingOfflineReward = {
      elapsedSec,
      kills,
      gold: goldGain,
      waveSet: state.waveSet
    };
    hub.persistActiveBundle();
  }

  function showOfflineRewardModalIfAny() {
    if (!pendingOfflineReward || hub.pageType !== "teemo") return;
    const r = pendingOfflineReward;
    pendingOfflineReward = null;

    const emoji = document.getElementById("result-emoji");
    const title = document.getElementById("result-title");
    const subtitle = document.getElementById("result-subtitle");
    const box = document.getElementById("result-extra-box");
    const nextBtn = document.getElementById("btn-modal-next");

    if (emoji) emoji.textContent = "💰";
    if (title) title.textContent = "방치 골드 지급";
    if (subtitle) subtitle.textContent = `웨이브${r.waveSet}-1~3 미니언 사냥 보상 (최대 6시간)`;
    if (box) {
      box.classList.remove("hidden");
      box.innerHTML = `<div class="text-xs text-zinc-400">획득 골드</div><div class="text-2xl font-black text-amber-400 mt-0.5">+${fmt(r.gold)} G</div>`;
    }

    const setT = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    setT("res-lbl1", "방치시간");
    setT("res-col1", formatDurationKo(r.elapsedSec));
    setT("res-lbl2", "처치수");
    setT("res-col2", fmt(r.kills));
    setT("res-lbl3", "지급골드");
    setT("res-col3", `+${fmt(r.gold)}G`);

    if (nextBtn) {
      nextBtn.textContent = "받기";
      nextBtn.onclick = () => hub.closeAllModals();
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  function spawnWaveGroup() {
    const pool = FACTION_MODELS[(state.waveSet % 2 === 1) ? "order" : "chaos"];
    const wallBoost = (state.waveSet % 3 === 0) ? 1.35 : 1.0;
    const scale = (1.36 ** (state.waveSet - 1)) * wallBoost;
    const seq = ++spawnSeq;
    mobs = [];
    bossTimer = 0;
    activeBossName = "";

    if (cycleStep < 3) {
      CYCLE_GROUPS[cycleStep].forEach((type, idx) => {
        const hp = Math.round((type === "siege" ? 130 : type === "ranged" ? 42 : 56) * scale);
        mobs.push({
          id: `${seq}-${type}-${idx}`,
          type,
          isBoss: false,
          name: type,
          key: type,
          file: pickRandom(pool[type]),
          hp,
          maxHp: hp,
          reward: Math.round((type === "siege" ? 42 : 13) * getGoldMult() * scale),
          dots: []
        });
      });
    } else {
      const key = pickRandom(BOSS_NAMES);
      activeBossName = key.replace(/_/g, " ");
      bossTimer = BOSS_TIME_LIMIT;
      const hp = Math.round(920 * scale);
      mobs.push({
        id: `${seq}-boss`,
        type: "boss",
        isBoss: true,
        name: activeBossName,
        key,
        file: `${key}.glb`,
        hp,
        maxHp: hp,
        reward: Math.round(190 * getGoldMult() * scale),
        dots: []
      });
      setLog(`보스전 시작: ${activeBossName} (제한 ${BOSS_TIME_LIMIT}초)`);
    }
    syncMobs3DHook?.(mobs, seq);
  }

  function addPopupForMob(mob, text, color, big = false) {
    const fxCanvas = document.getElementById("fx-canvas");
    if (!fxCanvas) return;
    const r = fxCanvas.getBoundingClientRect();
    const w = r.width || 600;
    const h = r.height || 340;
    const proj = mob && projectMobHeadHook ? projectMobHeadHook(mob.id) : null;
    popups.push({
      mobId: mob?.id || null,
      x: (proj ? proj.x * w : w * 0.68) + (Math.random() - 0.5) * 18,
      y: (proj ? proj.y * h : h * 0.34) - (big ? 10 : 0),
      text,
      color,
      big,
      life: 0.72
    });
  }

  function queueHit(delaySec, mob, mult, prefix, isDot, dotInfo = null) {
    pendingHits.push({ at: simTime + Math.max(0, delaySec), mobId: mob.id, mult, prefix, isDot, dotInfo });
  }

  function applyDamageToMob(m, mult, prefix = "", isDot = false) {
    if (!m || m.hp <= 0) return;
    const isCrit = !isDot && Math.random() * 100 < getCritChance();
    const dmg = Math.max(1, Math.round(getAd() * mult * (isCrit ? getCritDmgMult() : 1)));
    m.hp -= dmg;
    if (!isDot) {
      hitFlash = 0.1;
      shake = mult >= 2.5 ? 0.14 : 0.05;
    }
    addPopupForMob(
      m,
      `${prefix}${isCrit ? "!" : ""}${fmt(dmg)}`,
      isDot ? "#4ade80" : (isCrit ? "#facc15" : "#f8fafc"),
      isCrit || mult >= 2.5
    );
    if (m.hp <= 0) {
      m.hp = 0;
      state.gold += m.reward;
      state.cs += 1;
      addPopupForMob(m, `+${fmt(m.reward)}G`, "#fbbf24", true);
      mobDeath3DHook?.(m);
      schedulePersist();
    }
  }

  function checkWaveClear() {
    if (mobs.length > 0 && mobs.every((m) => m.hp <= 0)) {
      mobs = [];
      if (cycleStep === 3) {
        state.waveSet += 1;
        cycleStep = 0;
      } else {
        cycleStep += 1;
      }
      spawnWaveGroup();
      schedulePersist();
    }
  }

  function performAutoAttack() {
    const target = mobs.find((m) => m.hp > 0);
    if (!target) return;
    const minGap = 0.85 / Math.max(0.2, getAs());
    if (simTime - lastAttackSimTime < minGap) return;
    lastAttackSimTime = simTime;
    teemoPlayAnimHook?.("attack");
    const eOn = state.eEnabled && state.skE > 0;
    spawnDartHook?.(target, eOn ? "E" : "BA", 0.14);
    queueHit(0.14, target, 1.0, "", false, eOn ? { timer: 4.0, dmgPerSec: getAd() * E_DOT_MULT[state.skE - 1] } : null);
  }

  function castQ() {
    if (state.skQ <= 0) return;
    const mpCost = Q_MP[state.skQ - 1];
    const target = mobs.find((m) => m.hp > 0);
    if (cd.q > 0 || !target || state.mp < mpCost) return;
    state.mp -= mpCost;
    cd.q = 7 * getCdMul();
    teemoPlayAnimHook?.("spell1");
    spawnDartHook?.(target, "Q", 0.13);
    queueHit(0.13, target, Q_MULT[state.skQ - 1], "Q ", false);
  }

  function castW() {
    if (state.skW <= 0 || cd.w > 0 || state.mp < 40) return;
    state.mp -= 40;
    cd.w = 14 * getCdMul();
    wBuffTimer = 5;
    teemoPlayAnimHook?.("spell2");
    syncWBuffHook?.(true);
  }

  function toggleE() {
    if (state.skE <= 0) return;
    state.eEnabled = !state.eEnabled;
    renderUI();
  }

  function castR() {
    if (state.skR <= 0) return;
    const alive = mobs.filter((m) => m.hp > 0);
    const mpCost = R_MP[state.skR - 1];
    if (cd.r > 0 || !alive.length || state.mp < mpCost) return;
    state.mp -= mpCost;
    cd.r = R_CD[state.skR - 1] * getCdMul();
    teemoPlayAnimHook?.("spell4");
    const rIdx = Math.min(state.skR - 1, R_MULT.length - 1);
    alive.slice(0, 3).forEach((m, i) => {
      const dur = 0.52 + i * 0.06;
      throwTeemoRHook?.(m, dur);
      queueHit(dur, m, R_MULT[rIdx], "R ", false, { timer: 4.0, dmgPerSec: getAd() * R_DOT_MULT[rIdx] });
    });
  }

  function renderUI() {
    if (hub.pageType !== "teemo") return;
    state.mp = Math.min(MAX_MP, Math.max(0, state.mp));
    const setT = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };

    setT("ui-gold", fmt(state.gold));
    setT("ui-wave", getWaveLabel());
    setT("ui-dps", fmt(getDps()));
    setT("ui-cs", fmt(state.cs));

    const alive = mobs.filter((m) => m.hp > 0);
    const sumHp = alive.reduce((a, b) => a + b.hp, 0);
    const sumMax = mobs.reduce((a, b) => a + b.maxHp, 0) || 1;
    const isBoss = cycleStep === 3;

    setT("ui-mob-name", isBoss ? `${getWaveLabel()} : ${activeBossName}` : getWaveLabel());
    setT("ui-boss-timer", isBoss ? `${Math.max(0, bossTimer).toFixed(1)}s` : "");
    setT("ui-mob-hp", `${fmt(sumHp)} / ${fmt(sumMax)}`);

    const hpFill = document.getElementById("ui-hp-fill");
    if (hpFill) {
      hpFill.classList.toggle("boss", isBoss);
      hpFill.style.width = `${Math.max(0, Math.min(100, (sumHp / sumMax) * 100))}%`;
    }

    setT("ui-mp-bar-text", `${Math.floor(state.mp)} / ${MAX_MP}`);
    const mpFill = document.getElementById("ui-mp-fill");
    if (mpFill) mpFill.style.width = `${(state.mp / MAX_MP) * 100}%`;

    setT("mp-q", state.skQ > 0 ? Q_MP[state.skQ - 1] : 70);
    setT("mp-w", 40);
    setT("mp-e", state.skE > 0 ? E_MP_PER_SEC[state.skE - 1] : 1);
    setT("mp-r", state.skR > 0 ? R_MP[state.skR - 1] : 75);

    const setBtn = (id, lv, c, mp, label) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.classList.toggle("locked", lv <= 0);
      btn.disabled = lv <= 0 || c > 0 || state.mp < mp;
      btn.classList.toggle("ready", !btn.disabled);
      setT("cd-" + id.slice(3), lv <= 0 ? "LOCK" : (c > 0 ? `${c.toFixed(1)}s` : label));
    };

    setBtn("sk-q", state.skQ, cd.q, Q_MP[Math.max(0, state.skQ - 1)], "READY");
    setBtn("sk-w", state.skW, cd.w, 40, wBuffTimer > 0 ? `${wBuffTimer.toFixed(1)}s` : "READY");
    const eBtn = document.getElementById("sk-e");
    if (eBtn) {
      eBtn.classList.toggle("locked", state.skE <= 0);
      eBtn.disabled = state.skE <= 0;
      const on = state.skE > 0 && state.eEnabled;
      eBtn.classList.toggle("toggle-on", on);
      setT("cd-e", state.skE <= 0 ? "LOCK" : (on ? "ON" : "OFF"));
    }
    setBtn("sk-r", state.skR, cd.r, R_MP[Math.max(0, state.skR - 1)], "READY");

    const rows = [
      ["ad", state.lvAd, costAd(), `AD ${fmt(getAd())}`],
      ["as", state.lvAs, costAs(), `AS ${getAs().toFixed(2)}`],
      ["crit", state.lvCrit, costCrit(), `${getCritChance()}% · ${Math.round(getCritDmgMult() * 100)}%`],
      ["cdr", state.lvCdr, costCdr(), `${getCdrPct()}%`],
      ["mpregen", state.lvMpRegen, costMpRegen(), `+${getMpRegen().toFixed(1)}/s`],
      ["gold", state.lvGold, costGold(), `${Math.round(getGoldMult() * 100)}%`]
    ];
    for (const [id, lv, cost, sub] of rows) {
      setT("lv-" + id, `Lv.${lv}`);
      setT("val-" + id, sub);
      const btn = document.getElementById("upg-" + id);
      if (btn) {
        btn.textContent = cost === null ? "MAX" : `${fmt(cost)} G`;
        btn.disabled = cost === null || state.gold < cost;
      }
    }

    for (const [k, lv, maxLv, base] of [["q", state.skQ, 5, 80], ["w", state.skW, 5, 80], ["e", state.skE, 5, 80], ["r", state.skR, 3, 140]]) {
      setT("sk-lv-" + k, `Lv.${lv}/${maxLv}`);
      const cost = skillUpCost(lv, maxLv, base);
      const btn = document.getElementById("sk-up-" + k);
      if (btn) {
        btn.textContent = cost === null ? "MAX" : `${fmt(cost)} G`;
        btn.disabled = cost === null || state.gold < cost;
      }
    }
  }

  async function saveRecordNow(showModal = false) {
    touchLastActive();
    await hub.persistActiveBundle();
    await hub.insertRecordToSupabase({
      game_type: "teemo",
      mode: "idle",
      target_word: `wave:${state.waveSet}|cs:${state.cs}`,
      attempts: state.cs,
      is_win: true,
      clear_seconds: state.waveSet
    });
    hub.showToast(`기록 저장 완료 (웨이브 ${state.waveSet} · 처치 ${fmt(state.cs)})`);
    if (showModal) {
      const emoji = document.getElementById("result-emoji");
      const title = document.getElementById("result-title");
      const subtitle = document.getElementById("result-subtitle");
      const box = document.getElementById("result-extra-box");
      const btn = document.getElementById("btn-modal-next");
      if (emoji) emoji.textContent = "🍄";
      if (title) title.textContent = "기록 저장 완료";
      if (subtitle) subtitle.textContent = "랭킹에 웨이브/처치 기록이 반영되었습니다.";
      if (box) box.classList.add("hidden");
      const setT = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.textContent = v;
      };
      setT("res-lbl1", "웨이브");
      setT("res-col1", `${state.waveSet}`);
      setT("res-lbl2", "처치");
      setT("res-col2", fmt(state.cs));
      setT("res-lbl3", "골드");
      setT("res-col3", `${fmt(state.gold)}G`);
      if (btn) {
        btn.textContent = "확인";
        btn.onclick = () => hub.closeAllModals();
      }
      document.getElementById("modal-result")?.classList.remove("hidden");
    }
  }

  function applySavedState(saved) {
    if (!saved) return;
    Object.assign(state, {
      gold: Number(saved.gold) || 0,
      waveSet: Math.max(1, Number(saved.waveSet) || 1),
      cs: Number(saved.cs) || 0,
      mp: Number(saved.mp ?? MAX_MP),
      lvAd: Math.max(1, Number(saved.lvAd) || 1),
      lvAs: Math.max(1, Number(saved.lvAs) || 1),
      lvCrit: Math.max(1, Number(saved.lvCrit) || 1),
      lvCdr: Number(saved.lvCdr) || 0,
      lvMpRegen: Math.max(1, Number(saved.lvMpRegen) || 1),
      lvGold: Math.max(1, Number(saved.lvGold) || 1),
      skQ: Number(saved.skQ) || 0,
      skW: Number(saved.skW) || 0,
      skE: Number(saved.skE) || 0,
      skR: Number(saved.skR) || 0,
      eEnabled: Boolean(saved.eEnabled),
      lastActiveAt: Number(saved.lastActiveAt || saved.updatedAt || 0),
      updatedAt: hub.parseTs(saved.updatedAt) || Date.now()
    });
    collectOfflineRewardIfDue();
  }

  async function loadThreeAndLoader() {
    try {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
      const { clone: skeletonClone } = await import("three/addons/utils/SkeletonUtils.js");
      return { THREE, GLTFLoader, skeletonClone };
    } catch (_) {
      const THREE = await import(`${THREE_BASE}/build/three.module.js`);
      const patchAndLoad = async (url) => {
        const code = await (await fetch(url)).text();
        const patched = code
          .replace(/from\s+['"]three['"]/g, `from "${THREE_BASE}/build/three.module.js"`)
          .replace(/from\s+['"]three\/addons\/([^'"]+)['"]/g, `from "${THREE_BASE}/examples/jsm/$1"`);
        const blobUrl = URL.createObjectURL(new Blob([patched], { type: "application/javascript" }));
        try {
          return await import(blobUrl);
        } finally {
          URL.revokeObjectURL(blobUrl);
        }
      };
      const { GLTFLoader } = await patchAndLoad(`${THREE_BASE}/examples/jsm/loaders/GLTFLoader.js`);
      const { clone: skeletonClone } = await patchAndLoad(`${THREE_BASE}/examples/jsm/utils/SkeletonUtils.js`);
      return { THREE, GLTFLoader, skeletonClone };
    }
  }

  async function initEngineOnce() {
    if (hub.pageType !== "teemo" || engineStarted) return;
    engineStarted = true;

    const bgEl = document.getElementById("bg-scroll");
    if (bgEl) bgEl.style.backgroundImage = `url("${encodeURI(BG_IMAGE_URL)}")`;

    let dotAcc = 0;
    let prev = performance.now();
    const fxCanvas = document.getElementById("fx-canvas");
    const fxCtx = fxCanvas.getContext("2d");

    function loop(now) {
      const rawDt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const dt = rawDt * speedMul;
      simTime += dt;

      if (hitFlash > 0) hitFlash -= rawDt;
      if (shake > 0) shake -= rawDt;
      if (wBuffTimer > 0) {
        wBuffTimer = Math.max(0, wBuffTimer - dt);
        if (wBuffTimer === 0) syncWBuffHook?.(false);
      }
      for (const k of ["q", "w", "r"]) {
        if (cd[k] > 0) cd[k] = Math.max(0, cd[k] - dt);
      }
      state.mp = Math.min(MAX_MP, state.mp + getMpRegen() * dt);
      touchLastActive();

      if (cycleStep === 3 && mobs.some((m) => m.hp > 0)) {
        bossTimer -= dt;
        if (bossTimer <= 0) {
          cycleStep = 0;
          spawnWaveGroup();
        }
      }
      if (state.eEnabled && state.skE > 0 && mobs.some((m) => m.hp > 0)) {
        const c = E_MP_PER_SEC[state.skE - 1] * dt;
        if (state.mp >= c) state.mp -= c;
        else state.eEnabled = false;
      }
      for (let i = pendingHits.length - 1; i >= 0; i--) {
        const h = pendingHits[i];
        if (simTime < h.at) continue;
        pendingHits.splice(i, 1);
        const mob = mobs.find((m) => m.id === h.mobId && m.hp > 0);
        if (mob) {
          applyDamageToMob(mob, h.mult, h.prefix, h.isDot);
          if (h.dotInfo) mob.dots.push({ ...h.dotInfo });
        }
      }
      checkWaveClear();

      dotAcc += dt;
      if (dotAcc >= 1.0) {
        dotAcc -= 1.0;
        for (const m of mobs) {
          if (m.hp <= 0 || !m.dots.length) continue;
          let sum = 0;
          for (let i = m.dots.length - 1; i >= 0; i--) {
            sum += m.dots[i].dmgPerSec;
            m.dots[i].timer -= 1;
            if (m.dots[i].timer <= 0) m.dots.splice(i, 1);
          }
          if (sum > 0) applyDamageToMob(m, sum / Math.max(1, getAd()), "독 ", true);
        }
        checkWaveClear();
      }

      if (mobs.some((m) => m.hp > 0)) {
        atkCd -= dt;
        if (atkCd <= 0) {
          performAutoAttack();
          atkCd = 1 / Math.max(0.1, getAs());
        }
      } else {
        teemoPlayAnimHook?.("idle");
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = fxCanvas.getBoundingClientRect();
      const w = Math.max(300, rect.width || 600);
      const h = Math.max(200, rect.height || 340);
      if (fxCanvas.width !== Math.floor(w * dpr) || fxCanvas.height !== Math.floor(h * dpr)) {
        fxCanvas.width = Math.floor(w * dpr);
        fxCanvas.height = Math.floor(h * dpr);
      }
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fxCtx.clearRect(0, 0, w, h);

      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        const proj = p.mobId && projectMobHeadHook ? projectMobHeadHook(p.mobId) : null;
        if (proj) p.x = proj.x * w;
        p.y -= 40 * rawDt;
        p.life -= rawDt;
        fxCtx.globalAlpha = Math.max(0, p.life / 0.72);
        fxCtx.font = p.big ? "900 20px sans-serif" : "900 15px sans-serif";
        fxCtx.textAlign = "center";
        fxCtx.fillStyle = "#000";
        fxCtx.fillText(p.text, p.x + 2, p.y + 2);
        fxCtx.fillStyle = p.color;
        fxCtx.fillText(p.text, p.x, p.y);
        fxCtx.globalAlpha = 1;
        if (p.life <= 0) popups.splice(i, 1);
      }

      renderUI();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    const { THREE, GLTFLoader, skeletonClone } = await loadThreeAndLoader();
    const host = document.getElementById("webgl-host");
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 2, 0.1, 100);
    camera.position.set(0.4, 8.2, 11.4);
    camera.lookAt(1.3, 0.7, 0);

    scene.add(new THREE.AmbientLight(0x93c5fd, 1.15));
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.85);
    dir.position.set(6, 12, 7);
    scene.add(dir);

    const teemoGroup = new THREE.Group();
    teemoGroup.position.set(-4.2, 0, 0);
    scene.add(teemoGroup);

    const teemoPivot = new THREE.Group();
    teemoPivot.rotation.y = TEEMO_FACE_Y;
    teemoGroup.add(teemoPivot);

    // W 버프 이펙트: 노란색 계열
    const wBuffGroup = new THREE.Group();
    wBuffGroup.position.set(0, 0.25, 0);
    wBuffGroup.visible = false;
    const wRingOuter = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.085, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 })
    );
    wRingOuter.rotation.x = Math.PI / 2;
    wBuffGroup.add(wRingOuter);
    teemoGroup.add(wBuffGroup);

    const mobContainer = new THREE.Group();
    scene.add(mobContainer);
    const projContainer = new THREE.Group();
    scene.add(projContainer);

    const loader = new GLTFLoader();
    const gltfCache = new Map();
    const mobEntries = new Map();
    const activeDarts = [];
    const activeArcs = [];
    let teemoRTemplate = null;
    let teemoMixer = null;
    let teemoClips = [];
    let currentTeemoAction = null;
    let currentTeemoKey = "";
    let latestSeq = 0;

    const groundWithScale = (root, mul) => {
      root.scale.setScalar(mul);
      root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(root);
      if (Number.isFinite(b.min.y)) root.position.y -= b.min.y;
    };

    const findClip = (clips, res) => {
      for (const re of res) {
        const l = (clips || []).filter((c) => re.test(c.name || "") && c.tracks?.length);
        if (l.length) return l[0];
      }
      return clips?.[0] || null;
    };

    const pickMobClip = (clips) => {
      if (!clips?.length) return null;
      const valid = clips.filter((c) => (c.tracks?.length || 0) > 0);
      if (!valid.length) return clips[0];
      return (
        valid.find((c) => /^attack1$/i.test((c.name || "").trim())) ||
        valid.find((c) => /attack1/i.test(c.name || "")) ||
        findClip(valid, [/^attack$/i, /attack/i, /spell1/i, /idle/i])
      );
    };

    const tryLoad = (url) => new Promise((res) => loader.load(encodeURI(url), (g) => res(g), undefined, () => res(null)));

    projectMobHeadHook = (id) => {
      const e = mobEntries.get(id);
      if (!e) return null;
      e.group.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(e.group);
      const v = new THREE.Vector3(e.group.position.x, (Number.isFinite(b.max.y) ? b.max.y : 1.5) + 0.35, e.group.position.z).project(camera);
      return { x: v.x * 0.5 + 0.5, y: -v.y * 0.5 + 0.5 };
    };

    syncWBuffHook = (on) => {
      wBuffGroup.visible = Boolean(on);
    };

    spawnDartHook = (targetMob, kind, dur) => {
      const start = new THREE.Vector3(-3.3, 1.35, 0);
      const entry = targetMob && mobEntries.get(targetMob.id);
      const end = entry ? entry.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)) : new THREE.Vector3(3.6, 0.9, 0);
      const col = kind === "Q" ? 0x38bdf8 : (kind === "E" ? 0x22c55e : 0x84cc16);
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 8), new THREE.MeshBasicMaterial({ color: col }));
      mesh.position.copy(start);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
      projContainer.add(mesh);
      activeDarts.push({ mesh, start, end, t: 0, dur });
    };

    throwTeemoRHook = (targetMob, dur) => {
      const mesh = teemoRTemplate
        ? skeletonClone(teemoRTemplate.scene)
        : new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: 0x84cc16 }));
      if (teemoRTemplate) mesh.scale.setScalar(UNIT_SCALE.teemoR);
      const entry = targetMob && mobEntries.get(targetMob.id);
      const end = entry ? entry.group.position.clone().add(new THREE.Vector3(0, 0.75, 0)) : new THREE.Vector3(3.8, 0.75, 0);
      const start = new THREE.Vector3(-3.3, 1.35, 0);
      mesh.position.copy(start);
      projContainer.add(mesh);
      activeArcs.push({ mesh, start, end, peak: 3.2, t: 0, dur });
    };

    teemoPlayAnimHook = (mode) => {
      if (!teemoMixer || !teemoClips.length) return;
      const clip = mode === "idle"
        ? findClip(teemoClips, [/idle/i])
        : mode === "spell1"
          ? findClip(teemoClips, [/spell1/i, /attack/i])
          : mode === "spell2"
            ? findClip(teemoClips, [/spell2/i, /attack/i])
            : mode === "spell4"
              ? findClip(teemoClips, [/spell4/i, /attack/i])
              : [...teemoClips].filter((c) => /attack/i.test(c.name || "")).sort((a, b) => a.duration - b.duration)[0] || findClip(teemoClips, [/attack/i]);
      if (!clip) return;
      const isAtk = mode === "attack";
      const key = `${mode}:${clip.name}`;
      if (!isAtk && currentTeemoKey === key && currentTeemoAction?.isRunning()) return;
      if (currentTeemoAction && currentTeemoAction.getClip() !== clip) currentTeemoAction.stop();
      const act = teemoMixer.clipAction(clip);
      act.enabled = true;
      act.setEffectiveWeight(1);
      act.paused = false;
      if (isAtk) {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = false;
        act.setEffectiveTimeScale(Math.max(1.0, (clip.duration || 0.4) / Math.min(1 / Math.max(0.2, getAs()), (clip.duration || 0.4) * 1.15)));
        act.reset().play();
      } else {
        act.setLoop(THREE.LoopRepeat, Infinity);
        if (currentTeemoKey !== key) act.reset().play();
      }
      currentTeemoAction = act;
      currentTeemoKey = key;
    };

    tryLoad(TEEMO_URL).then((g) => {
      if (!g) return setLog("티모.glb 로드 실패");
      teemoPivot.clear();
      groundWithScale(g.scene, UNIT_SCALE_BY_NAME.티모);
      teemoPivot.add(g.scene);
      teemoClips = g.animations || [];
      teemoMixer = new THREE.AnimationMixer(g.scene);
      teemoPlayAnimHook("attack");
    });
    tryLoad(TEEMO_R_URL).then((g) => {
      teemoRTemplate = g;
    });

    syncMobs3DHook = async (list, seq = spawnSeq) => {
      latestSeq = seq;
      const ids = new Set(list.map((m) => m.id));
      for (const [id, e] of mobEntries.entries()) {
        if (!ids.has(id) && e.deathTimer <= 0) {
          mobContainer.remove(e.group);
          mobEntries.delete(id);
        }
      }
      for (const m of list) {
        if (mobEntries.has(m.id)) continue;
        const group = new THREE.Group();
        const same = list.filter((x) => x.type === m.type);
        const idx = same.findIndex((x) => x.id === m.id);
        group.position.set(
          m.isBoss ? 3.6 : (m.type === "siege" ? 4.6 : (m.type === "melee" ? 0.8 : 2.8)),
          0,
          m.isBoss || m.type === "siege" ? 0 : ([-2.8, 0, 2.8][idx] ?? 0)
        );
        group.rotation.y = MOB_FACE_Y;
        mobContainer.add(group);
        const entry = { group, mixer: null, clips: [], deathTimer: 0 };
        mobEntries.set(m.id, entry);

        let p = gltfCache.get(m.file);
        if (!p) {
          p = tryLoad(MODEL_BASE + m.file);
          if (!m.isBoss) gltfCache.set(m.file, p);
        }
        const g = await p;
        if (seq !== latestSeq) return;
        if (!g) {
          const fb = new THREE.Mesh(new THREE.BoxGeometry(1, 1.2, 1), new THREE.MeshStandardMaterial({ color: m.isBoss ? 0xef4444 : 0x3b82f6 }));
          fb.position.y = 0.6;
          group.add(fb);
          continue;
        }
        const clone = skeletonClone(g.scene);
        groundWithScale(
          clone,
          m.isBoss ? Math.max(1.2, UNIT_SCALE_BY_NAME[m.key] ?? UNIT_SCALE.bossDefault) : (UNIT_SCALE[m.type] ?? 1.0)
        );
        group.add(clone);
        entry.clips = g.animations || [];
        if (entry.clips.length) {
          entry.mixer = new THREE.AnimationMixer(clone);
          const c = pickMobClip(entry.clips);
          if (c) {
            const a = entry.mixer.clipAction(c);
            a.setLoop(THREE.LoopRepeat, Infinity);
            a.play();
          }
        }
      }
    };

    mobDeath3DHook = (m) => {
      const e = mobEntries.get(m.id);
      if (e) e.deathTimer = 0.7;
    };

    const resize = () => {
      const r = host.getBoundingClientRect();
      const w = Math.max(300, r.width);
      const h = Math.max(200, r.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", resize);
    resize();

    spawnWaveGroup();
    renderUI();
    showOfflineRewardModalIfAny();

    let p = performance.now();
    (function rLoop(now) {
      const dt = Math.min(0.05, (now - p) / 1000) * speedMul;
      p = now;
      teemoMixer?.update(dt);
      if (wBuffGroup.visible) wBuffGroup.rotation.y += dt * 3.5;

      for (let i = activeDarts.length - 1; i >= 0; i--) {
        const d = activeDarts[i];
        d.t += dt;
        d.mesh.position.lerpVectors(d.start, d.end, Math.min(1, d.t / d.dur));
        if (d.t >= d.dur) {
          projContainer.remove(d.mesh);
          activeDarts.splice(i, 1);
        }
      }
      for (let i = activeArcs.length - 1; i >= 0; i--) {
        const a = activeArcs[i];
        a.t += dt;
        const k = Math.min(1, a.t / a.dur);
        a.mesh.position.lerpVectors(a.start, a.end, k);
        a.mesh.position.y += 4 * a.peak * k * (1 - k);
        a.mesh.rotation.z -= dt * 11;
        if (k >= 1) {
          projContainer.remove(a.mesh);
          activeArcs.splice(i, 1);
        }
      }
      for (const [id, e] of mobEntries.entries()) {
        e.mixer?.update(dt);
        if (e.deathTimer > 0) {
          e.deathTimer -= dt;
          e.group.scale.setScalar(Math.max(0.05, e.deathTimer / 0.7));
          if (e.deathTimer <= 0) {
            mobContainer.remove(e.group);
            mobEntries.delete(id);
          }
        }
      }

      camera.position.x = 0.4 + (shake > 0 ? (Math.random() - 0.5) * 0.3 : 0);
      renderer.render(scene, camera);
      requestAnimationFrame(rLoop);
    })(p);
  }

  if (hub.pageType === "teemo") {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = btn.dataset.tab;
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === "pane-" + t));
      });
    });

    document.getElementById("sk-q")?.addEventListener("click", castQ);
    document.getElementById("sk-w")?.addEventListener("click", castW);
    document.getElementById("sk-e")?.addEventListener("click", toggleE);
    document.getElementById("sk-r")?.addEventListener("click", castR);
    document.getElementById("btn-save-record")?.addEventListener("click", () => saveRecordNow(true));
    document.getElementById("btn-speed")?.addEventListener("click", (e) => {
      speedMul = speedMul === 1 ? 2 : 1;
      e.currentTarget.textContent = `${speedMul}x`;
    });

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (k === "q") castQ();
      else if (k === "w") castW();
      else if (k === "e") toggleE();
      else if (k === "r") castR();
    });

    const bindUpg = (id, key, fn) => {
      document.getElementById("upg-" + id)?.addEventListener("click", () => {
        const c = fn();
        if (c !== null && state.gold >= c) {
          state.gold -= c;
          state[key] += 1;
          renderUI();
          schedulePersist();
        }
      });
    };
    bindUpg("ad", "lvAd", costAd);
    bindUpg("as", "lvAs", costAs);
    bindUpg("crit", "lvCrit", costCrit);
    bindUpg("cdr", "lvCdr", costCdr);
    bindUpg("mpregen", "lvMpRegen", costMpRegen);
    bindUpg("gold", "lvGold", costGold);

    for (const [k, key, maxLv, base] of [["q", "skQ", 5, 80], ["w", "skW", 5, 80], ["e", "skE", 5, 80], ["r", "skR", 3, 140]]) {
      document.getElementById("sk-up-" + k)?.addEventListener("click", () => {
        const c = skillUpCost(state[key], maxLv, base);
        if (c !== null && state.gold >= c) {
          state.gold -= c;
          state[key] += 1;
          renderUI();
          schedulePersist();
        }
      });
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        touchLastActive();
        hub.persistActiveBundle();
      } else {
        collectOfflineRewardIfDue();
        renderUI();
        showOfflineRewardModalIfAny();
      }
    });
    window.addEventListener("pagehide", () => {
      touchLastActive();
      hub.persistActiveBundle();
    });
  }

  hub.registerGame("teemo", {
    applySavedState,
    getSnapshot: () => ({
      ...state,
      lastActiveAt: state.lastActiveAt || Date.now(),
      updatedAt: Date.now()
    }),
    updateLobbyBadge(saved) {
      const badge = document.getElementById("badge-teemo");
      if (!badge) return;
      const w = Math.max(1, Number(saved?.waveSet) || 1);
      const cs = Number(saved?.cs) || 0;
      badge.textContent = `웨이브${w} · ${fmt(cs)}처치`;
    },
    renderAll() {
      renderUI();
      initEngineOnce().catch((e) => setLog("3D 초기화 실패: " + (e?.message || e)));
      showOfflineRewardModalIfAny();
    },
    needsForfeit: () => false,
    getHelpContent: () => ({
      title: "티모키우기 규칙",
      html: `
        <p>처음부터 초기화되지 않는 <strong>방치형 3D 자동전투</strong> 게임입니다.</p>
        <p>비활성화 상태에서는 <strong>최대 6시간</strong> 동안 현재 웨이브 미니언(웨이브X-1~3) 사냥 골드가 지급되며, 복귀 시 결과 화면으로 안내됩니다.</p>
      `
    })
  });
})();
