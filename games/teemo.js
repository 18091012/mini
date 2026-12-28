(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const MODEL_BASE = "/games/assets/models/";
  const SKIN_IMG_BASE = "/games/assets/skins/";
  const ITEM_IMG_BASE = "/games/assets/items/";
  const BG_IMAGE_URL = "/games/assets/bg/lane_bg.png";
  const THREE_BASE = "https://cdn.jsdelivr.net/npm/three@0.169.0";

  const ITEM_SLOTS_MAX = 6;
  const PRICE_MUL = 10000;

  const SKINS = {
    default: {
      id: "default", name: "기본 티모",
      modelUrl: `${MODEL_BASE}티모.glb`, rModelUrl: `${MODEL_BASE}티모R.glb`,
      price: 0, unlockWave: 1, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    happy_elf: {
      id: "happy_elf", name: "행복한 엘프 티모",
      imageUrl: `${SKIN_IMG_BASE}행복한_엘프_티모.png`,
      modelUrl: `${MODEL_BASE}행복한_엘프_티모.glb`, rModelUrl: `${MODEL_BASE}행복한_엘프_티모R.glb`,
      price: 1000000, unlockWave: 11, bonusAd: 100, bonusAs: 0, bonusCritDmg: 0
    },
    recon_squad: {
      id: "recon_squad", name: "정찰부대 티모",
      imageUrl: `${SKIN_IMG_BASE}정찰부대_티모.png`,
      modelUrl: `${MODEL_BASE}정찰부대_티모.glb`, rModelUrl: `${MODEL_BASE}정찰부대_티모R.glb`,
      price: 20000000, unlockWave: 21, bonusAd: 0, bonusAs: 1.0, bonusCritDmg: 0
    },
    badger: {
      id: "badger", name: "오소리 티모",
      imageUrl: `${SKIN_IMG_BASE}오소리_티모.png`,
      modelUrl: `${MODEL_BASE}오소리_티모.glb`, rModelUrl: `${MODEL_BASE}오소리_티모R.glb`,
      price: 400000000, unlockWave: 31, bonusAd: 0, bonusAs: 0, bonusCritDmg: 1.0
    },
    cottontail: {
      id: "cottontail", name: "복실복실 티모",
      imageUrl: `${SKIN_IMG_BASE}복실복실_티모.png`,
      modelUrl: `${MODEL_BASE}복실복실_티모.glb`, rModelUrl: `${MODEL_BASE}복실복실_티모R.glb`,
      price: null, unlockWave: 41, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    super: {
      id: "super", name: "슈퍼 티모",
      imageUrl: `${SKIN_IMG_BASE}슈퍼_티모.png`,
      modelUrl: `${MODEL_BASE}슈퍼_티모.glb`, rModelUrl: `${MODEL_BASE}슈퍼_티모R.glb`,
      price: null, unlockWave: 51, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    panda: {
      id: "panda", name: "판다 티모",
      imageUrl: `${SKIN_IMG_BASE}판다_티모.png`,
      modelUrl: `${MODEL_BASE}판다_티모.glb`, rModelUrl: `${MODEL_BASE}판다_티모R.glb`,
      price: null, unlockWave: 61, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    astronaut: {
      id: "astronaut", name: "우주비행사 티모",
      imageUrl: `${SKIN_IMG_BASE}우주비행사_티모.png`,
      modelUrl: `${MODEL_BASE}우주비행사_티모.glb`, rModelUrl: `${MODEL_BASE}우주비행사_티모R.glb`,
      price: null, unlockWave: 71, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    little_devil: {
      id: "little_devil", name: "작은 악마 티모",
      imageUrl: `${SKIN_IMG_BASE}작은_악마_티모.png`,
      modelUrl: `${MODEL_BASE}작은_악마_티모.glb`, rModelUrl: `${MODEL_BASE}작은_악마_티모R.glb`,
      price: null, unlockWave: 81, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    beemo: {
      id: "beemo", name: "꿀잼 티모",
      imageUrl: `${SKIN_IMG_BASE}꿀잼_티모.png`,
      modelUrl: `${MODEL_BASE}꿀잼_티모.glb`, rModelUrl: `${MODEL_BASE}꿀잼_티모R.glb`,
      price: null, unlockWave: 91, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    spirit_blossom: {
      id: "spirit_blossom", name: "영혼의 꽃 티모",
      imageUrl: `${SKIN_IMG_BASE}영혼의_꽃_티모.png`,
      modelUrl: `${MODEL_BASE}영혼의_꽃_티모.glb`, rModelUrl: `${MODEL_BASE}영혼의_꽃_티모R.glb`,
      price: null, unlockWave: 101, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    firecracker: {
      id: "firecracker", name: "불꽃놀이 티모",
      imageUrl: `${SKIN_IMG_BASE}불꽃놀이_티모.png`,
      modelUrl: `${MODEL_BASE}불꽃놀이_티모.glb`, rModelUrl: `${MODEL_BASE}불꽃놀이_티모R.glb`,
      price: null, unlockWave: 111, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    spirit_blossom_springs: {
      id: "spirit_blossom_springs", name: "영혼의 꽃 온천 티모",
      imageUrl: `${SKIN_IMG_BASE}영혼의_꽃_온천_티모.png`,
      modelUrl: `${MODEL_BASE}영혼의_꽃_온천_티모.glb`, rModelUrl: `${MODEL_BASE}영혼의_꽃_온천_티모R.glb`,
      price: null, unlockWave: 121, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    omega_squad: {
      id: "omega_squad", name: "오메가 분대 티모",
      imageUrl: `${SKIN_IMG_BASE}오메가_분대_티모.png`,
      modelUrl: `${MODEL_BASE}오메가_분대_티모.glb`, rModelUrl: `${MODEL_BASE}오메가_분대_티모R.glb`,
      price: null, unlockWave: 131, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    space_groove: {
      id: "space_groove", name: "우주 그루브 티모",
      imageUrl: `${SKIN_IMG_BASE}우주_그루브_티모.png`,
      modelUrl: `${MODEL_BASE}우주_그루브_티모.glb`, rModelUrl: `${MODEL_BASE}우주_그루브_티모R.glb`,
      price: null, unlockWave: 141, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    },
    prestige_spirit_blossom: {
      id: "prestige_spirit_blossom", name: "프레스티지 영혼의 꽃 티모",
      imageUrl: `${SKIN_IMG_BASE}프레스티지_영혼의_꽃_티모.png`,
      modelUrl: `${MODEL_BASE}프레스티지_영혼의_꽃_티모.glb`, rModelUrl: `${MODEL_BASE}프레스티지_영혼의_꽃_티모R.glb`,
      price: null, unlockWave: 151, bonusAd: 0, bonusAs: 0, bonusCritDmg: 0
    }
  };

  const ITEMS = {
    dagger: { id: "dagger", name: "단검", tier: "base", basePrice: 250, ad: 0, as: 0.10, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AS +0.10" },
    amplifying_tome: { id: "amplifying_tome", name: "증폭의 고서", tier: "base", basePrice: 400, ad: 20, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +20" },
    blasting_wand: { id: "blasting_wand", name: "방출의 마법봉", tier: "base", basePrice: 850, ad: 45, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +45" },
    needlessly_large_rod: { id: "needlessly_large_rod", name: "쓸데없이 큰 지팡이", tier: "base", basePrice: 1200, ad: 65, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +65" },
    ruby_crystal_cdr: { id: "ruby_crystal_cdr", name: "빛나는 티끌", tier: "comp", basePrice: 250, ad: 0, as: 0, mp: 0, cdr: 3, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "CDR +3%" },
    sapphire_crystal: { id: "sapphire_crystal", name: "사파이어 수정", tier: "comp", basePrice: 300, ad: 0, as: 0, mp: 30, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "MP +30" },
    scout_slingshot: { id: "scout_slingshot", name: "정찰병의 새총", tier: "comp", basePrice: 600, components: ["dagger", "dagger"], ad: 0, as: 0.20, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AS +0.20" },
    aether_wisp: { id: "aether_wisp", name: "에테르 환영", tier: "comp", basePrice: 900, components: ["amplifying_tome"], ad: 30, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +30" },
    hextech_alternator: { id: "hextech_alternator", name: "마법공학 교류 발전기", tier: "comp", basePrice: 1100, components: ["amplifying_tome", "amplifying_tome"], ad: 45, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0.4, lowHpThreshold: 0.2, rDotMul: 1, bossSec: 0, effectText: "AD +45 / HP 20% 이하 치명피해 +40%" },
    lost_chapter: { id: "lost_chapter", name: "사라진 양피지", tier: "comp", basePrice: 1200, components: ["amplifying_tome", "sapphire_crystal", "ruby_crystal_cdr"], ad: 40, as: 0, mp: 40, cdr: 4, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +40 / MP +40 / CDR +4%" },
    haunting_guise: { id: "haunting_guise", name: "기괴한 가면", tier: "comp", basePrice: 1300, components: ["amplifying_tome", "amplifying_tome"], ad: 60, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +60" },
    seekers_armguard: { id: "seekers_armguard", name: "추적자의 팔목 보호대", tier: "comp", basePrice: 1600, components: ["amplifying_tome", "amplifying_tome"], ad: 40, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 3, effectText: "AD +40 / 보스 도전 시간 +3초" },
    malignance: { id: "malignance", name: "악의", tier: "core", basePrice: 2700, components: ["lost_chapter", "blasting_wand"], ad: 90, as: 0, mp: 50, cdr: 5, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1.5, bossSec: 0, effectText: "AD +90 / MP +50 / CDR +5% / 버섯 도트강화 추가 피해" },
    statikk_shiv: { id: "statikk_shiv", name: "스태틱의 단검", tier: "core", basePrice: 3000, components: ["scout_slingshot", "aether_wisp", "blasting_wand"], ad: 90, as: 0.30, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +90 / AS +0.30 / 10타당 연쇄 번개 추가 피해" },
    liandrys_torment: { id: "liandrys_torment", name: "리안드리의 고통", tier: "core", basePrice: 3000, components: ["haunting_guise", "aether_wisp"], ad: 100, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +100 / 스킬 피해 시 5초간 초당 체력 1% 추가 피해" },
    shadowflame: { id: "shadowflame", name: "그림자불꽃", tier: "core", basePrice: 3200, components: ["hextech_alternator", "needlessly_large_rod"], ad: 110, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 1.0, lowHpThreshold: 0.5, rDotMul: 1, bossSec: 0, effectText: "AD +110 / HP 50% 이하 치명피해 +100%" },
    zhonyas_hourglass: { id: "zhonyas_hourglass", name: "존야의 모래시계", tier: "core", basePrice: 3250, components: ["needlessly_large_rod", "seekers_armguard"], ad: 105, as: 0, mp: 0, cdr: 0, adMul: 0, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 5, effectText: "AD +105 / 보스 도전 시간 +5초" },
    rabadons_deathcap: { id: "rabadons_deathcap", name: "라바돈의 죽음모자", tier: "core", basePrice: 3500, components: ["needlessly_large_rod", "needlessly_large_rod"], ad: 130, as: 0, mp: 0, cdr: 0, adMul: 0.30, lowHpCritDmg: 0, lowHpThreshold: 0, rDotMul: 1, bossSec: 0, effectText: "AD +130 / 총AD +30%" }
  };

  const getItemPrice = (item) => (item?.basePrice || 0) * PRICE_MUL;

  const TEEMO_FACE_Y = Math.PI / 2;
  const MOB_FACE_Y = -Math.PI / 2;
  const BOSS_TIME_LIMIT = 30;
  const BASE_MAX_MP = 200;
  const MAX_OFFLINE_SEC = 6 * 3600;
  const OFFLINE_MIN_SEC = 10;
  const RANK_SYNC_INTERVAL_MS = 5 * 60 * 1000;
  const IDLE_EFFICIENCY = 0.35;

  const BOSS_NAMES = [
    "산타_요릭", "겨울_동화_나미", "눈싸움_대장_볼리베어", "승리의_리븐",
    "dj_소나_얼티밋_리믹스", "귀염둥이_카페_니코", "k_da_firestarter_카이사",
    "프레스티지_true_damage_know_my_name_에코", "true_damage_know_my_name_키아나",
    "true_damage_know_my_name_세나", "true_damage_know_my_name_야스오",
    "프레스티지_heartsteel_live_my_life_세트", "heartsteel_live_my_life_이즈리얼",
    "heartsteel_live_my_life_크산테", "heartsteel_live_my_life_케인",
    "heartsteel_live_my_life_요네", "프레스티지_클래식_코그모_남작",
    "악의_여단_멜", "고대_신_우르곳", "고대_신_애니비아",
    "떠오른_전설_오리아나", "떠오른_전설_트리스타나", "바다의_노래_징크스",
    "바다의_노래_소라카", "요정_왕국_그웬", "요정_왕국_룰루",
    "프레스티지_마그마_전당_잭스", "프레스티지_마그마_전당_베이가",
    "더욱_녹슨_블리츠크랭크", "더더욱_녹슨_블리츠크랭크",
    "고스족_애니_모던", "검은_알리스타_모던", "람머스_남작",
    "t1_갈리오", "t1_신_짜오", "승리의_렝가"
  ];

  const UNIT_SCALE = { melee: 0.9, ranged: 0.9, siege: 1.02, teemoR: 1.05, bossDefault: 1.45 };
  const UNIT_SCALE_BY_NAME = {
    티모: 1.05, 행복한_엘프_티모: 1.05, 정찰부대_티모: 1.05, 오소리_티모: 1.05,
    산타_요릭: 1.45, 겨울_동화_나미: 1.4, 눈싸움_대장_볼리베어: 1.55,
    승리의_리븐: 1.42, dj_소나_얼티밋_리믹스: 1.4, 귀염둥이_카페_니코: 1.35,
    k_da_firestarter_카이사: 1.4, 프레스티지_true_damage_know_my_name_에코: 1.4,
    true_damage_know_my_name_키아나: 1.4, true_damage_know_my_name_세나: 1.4,
    true_damage_know_my_name_야스오: 1.42, 프레스티지_heartsteel_live_my_life_세트: 1.5,
    heartsteel_live_my_life_이즈리얼: 1.4, heartsteel_live_my_life_크산테: 1.52,
    heartsteel_live_my_life_케인: 1.45, heartsteel_live_my_life_요네: 1.45,
    프레스티지_클래식_코그모_남작: 1.35, 악의_여단_멜: 1.42, 고대_신_우르곳: 1.55,
    고대_신_애니비아: 1.52, 떠오른_전설_오리아나: 1.4, 떠오른_전설_트리스타나: 1.1,
    바다의_노래_징크스: 1.4, 바다의_노래_소라카: 1.4, 요정_왕국_그웬: 1.38,
    요정_왕국_룰루: 1.05, 프레스티지_마그마_전당_잭스: 1.45, 프레스티지_마그마_전당_베이가: 1.1,
    더욱_녹슨_블리츠크랭크: 1.52, 더더욱_녹슨_블리츠크랭크: 1.52, 고스족_애니_모던: 1.3,
    검은_알리스타_모던: 1.55, 람머스_남작: 1.45, t1_갈리오: 1.6, t1_신_짜오: 1.45, 승리의_렝가: 1.45
  };

  const FACTION_MODELS = {
    order: { melee: ["melee_minion_-_order.glb"], ranged: ["ranged_minion_-_order.glb"], siege: ["siege_minion_-_order.glb"] },
    chaos: { melee: ["melee_minion_-_chaos.glb"], ranged: ["ranged_minion_-_chaos.glb"], siege: ["siege_minion_-_chaos.glb"] }
  };

  const Q_MULT = [1.5, 2.0, 2.5, 3.0, 3.5], Q_MP = [70, 75, 80, 85, 90];
  const W_AS = [0.24, 0.32, 0.40, 0.48, 0.56];
  const E_MP_PER_SEC = [1, 2, 3, 4, 5], E_DOT_MULT = [0.1, 0.2, 0.3, 0.4, 0.5];
  const R_CD = [35, 30, 25], R_MP = [75, 55, 35];
  const R_MULT = [1.5, 2.5, 3.5];
  const R_DOT_MULT = [0.2, 0.6, 1.0];
  const CYCLE_GROUPS = [
    ["melee", "melee", "melee", "ranged", "ranged", "ranged"],
    ["melee", "melee", "melee", "ranged", "ranged", "ranged"],
    ["melee", "melee", "melee", "ranged", "ranged", "ranged", "siege"]
  ];

  const state = {
    hasEntered: false, gold: 0, waveSet: 1, cs: 0, mp: BASE_MAX_MP,
    lvAd: 1, lvAs: 1, lvCritDmg: 0, lvCrit: 0, lvCdr: 0, lvGold: 1,
    skQ: 0, skW: 0, skE: 0, skR: 0,
    eEnabled: false, bossEnabled: true,
    ownedSkins: ["default"], equippedSkin: "default",
    equippedItems: [],
    lastActiveAt: 0, updatedAt: 0
  };

  const speedMul = 1;
  let atkCd = 0, hitFlash = 0, shake = 0, wBuffTimer = 0, bossTimer = 0, activeBossName = "", statikkCount = 0;
  let cd = { q: 0, w: 0, r: 0 }, cycleStep = 0, mobs = [], popups = [], spawnSeq = 0, simTime = 0, lastAttackSimTime = -999;
  const pendingHits = [];

  let teemoPlayAnimHook = null, syncMobs3DHook = null, mobDeath3DHook = null, applySkin3DHook = null;
  let spawnDartHook = null, throwTeemoRHook = null, syncWBuffHook = null, projectMobHeadHook = null, syncPoisonAuraHook = null, spawnChainLightning3DHook = null;

  let persistTimer = null, rankSyncTimer = null, engineStarted = false;
  let pendingOfflineReward = null, lastOfflineClaimAt = 0, lastRecordedWave = 0, lastRecordedCs = -1;
  let lastItemRenderKey = "";

  const PENDING_KEY = () => hub.getStorageKey("teemo_pending_v2", hub.getCurrentUser?.()?.id);
  const recordedWaves = new Set();
  let flushingPending = false;

  function loadPendingQueue() {
    try {
      const raw = JSON.parse(localStorage.getItem(PENDING_KEY()) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  function savePendingQueue(list) {
    try {
      localStorage.setItem(PENDING_KEY(), JSON.stringify(list.slice(-50)));
    } catch (_) {}
  }

  function buildTeemoRecordPayload(waveSet, cs, ownedSkinIds = []) {
    const w = Math.max(1, Number(waveSet) || 1);
    const c = Math.max(0, Number(cs) || 0);
    const skins = Array.from(new Set((ownedSkinIds || []).filter((id) => Boolean(SKINS[id]))));
    const skinPart = skins.length ? `|skins=${skins.join(",")}` : "";
    return {
      game_type: "teemo",
      mode: "idle",
      target_word: `wave:${w}|cs:${c}${skinPart}`,
      attempts: c,
      placement: 1,
      is_win: true,
      clear_seconds: w,
      knockouts: c
    };
  }

  async function flushPendingWaveRecords() {
    if (flushingPending || !hub.getCurrentUser?.()) return;
    const queue = loadPendingQueue();
    if (!queue.length) return;
    flushingPending = true;
    const remain = [];
    try {
      for (const payload of queue) {
        try {
          await hub.insertRecordToSupabase(payload);
          const w = Number(payload?.clear_seconds) || 0;
          if (w > 0) recordedWaves.add(w);
        } catch (_) {
          remain.push(payload);
        }
      }
      savePendingQueue(remain);
    } finally {
      flushingPending = false;
    }
  }

  async function recordWaveCleared(waveSet, cs, ownedSkinIds = state.ownedSkins, force = false) {
    if (!state.hasEntered || !hub.getCurrentUser?.()) return;
    const w = Math.max(1, Number(waveSet) || 1);
    const c = Math.max(0, Number(cs) || 0);
    if (!force && recordedWaves.has(w)) return;

    const payload = buildTeemoRecordPayload(w, c, ownedSkinIds);
    recordedWaves.add(w);
    lastRecordedWave = Math.max(lastRecordedWave, w);
    lastRecordedCs = Math.max(lastRecordedCs, c);

    try {
      await hub.insertRecordToSupabase(payload);
      await flushPendingWaveRecords();
    } catch (_) {
      const q = loadPendingQueue();
      if (!q.some((item) => (Number(item?.clear_seconds) || 0) === w)) {
        q.push(payload);
        savePendingQueue(q);
      }
    }
  }

  const fmt = (n) => Math.floor(Number(n) || 0).toLocaleString("ko-KR");
  const setLog = (m) => {
    if (!m) return;
    if (hub.showToast && /로드 실패|초기화 실패|복귀했습니다|구매 및 착용 완료|조합 완료|슬롯|중복/.test(m)) {
      hub.showToast(m);
    }
  };

  const uniqueEquippedIds = () => Array.from(new Set((state.equippedItems || []).filter((id) => Boolean(ITEMS[id]))));
  const hasItem = (id) => (state.equippedItems || []).includes(id);

  const getItemStats = () => {
    let ad = 0, as = 0, mp = 0, cdr = 0, adMul = 0, rDotMul = 1, bossSec = 0;
    let shadowflameBonus = 0, hextechBonus = 0;

    for (const id of uniqueEquippedIds()) {
      const it = ITEMS[id];
      if (!it) continue;
      ad += it.ad || 0; as += it.as || 0; mp += it.mp || 0; cdr += it.cdr || 0;
      adMul = Math.max(adMul, it.adMul || 0);
      rDotMul = Math.max(rDotMul, it.rDotMul || 1);
      bossSec = Math.max(bossSec, it.bossSec || 0);
      if (id === "shadowflame") shadowflameBonus = Math.max(shadowflameBonus, it.lowHpCritDmg || 0);
      if (id === "hextech_alternator") hextechBonus = Math.max(hextechBonus, it.lowHpCritDmg || 0);
    }
    return { ad, as, mp, cdr, adMul, rDotMul, bossSec, shadowflameBonus, hextechBonus };
  };

  const getMaxMp = () => BASE_MAX_MP + getItemStats().mp;
  const getBossLimit = () => BOSS_TIME_LIMIT + getItemStats().bossSec;
  const getWaveLabel = () => (cycleStep === 3 ? `웨이브${state.waveSet}-보스` : `웨이브${state.waveSet}-${cycleStep + 1}`);
  const getWaveShort = () => (cycleStep === 3 ? `${state.waveSet}-보스` : `${state.waveSet}-${cycleStep + 1}`);
  const getSkinBonusAd = () => (state.ownedSkins || []).reduce((acc, id) => acc + (SKINS[id]?.bonusAd || 0), 0);
  const getSkinBonusAs = () => (state.ownedSkins || []).reduce((acc, id) => acc + (SKINS[id]?.bonusAs || 0), 0);
  const getSkinBonusCritDmg = () => (state.ownedSkins || []).reduce((acc, id) => acc + (SKINS[id]?.bonusCritDmg || 0), 0);

  const getAd = () => {
    const base = Math.round(10 + (state.lvAd - 1) * 5.5 + (state.lvAd - 1) ** 1.3 * 1.8) + getSkinBonusAd();
    const it = getItemStats();
    return Math.round((base + it.ad) * (1 + it.adMul));
  };
  const getBaseAs = () => 1.0 + (state.lvAs - 1) * 0.07 + getSkinBonusAs() + getItemStats().as;
  const getAs = () => getBaseAs() * (wBuffTimer > 0 ? 1 + W_AS[Math.max(0, state.skW - 1)] : 1);
  const getCritChance = () => Math.min(100, Math.max(0, state.lvCrit * 1));
  const getCritDmgMult = (mob = null) => {
    let m = 2.0 + Math.max(0, state.lvCritDmg) * 0.1 + getSkinBonusCritDmg();
    if (mob && mob.maxHp > 0) {
      const ratio = mob.hp / mob.maxHp;
      const st = getItemStats();
      if (ratio <= 0.5 && st.shadowflameBonus > 0) m += st.shadowflameBonus;
      else if (ratio <= 0.2 && st.hextechBonus > 0) m += st.hextechBonus;
    }
    return m;
  };
  const getGoldMult = () => 1 + (state.lvGold - 1) * 0.18;
  const getMpRegen = () => 14;
  const getCdrPct = () => Math.min(45, Math.max(0, state.lvCdr * 1 + getItemStats().cdr));
  const getCdMul = () => 1 - getCdrPct() / 100;
  const getBasicAttackDps = () => {
    const critProb = Math.min(1, getCritChance() / 100);
    return getAd() * getBaseAs() * (1 + critProb * (getCritDmgMult() - 1));
  };
  const getDps = () => {
    const eDps = (state.eEnabled && state.skE > 0) ? getAd() * E_DOT_MULT[state.skE - 1] : 0;
    return getBasicAttackDps() * (wBuffTimer > 0 ? 1 + W_AS[Math.max(0, state.skW - 1)] : 1) + eDps;
  };

  const costAd = () => Math.floor(25 * 1.38 ** (state.lvAd - 1));
  const costAs = () => Math.floor(35 * 1.42 ** (state.lvAs - 1));
  const costCritDmg = () => Math.floor(55 * 1.42 ** state.lvCritDmg);
  const costCrit = () => (getCritChance() >= 100 ? null : Math.floor(50 * 1.35 ** state.lvCrit));
  const costCdr = () => (getCdrPct() >= 45 ? null : Math.floor(60 * 1.35 ** state.lvCdr));
  const costGold = () => Math.floor(45 * 1.40 ** (state.lvGold - 1));
  const skillUpCost = (lv, maxLv, base) => (lv >= maxLv ? null : Math.floor(base * 2.6 ** lv));
  const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function touchLastActive() { if (!state.hasEntered) return; const now = Date.now(); state.lastActiveAt = now; state.updatedAt = now; }
  function schedulePersist() { touchLastActive(); clearTimeout(persistTimer); persistTimer = setTimeout(() => hub.persistActiveBundle(), 400); }

  function getItemEffectiveCost(itemId) {
    const item = ITEMS[itemId];
    if (!item) return null;
    const totalPrice = getItemPrice(item);
    const slots = [...(state.equippedItems || [])];
    const usedIndices = [], matchedNames = [], missingNames = [];
    let discount = 0;

    for (const compId of item.components || []) {
      const idx = slots.findIndex((id, i) => id === compId && !usedIndices.includes(i));
      if (idx !== -1) {
        usedIndices.push(idx);
        discount += getItemPrice(ITEMS[compId]);
        matchedNames.push(ITEMS[compId]?.name || compId);
      } else {
        missingNames.push(ITEMS[compId]?.name || compId);
      }
    }
    return { cost: Math.max(0, totalPrice - discount), discount, usedIndices, matchedNames, missingNames };
  }

  function buyItem(itemId) {
    const item = ITEMS[itemId];
    if (!item) return;
    const slots = [...(state.equippedItems || [])];
    if (item.tier === "core" && slots.includes(itemId)) return setLog("완성템은 중복 구매할 수 없습니다.");

    const { cost, usedIndices } = getItemEffectiveCost(itemId);
    if ((slots.length - usedIndices.length) + 1 > ITEM_SLOTS_MAX) return setLog("아이템 슬롯 6칸이 가득 찼습니다.");
    if (state.gold < cost) return setLog(`골드가 부족합니다. (${fmt(cost)} G 필요)`);

    const usedSet = new Set(usedIndices);
    const nextSlots = slots.filter((_, i) => !usedSet.has(i));
    nextSlots.push(itemId);

    state.gold -= cost;
    state.equippedItems = nextSlots.slice(0, ITEM_SLOTS_MAX);
    state.mp = Math.min(getMaxMp(), state.mp);
    setLog(usedIndices.length ? `${item.name} 조합 완료!` : `${item.name} 구매 완료!`);
    renderUI(); schedulePersist();
  }

  function sellItemAtSlot(index) {
    const slots = [...(state.equippedItems || [])];
    const id = slots[index];
    if (!id || !ITEMS[id]) return;
    const refund = Math.floor(getItemPrice(ITEMS[id]) * 0.7);
    slots.splice(index, 1);
    state.equippedItems = slots;
    state.gold += refund;
    state.mp = Math.min(getMaxMp(), state.mp);
    setLog(`${ITEMS[id].name} 판매 (+${fmt(refund)} G)`);
    renderUI(); schedulePersist();
  }

  function handleSkinButtonClick(skinId) {
    const skin = SKINS[skinId];
    if (!skin || skinId === "default") return;
    const owned = (state.ownedSkins || []).includes(skinId), equipped = state.equippedSkin === skinId;
    if (!owned) {
      if (state.waveSet < skin.unlockWave) return setLog(`웨이브 ${skin.unlockWave}-1 도달 후 구매할 수 있습니다.`);
      if (state.gold < skin.price) return setLog(`골드가 부족합니다. (${fmt(skin.price)} G 필요)`);
      state.gold -= skin.price;
      state.ownedSkins = Array.from(new Set([...(state.ownedSkins || ["default"]), skinId]));
      state.equippedSkin = skinId;
      applySkin3DHook?.(skinId);
      setLog(`${skin.name} 구매 및 착용 완료!`);
      renderUI(); schedulePersist(); return;
    }
    state.equippedSkin = equipped ? "default" : skinId;
    applySkin3DHook?.(state.equippedSkin);
    renderUI(); schedulePersist();
  }

  function formatDurationKo(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h > 0 ? `${h}시간 ${m}분` : (m > 0 ? `${m}분` : `${Math.max(1, Math.floor(sec))}초`);
  }

  function getWaveCycleTotals(waveSet) {
    const wallBoost = (waveSet % 3 === 0) ? 1.35 : 1.0, scale = (1.36 ** (waveSet - 1)) * wallBoost, gMul = getGoldMult();
    let kills = 0, totalHp = 0, totalGold = 0;
    for (let step = 0; step < 3; step++) {
      for (const type of CYCLE_GROUPS[step]) {
        const hp = Math.round((type === "siege" ? 130 : type === "ranged" ? 42 : 56) * scale);
        totalHp += hp; totalGold += Math.round((type === "siege" ? 42 : 13) * gMul * scale); kills += 1;
      }
    }
    return { kills, totalHp, totalGold };
  }

  function collectOfflineRewardIfDue() {
    if (hub.pageType !== "teemo" || !state.hasEntered) return;
    const now = Date.now(), last = Number(state.lastActiveAt || 0);
    if (!last) { touchLastActive(); return; }
    if (now - lastOfflineClaimAt < 2000) return;
    const elapsedSec = Math.min(MAX_OFFLINE_SEC, Math.max(0, Math.floor((now - last) / 1000)));
    touchLastActive(); if (elapsedSec < OFFLINE_MIN_SEC) return;
    const { kills: cycleKills, totalHp, totalGold } = getWaveCycleTotals(state.waveSet);
    const baDps = Math.max(1, getBasicAttackDps()), cycleTimeSec = Math.max(1, totalHp / baDps), activeGoldPerSec = totalGold / cycleTimeSec;
    const effectiveSec = elapsedSec * IDLE_EFFICIENCY;
    const kills = Math.max(0, Math.floor((effectiveSec / cycleTimeSec) * cycleKills));
    const goldGain = Math.max(0, Math.floor(Math.min(effectiveSec * activeGoldPerSec, elapsedSec * activeGoldPerSec * 0.65)));
    if (goldGain <= 0 && kills <= 0) return;
    state.gold += goldGain; state.cs += kills; lastOfflineClaimAt = now;
    pendingOfflineReward = { elapsedSec, kills, gold: goldGain, waveSet: state.waveSet };
    hub.persistActiveBundle();
  }

  function showOfflineRewardModalIfAny() {
    if (!pendingOfflineReward || hub.pageType !== "teemo") return;
    const r = pendingOfflineReward; pendingOfflineReward = null;
    const emoji = document.getElementById("result-emoji"), title = document.getElementById("result-title"), subtitle = document.getElementById("result-subtitle"), box = document.getElementById("result-extra-box"), nextBtn = document.getElementById("btn-modal-next");
    if (emoji) emoji.textContent = "💰"; if (title) title.textContent = "방치 골드 지급"; if (subtitle) subtitle.textContent = `웨이브${r.waveSet}-1~3 평타 기준 보상 (최대 6시간)`;
    if (box) { box.classList.remove("hidden"); box.innerHTML = `<div class="text-xs text-zinc-400">획득 골드</div><div class="text-2xl font-black text-amber-400 mt-0.5">+${fmt(r.gold)} G</div>`; }
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT("res-lbl1", "방치시간"); setT("res-col1", formatDurationKo(r.elapsedSec));
    setT("res-lbl2", "처치수"); setT("res-col2", fmt(r.kills));
    setT("res-lbl3", "지급골드"); setT("res-col3", `+${fmt(r.gold)}G`);
    if (nextBtn) { nextBtn.textContent = "받기"; nextBtn.onclick = () => hub.closeAllModals(); }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function syncRankingPeriodicIfChanged(force = false) {
    if (!state.hasEntered || !hub.getCurrentUser?.()) return;
    await flushPendingWaveRecords();
    if (!force && state.waveSet === lastRecordedWave && state.cs === lastRecordedCs) return;
    await recordWaveCleared(state.waveSet, state.cs, state.ownedSkins, true);
  }

  function startRankSyncTimer() {
    if (rankSyncTimer || hub.pageType !== "teemo") return;
    rankSyncTimer = setInterval(() => { touchLastActive(); hub.persistActiveBundle(); syncRankingPeriodicIfChanged(false); }, RANK_SYNC_INTERVAL_MS);
  }

  function spawnWaveGroup() {
    const pool = FACTION_MODELS[(state.waveSet % 2 === 1) ? "order" : "chaos"], wallBoost = (state.waveSet % 3 === 0) ? 1.35 : 1.0, scale = (1.36 ** (state.waveSet - 1)) * wallBoost;
    const seq = ++spawnSeq; mobs = []; bossTimer = 0; activeBossName = "";
    if (cycleStep < 3) {
      CYCLE_GROUPS[cycleStep].forEach((type, idx) => {
        const hp = Math.round((type === "siege" ? 130 : type === "ranged" ? 42 : 56) * scale);
        mobs.push({ id: `${seq}-${type}-${idx}`, type, isBoss: false, name: type, key: type, file: pickRandom(pool[type]), hp, maxHp: hp, reward: Math.round((type === "siege" ? 42 : 13) * getGoldMult() * scale), dots: [] });
      });
    } else {
      const key = pickRandom(BOSS_NAMES); activeBossName = key.replace(/_/g, " "); bossTimer = getBossLimit();
      const hp = Math.round(920 * scale);
      mobs.push({ id: `${seq}-boss`, type: "boss", isBoss: true, name: activeBossName, key, file: `${key}.glb`, hp, maxHp: hp, reward: Math.round(190 * getGoldMult() * scale), dots: [] });
    }
    syncMobs3DHook?.(mobs, seq);
  }

  function addPopupForMob(mob, text, color, big = false) {
    const fxCanvas = document.getElementById("fx-canvas"); if (!fxCanvas) return;
    const r = fxCanvas.getBoundingClientRect(), w = r.width || 600, h = r.height || 340, proj = mob && projectMobHeadHook ? projectMobHeadHook(mob.id) : null;
    popups.push({ mobId: mob?.id || null, x: (proj ? proj.x * w : w * 0.65) + (Math.random() - 0.5) * 16, y: (proj ? proj.y * h : h * 0.42) - (big ? 8 : 0), text, color, big, life: 0.72 });
  }

  function queueHit(delaySec, mob, mult, prefix, isDot, dotInfo = null, chainSource = null, allowCrit = !isDot) {
    pendingHits.push({ at: simTime + Math.max(0, delaySec), mobId: mob.id, mult, prefix, isDot, dotInfo, chainSource, allowCrit });
  }

  function upsertMobDot(mob, dotInfo) {
    if (!mob || !dotInfo) return;
    if (!Array.isArray(mob.dots)) mob.dots = [];
    const src = dotInfo.source || "E", idx = mob.dots.findIndex((d) => (d.source || "E") === src), next = { source: src, timer: dotInfo.timer, dmgPerSec: dotInfo.dmgPerSec };
    if (idx >= 0) mob.dots[idx] = { source: src, timer: Math.max(mob.dots[idx].timer, next.timer), dmgPerSec: Math.max(mob.dots[idx].dmgPerSec, next.dmgPerSec) };
    else mob.dots.push(next);
  }

  function applyDamageToMob(m, mult, prefix = "", isDot = false, forceCritMult = null, allowCrit = !isDot) {
    if (!m || m.hp <= 0) return;
    const canCrit = !isDot && allowCrit;
    const isCrit = canCrit && Math.random() * 100 < getCritChance(), critMult = forceCritMult ?? getCritDmgMult(m);
    const dmg = Math.max(1, Math.round(getAd() * mult * (isCrit ? critMult : 1)));
    m.hp -= dmg;
    if (!isDot) { hitFlash = 0.1; shake = mult >= 2.5 ? 0.14 : 0.05; }
    addPopupForMob(m, `${prefix}${fmt(dmg)}`, isDot ? "#4ade80" : (isCrit ? "#ef4444" : "#f8fafc"), isCrit || mult >= 2.5);
    if (m.hp <= 0) { m.hp = 0; state.gold += m.reward; state.cs += 1; addPopupForMob(m, `+${fmt(m.reward)}G`, "#fbbf24", true); mobDeath3DHook?.(m); schedulePersist(); }
  }

  function checkWaveClear() {
    if (mobs.length > 0 && mobs.every((m) => m.hp <= 0)) {
      const clearedWave = state.waveSet;
      mobs = [];
      if (cycleStep === 3) {
        state.waveSet += 1;
        cycleStep = 0;
        recordWaveCleared(clearedWave, state.cs, state.ownedSkins);
      } else if (cycleStep === 2 && !state.bossEnabled) {
        cycleStep = 0;
      } else {
        cycleStep += 1;
      }
      spawnWaveGroup();
      schedulePersist();
    }
  }

  function toggleBossChallenge() {
    state.bossEnabled = !state.bossEnabled;
    if (!state.bossEnabled && cycleStep === 3) { cycleStep = 0; spawnWaveGroup(); setLog(`보스도전 OFF — 웨이브${state.waveSet}-1로 복귀했습니다.`); }
    renderUI(); schedulePersist();
  }

  function triggerStatikkChain(originMob) {
    const alive = mobs.filter((m) => m.hp > 0);
    if (!alive.length) return;
    const ordered = [originMob, ...alive.filter((m) => m.id !== originMob?.id)].filter(Boolean).slice(0, 4);
    spawnChainLightning3DHook?.(ordered);
    const eOn = state.eEnabled && state.skE > 0;
    const hasLiandry = hasItem("liandrys_torment");
    for (const m of ordered) {
      applyDamageToMob(m, 0.5, "⚡", false, 1.0, false);
      if (eOn) {
        upsertMobDot(m, { source: "E", timer: 4.0, dmgPerSec: getAd() * E_DOT_MULT[state.skE - 1] });
        if (hasLiandry) {
          upsertMobDot(m, { source: "LIANDRY", timer: 5.0, dmgPerSec: m.maxHp * 0.01 });
        }
      }
    }
    checkWaveClear();
  }

  function performAutoAttack() {
    const target = mobs.find((m) => m.hp > 0); if (!target) return;
    const minGap = 0.85 / Math.max(0.2, getAs()); if (simTime - lastAttackSimTime < minGap) return;
    lastAttackSimTime = simTime; teemoPlayAnimHook?.("attack");
    const eOn = state.eEnabled && state.skE > 0;
    spawnDartHook?.(target, eOn ? "E" : "BA", 0.14);
    const dots = [];
    if (eOn) {
      dots.push({ timer: 4.0, dmgPerSec: getAd() * E_DOT_MULT[state.skE - 1], source: "E" });
      if (hasItem("liandrys_torment")) dots.push({ timer: 5.0, dmgPerSec: target.maxHp * 0.01, source: "LIANDRY" });
    }
    queueHit(0.14, target, 1.0, "", false, dots, "BA", true);
  }

  function castQ() {
    if (state.skQ <= 0) return;
    const mpCost = Q_MP[state.skQ - 1], target = mobs.find((m) => m.hp > 0);
    if (cd.q > 0 || !target || state.mp < mpCost) return;
    state.mp -= mpCost; cd.q = 7 * getCdMul(); teemoPlayAnimHook?.("spell1"); spawnDartHook?.(target, "Q", 0.13);
    const dots = hasItem("liandrys_torment") ? [{ timer: 5.0, dmgPerSec: target.maxHp * 0.01, source: "LIANDRY" }] : [];
    queueHit(0.13, target, Q_MULT[state.skQ - 1], "", false, dots, "Q", true);
  }

  function castW() { if (state.skW <= 0 || cd.w > 0 || state.mp < 40) return; state.mp -= 40; cd.w = 14 * getCdMul(); wBuffTimer = 5; teemoPlayAnimHook?.("spell2"); syncWBuffHook?.(true); }
  function toggleE() { if (state.skE > 0) { state.eEnabled = !state.eEnabled; renderUI(); } }

  function castR() {
    if (state.skR <= 0) return;
    const alive = mobs.filter((m) => m.hp > 0), rIdx = Math.max(0, Math.min(state.skR - 1, R_MULT.length - 1)), mpCost = R_MP[rIdx];
    if (cd.r > 0 || !alive.length || state.mp < mpCost) return;
    state.mp -= mpCost; cd.r = R_CD[rIdx] * getCdMul(); teemoPlayAnimHook?.("spell4");
    const rDotMul = R_DOT_MULT[rIdx] * getItemStats().rDotMul;
    alive.slice(0, 7).forEach((m, i) => {
      const dur = 0.52 + i * 0.06; throwTeemoRHook?.(m, dur);
      const dots = [{ timer: 4.0, dmgPerSec: getAd() * rDotMul, source: "R" }];
      if (hasItem("liandrys_torment")) dots.push({ timer: 5.0, dmgPerSec: m.maxHp * 0.01, source: "LIANDRY" });
      queueHit(dur, m, R_MULT[rIdx], "", false, dots, "R", true);
    });
  }

  function renderItemUI() {
    const slotsEl = document.getElementById("item-slots"), coreEl = document.getElementById("core-item-list"), compEl = document.getElementById("comp-item-list");
    if (!slotsEl || !coreEl || !compEl) return;

    const slots = state.equippedItems || [];
    const sortedAll = Object.values(ITEMS).sort((a, b) => a.basePrice - b.basePrice);
    const renderKey = [slots.join(","), ...sortedAll.map((it) => `${it.id}:${it.tier === "core" && slots.includes(it.id) ? 2 : (state.gold >= getItemEffectiveCost(it.id).cost ? 1 : 0)}:${getItemEffectiveCost(it.id).discount}`)].join("|");
    if (renderKey === lastItemRenderKey) return;
    lastItemRenderKey = renderKey;

    slotsEl.innerHTML = "";
    for (let i = 0; i < ITEM_SLOTS_MAX; i++) {
      const id = slots[i], it = id && ITEMS[id], btn = document.createElement("button");
      btn.type = "button"; btn.className = `inv-slot ${it ? "filled" : ""}`;
      if (it) {
        btn.title = `${it.name} (클릭 시 판매: ${fmt(Math.floor(getItemPrice(it) * 0.7))} G)`;
        btn.innerHTML = `<img src="${ITEM_IMG_BASE}${it.id}.png" alt="${it.name}" onerror="this.style.display='none';this.nextElementSibling.style.display='block'" /><span class="inv-slot-fallback" style="display:none">${it.name.slice(0, 4)}</span>`;
        btn.addEventListener("click", () => sellItemAtSlot(i));
      } else { btn.innerHTML = `<span class="inv-slot-fallback">${i + 1}</span>`; btn.disabled = true; }
      slotsEl.appendChild(btn);
    }

    const renderList = (container, list) => {
      container.innerHTML = "";
      for (const it of list) {
        const totalPrice = getItemPrice(it), ownedCore = it.tier === "core" && slots.includes(it.id);
        const { cost, discount, matchedNames, missingNames } = getItemEffectiveCost(it.id), canAfford = state.gold >= cost;
        const card = document.createElement("div"); card.className = `item-card ${ownedCore ? "owned" : (!canAfford ? "locked" : "")}`;
        const recipeText = (it.components || []).map((c) => ITEMS[c]?.name).filter(Boolean).join(" + ");
        const statusParts = [`원가 ${fmt(totalPrice)} G`];
        if (recipeText) statusParts.push(`조합: ${recipeText}`);
        if (discount > 0) statusParts.push(`보유차감 -${fmt(discount)} G (${matchedNames.join(", ")})`);
        else if (missingNames.length) statusParts.push(`미보유 재료: ${missingNames.join(", ")}`);
        card.innerHTML = `
          <div class="item-thumb"><img src="${ITEM_IMG_BASE}${it.id}.png" alt="${it.name}" onerror="this.style.display='none';this.nextElementSibling.style.display='block'" /><span style="display:none">${it.name.slice(0, 4)}</span></div>
          <div class="item-info"><div class="item-title"><span>${it.name}</span>${ownedCore ? '<span class="text-[10px] text-sky-400">장착중</span>' : ""}</div><div class="item-sub">${statusParts.join(" · ")}</div><div class="item-eff">${it.effectText}</div></div>
          <button type="button" class="item-btn ${ownedCore ? "sell" : ""}" ${ownedCore || !canAfford ? "disabled" : ""}>${ownedCore ? "보유중" : `${fmt(cost)} G`}</button>
        `;
        const btn = card.querySelector("button");
        if (!ownedCore) btn.addEventListener("click", () => buyItem(it.id));
        container.appendChild(card);
      }
    };
    renderList(coreEl, sortedAll.filter((x) => x.tier === "core"));
    renderList(compEl, sortedAll.filter((x) => x.tier !== "core"));
  }

  function renderSkinCard(skinId) {
    const skin = SKINS[skinId];
    const card = document.getElementById(`skin-card-${skinId}`);
    const badge = document.getElementById(`skin-badge-${skinId}`);
    const btn = document.getElementById(`btn-skin-${skinId}`);
    if (!skin || !card || !badge || !btn) return;

    const owned = (state.ownedSkins || []).includes(skinId);
    const equipped = state.equippedSkin === skinId;
    const unlocked = state.waveSet >= skin.unlockWave;
    const priceText = skin.price ? `${fmt(skin.price)} G` : "?";

    card.classList.toggle("equipped", equipped);
    card.classList.toggle("locked", !owned && !unlocked);
    btn.classList.toggle("equipped", equipped);

    if (equipped) {
      badge.textContent = "착용 중";
      badge.className = "skin-badge equipped";
      btn.textContent = "해제";
      btn.disabled = false;
    } else if (owned) {
      badge.textContent = "보유 중";
      badge.className = "skin-badge";
      btn.textContent = "착용";
      btn.disabled = false;
    } else if (!unlocked) {
      badge.textContent = `웨이브 ${skin.unlockWave}-1 필요`;
      badge.className = "skin-badge";
      btn.textContent = priceText;
      btn.disabled = true;
    } else if (!skin.price || state.gold < skin.price) {
      badge.textContent = skin.price ? "골드 부족" : "미보유";
      badge.className = "skin-badge";
      btn.textContent = priceText;
      btn.disabled = true;
    } else {
      badge.textContent = "구매 가능";
      badge.className = "skin-badge";
      btn.textContent = priceText;
      btn.disabled = false;
    }
  }

  function renderUI() {
    if (hub.pageType !== "teemo") return;
    const maxMp = getMaxMp(); state.mp = Math.min(maxMp, Math.max(0, state.mp));
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT("ui-gold", fmt(state.gold)); setT("ui-wave", getWaveShort()); setT("ui-dps", fmt(getDps())); setT("ui-cs", fmt(state.cs));
    const alive = mobs.filter((m) => m.hp > 0), sumHp = alive.reduce((a, b) => a + b.hp, 0), sumMax = alive.reduce((a, b) => a + b.maxHp, 0) || 1, isBoss = cycleStep === 3;
    setT("ui-mob-name", isBoss ? `${getWaveLabel()} : ${activeBossName}` : getWaveLabel());
    setT("ui-boss-timer", isBoss ? `${Math.max(0, bossTimer).toFixed(1)}s` : "");
    setT("ui-mob-hp", `${fmt(sumHp)} / ${fmt(sumMax)}`);
    const hpFill = document.getElementById("ui-hp-fill"); if (hpFill) { hpFill.classList.toggle("boss", isBoss); hpFill.style.width = `${Math.max(0, Math.min(100, (sumHp / sumMax) * 100))}%`; }
    setT("ui-mp-bar-text", `${Math.floor(state.mp)} / ${maxMp}`);
    const mpFill = document.getElementById("ui-mp-fill"); if (mpFill) mpFill.style.width = `${(state.mp / maxMp) * 100}%`;
    const bossBtn = document.getElementById("btn-boss-toggle"); if (bossBtn) { bossBtn.classList.toggle("is-on", Boolean(state.bossEnabled)); bossBtn.textContent = state.bossEnabled ? "보스 ON" : "보스 OFF"; }
    setT("mp-q", state.skQ > 0 ? Q_MP[state.skQ - 1] : 70); setT("mp-w", 40); setT("mp-e", state.skE > 0 ? E_MP_PER_SEC[state.skE - 1] : 1); setT("mp-r", state.skR > 0 ? R_MP[Math.max(0, Math.min(state.skR - 1, R_MP.length - 1))] : 75);
    const setBtn = (id, lv, c, mp, label) => { const btn = document.getElementById(id); if (!btn) return; btn.classList.toggle("locked", lv <= 0); btn.disabled = lv <= 0 || c > 0 || state.mp < mp; btn.classList.toggle("ready", !btn.disabled); setT("cd-" + id.slice(3), lv <= 0 ? "LOCK" : (c > 0 ? `${c.toFixed(1)}s` : label)); };
    setBtn("sk-q", state.skQ, cd.q, Q_MP[Math.max(0, state.skQ - 1)], "READY"); setBtn("sk-w", state.skW, cd.w, 40, wBuffTimer > 0 ? `${wBuffTimer.toFixed(1)}s` : "READY");
    const eBtn = document.getElementById("sk-e"); if (eBtn) { eBtn.classList.toggle("locked", state.skE <= 0); eBtn.disabled = state.skE <= 0; const on = state.skE > 0 && state.eEnabled; eBtn.classList.toggle("toggle-on", on); setT("cd-e", state.skE <= 0 ? "LOCK" : (on ? "ON" : "OFF")); }
    setBtn("sk-r", state.skR, cd.r, R_MP[Math.max(0, Math.min(state.skR - 1, R_MP.length - 1))], "READY");
    const rows = [["ad", state.lvAd, costAd(), `AD ${fmt(getAd())}`], ["as", state.lvAs, costAs(), `AS ${getAs().toFixed(2)}`], ["cdmg", state.lvCritDmg, costCritDmg(), `${Math.round(getCritDmgMult() * 100)}%`], ["crit", state.lvCrit, costCrit(), `${getCritChance()}%`], ["cdr", state.lvCdr, costCdr(), `${getCdrPct()}%`], ["gold", state.lvGold, costGold(), `${Math.round(getGoldMult() * 100)}%`]];
    for (const [id, lv, cost, sub] of rows) { setT("lv-" + id, `Lv.${lv}`); setT("val-" + id, sub); const btn = document.getElementById("upg-" + id); if (btn) { btn.textContent = cost === null ? "MAX" : `${fmt(cost)} G`; btn.disabled = cost === null || state.gold < cost; } }
    for (const [k, lv, maxLv, base] of [["q", state.skQ, 5, 80], ["w", state.skW, 5, 80], ["e", state.skE, 5, 80], ["r", state.skR, 3, 140]]) { setT("sk-lv-" + k, `Lv.${lv}/${maxLv}`); const cost = skillUpCost(lv, maxLv, base), btn = document.getElementById("sk-up-" + k); if (btn) { btn.textContent = cost === null ? "MAX" : `${fmt(cost)} G`; btn.disabled = cost === null || state.gold < cost; } }
    renderSkinCard("happy_elf"); renderSkinCard("recon_squad"); renderSkinCard("badger");
    renderItemUI();
  }

  function applySavedState(saved) {
    if (!saved) return;
    const rawOwned = Array.isArray(saved.ownedSkins) ? saved.ownedSkins : ["default"];
    const ownedSkins = Array.from(new Set(["default", ...rawOwned.filter((id) => Boolean(SKINS[id]))]));
    const equippedSkin = SKINS[saved.equippedSkin] && ownedSkins.includes(saved.equippedSkin) ? saved.equippedSkin : "default";
    const equippedItems = Array.isArray(saved.equippedItems) ? saved.equippedItems.filter((id) => Boolean(ITEMS[id])).slice(0, ITEM_SLOTS_MAX) : [];
    Object.assign(state, {
      hasEntered: Boolean(saved.hasEntered), gold: Number(saved.gold) || 0, waveSet: Math.max(1, Number(saved.waveSet) || 1), cs: Number(saved.cs) || 0,
      mp: Number(saved.mp ?? BASE_MAX_MP), lvAd: Math.max(1, Number(saved.lvAd) || 1), lvAs: Math.max(1, Number(saved.lvAs) || 1),
      lvCritDmg: Math.max(0, Number(saved.lvCritDmg) || 0), lvCrit: Math.max(0, Number(saved.lvCrit) || 0), lvCdr: Math.max(0, Number(saved.lvCdr) || 0), lvGold: Math.max(1, Number(saved.lvGold) || 1),
      skQ: Number(saved.skQ) || 0, skW: Number(saved.skW) || 0, skE: Number(saved.skE) || 0, skR: Number(saved.skR) || 0,
      eEnabled: Boolean(saved.eEnabled), bossEnabled: saved.bossEnabled === undefined ? true : Boolean(saved.bossEnabled),
      ownedSkins, equippedSkin, equippedItems, lastActiveAt: Number(saved.lastActiveAt || 0), updatedAt: hub.parseTs(saved.updatedAt) || Date.now()
    });
    if (hub.pageType === "teemo" && state.hasEntered) collectOfflineRewardIfDue();
  }

  async function loadThreeAndLoader() {
    try { const THREE = await import("three"); const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js"); const { clone: skeletonClone } = await import("three/addons/utils/SkeletonUtils.js"); return { THREE, GLTFLoader, skeletonClone }; }
    catch (_) {
      const THREE = await import(`${THREE_BASE}/build/three.module.js`);
      const patchAndLoad = async (url) => { const code = await (await fetch(url)).text(); const patched = code.replace(/from\s+['"]three['"]/g, `from "${THREE_BASE}/build/three.module.js"`).replace(/from\s+['"]three\/addons\/([^'"]+)['"]/g, `from "${THREE_BASE}/examples/jsm/$1"`); const blobUrl = URL.createObjectURL(new Blob([patched], { type: "application/javascript" })); try { return await import(blobUrl); } finally { URL.revokeObjectURL(blobUrl); } };
      const { GLTFLoader } = await patchAndLoad(`${THREE_BASE}/examples/jsm/loaders/GLTFLoader.js`); const { clone: skeletonClone } = await patchAndLoad(`${THREE_BASE}/examples/jsm/utils/SkeletonUtils.js`);
      return { THREE, GLTFLoader, skeletonClone };
    }
  }

  async function initEngineOnce() {
    if (hub.pageType !== "teemo" || engineStarted) return; engineStarted = true;
    const bgEl = document.getElementById("bg-scroll"); if (bgEl) bgEl.style.backgroundImage = `url("${encodeURI(BG_IMAGE_URL)}")`;
    let dotAcc = 0, prev = performance.now(); const fxCanvas = document.getElementById("fx-canvas"), fxCtx = fxCanvas.getContext("2d");

    function loop(now) {
      let rawDt = 0;
      try {
        rawDt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
        prev = now;
        const dt = rawDt * speedMul;
        simTime += dt;
        if (hitFlash > 0) hitFlash -= rawDt;
        if (shake > 0) shake -= rawDt;
        if (wBuffTimer > 0) { wBuffTimer = Math.max(0, wBuffTimer - dt); if (wBuffTimer === 0) syncWBuffHook?.(false); }
        for (const k of ["q", "w", "r"]) if (cd[k] > 0) cd[k] = Math.max(0, cd[k] - dt);
        state.mp = Math.min(getMaxMp(), state.mp + getMpRegen() * dt);
        touchLastActive();
        if (cycleStep === 3 && mobs.some((m) => m.hp > 0)) { bossTimer -= dt; if (bossTimer <= 0) { cycleStep = 0; spawnWaveGroup(); } }
        if (state.eEnabled && state.skE > 0 && mobs.some((m) => m.hp > 0)) { const c = E_MP_PER_SEC[state.skE - 1] * dt; if (state.mp >= c) state.mp -= c; else state.eEnabled = false; }
        for (let i = pendingHits.length - 1; i >= 0; i--) {
          const h = pendingHits[i]; if (simTime < h.at) continue; pendingHits.splice(i, 1);
          const mob = mobs.find((m) => m.id === h.mobId && m.hp > 0);
          if (mob) { applyDamageToMob(mob, h.mult, h.prefix, h.isDot, null, h.allowCrit); if (Array.isArray(h.dotInfo)) h.dotInfo.forEach((d) => upsertMobDot(mob, d)); if (h.chainSource === "BA" && hasItem("statikk_shiv")) { statikkCount += 1; if (statikkCount >= 10) { statikkCount = 0; triggerStatikkChain(mob); } } }
        }
        checkWaveClear();
        dotAcc += dt;
        if (dotAcc >= 1.0) {
          dotAcc -= 1.0;
          for (const m of mobs) {
            if (m.hp <= 0 || !Array.isArray(m.dots) || !m.dots.length) continue;
            let sum = 0;
            for (let i = m.dots.length - 1; i >= 0; i--) { sum += m.dots[i].dmgPerSec; m.dots[i].timer -= 1; if (m.dots[i].timer <= 0) m.dots.splice(i, 1); }
            if (sum > 0) applyDamageToMob(m, sum / Math.max(1, getAd()), "", true, 1.0, false);
          }
          checkWaveClear();
        }
        syncPoisonAuraHook?.(mobs);
        if (mobs.some((m) => m.hp > 0)) { atkCd -= dt; if (atkCd <= 0) { performAutoAttack(); atkCd = 1 / Math.max(0.1, getAs()); } } else teemoPlayAnimHook?.("idle");
        const dpr = window.devicePixelRatio || 1, rect = fxCanvas.getBoundingClientRect(), w = Math.max(300, rect.width || 600), h = Math.max(200, rect.height || 340);
        if (fxCanvas.width !== Math.floor(w * dpr) || fxCanvas.height !== Math.floor(h * dpr)) { fxCanvas.width = Math.floor(w * dpr); fxCanvas.height = Math.floor(h * dpr); }
        fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0); fxCtx.clearRect(0, 0, w, h);
        for (let i = popups.length - 1; i >= 0; i--) { const p = popups[i], proj = p.mobId && projectMobHeadHook ? projectMobHeadHook(p.mobId) : null; if (proj) p.x = proj.x * w; p.y -= 36 * rawDt; p.life -= rawDt; fxCtx.globalAlpha = Math.max(0, p.life / 0.72); fxCtx.font = p.big ? "900 18px sans-serif" : "900 14px sans-serif"; fxCtx.textAlign = "center"; fxCtx.fillStyle = "#000"; fxCtx.fillText(p.text, p.x + 2, p.y + 2); fxCtx.fillStyle = p.color; fxCtx.fillText(p.text, p.x, p.y); fxCtx.globalAlpha = 1; if (p.life <= 0) popups.splice(i, 1); }
        renderUI();
      } catch (err) {
        console.error("[teemo loop error]", err);
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    const { THREE, GLTFLoader, skeletonClone } = await loadThreeAndLoader();
    const host = document.getElementById("webgl-host"), renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.domElement.style.display = "block"; renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%"; host.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(44, 2, 0.1, 100);
    camera.position.set(0.2, 4.4, 8.4); camera.lookAt(0.2, 0.25, 0); scene.add(new THREE.AmbientLight(0x93c5fd, 1.25)); const dir = new THREE.DirectionalLight(0xfffbeb, 1.9); dir.position.set(5, 10, 7); scene.add(dir);
    const teemoGroup = new THREE.Group(); teemoGroup.position.set(-2.3, 0, 0); scene.add(teemoGroup); const teemoPivot = new THREE.Group(); teemoPivot.rotation.y = TEEMO_FACE_Y; teemoGroup.add(teemoPivot);
    const wBuffGroup = new THREE.Group(); wBuffGroup.position.set(0, 0.2, 0); wBuffGroup.visible = false; const wRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 12, 32), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 })); wRingOuter.rotation.x = Math.PI / 2; wBuffGroup.add(wRingOuter); teemoGroup.add(wBuffGroup);
    const mobContainer = new THREE.Group(); scene.add(mobContainer); const projContainer = new THREE.Group(); scene.add(projContainer);
    const loader = new GLTFLoader(), gltfCache = new Map(), mobEntries = new Map(), activeDarts = [], activeArcs = [], activeBolts = [];
    let teemoRTemplate = null, teemoMixer = null, teemoClips = [], currentTeemoAction = null, currentTeemoKey = "", latestSeq = 0, skinLoadSeq = 0;

    const groundWithScale = (root, mul) => { root.scale.setScalar(mul); root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(root); if (Number.isFinite(b.min.y)) root.position.y -= b.min.y; };
    const findClip = (clips, res) => { for (const re of res) { const l = (clips || []).filter((c) => re.test(c.name || "") && c.tracks?.length); if (l.length) return l[0]; } return clips?.[0] || null; };
    const pickMobClip = (clips) => { if (!clips?.length) return null; const valid = clips.filter((c) => (c.tracks?.length || 0) > 0); if (!valid.length) return clips[0]; return valid.find((c) => /^attack1$/i.test((c.name || "").trim())) || valid.find((c) => /attack1/i.test(c.name || "")) || findClip(valid, [/^attack$/i, /attack/i, /spell1/i, /idle/i]); };
    const tryLoad = (url) => new Promise((res) => loader.load(encodeURI(url), (g) => res(g), undefined, () => res(null)));

    projectMobHeadHook = (id) => { const e = mobEntries.get(id); if (!e) return null; e.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(e.group); const v = new THREE.Vector3(e.group.position.x, (Number.isFinite(b.max.y) ? b.max.y : 1.3) + 0.25, e.group.position.z).project(camera); return { x: v.x * 0.5 + 0.5, y: -v.y * 0.5 + 0.5 }; };
    syncWBuffHook = (on) => { wBuffGroup.visible = Boolean(on); };
    syncPoisonAuraHook = (list) => { const map = new Map(); for (const m of list) { if (m.hp <= 0 || !m.dots?.length) continue; map.set(m.id, { hasE: m.dots.some((d) => (d.source || "E") === "E"), hasR: m.dots.some((d) => d.source === "R"), hasL: m.dots.some((d) => d.source === "LIANDRY") }); } for (const [id, entry] of mobEntries.entries()) { const s = map.get(id); entry.poisonRingE && (entry.poisonRingE.visible = Boolean(s?.hasE)); entry.poisonRingR && (entry.poisonRingR.visible = Boolean(s?.hasR)); entry.liandryRing && (entry.liandryRing.visible = Boolean(s?.hasL)); } };
    spawnChainLightning3DHook = (orderedMobs) => {
      const BOLT_LIFE = 0.55;
      const pts = [new THREE.Vector3(-1.6, 1.05, 0)];
      for (const m of orderedMobs) {
        const e = mobEntries.get(m.id);
        pts.push(e ? e.group.position.clone().add(new THREE.Vector3(0, 0.85, 0)) : new THREE.Vector3(2.0, 0.85, 0));
      }

      const up = new THREE.Vector3(0, 1, 0);
      const coreGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 8, 1, true);
      const glowGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 10, 1, true);

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const segCount = 5;
        const nodes = [];
        for (let s = 0; s <= segCount; s++) {
          const v = a.clone().lerp(b, s / segCount);
          if (s > 0 && s < segCount) {
            v.x += (Math.random() - 0.5) * 0.28;
            v.y += (Math.random() - 0.5) * 0.38;
            v.z += (Math.random() - 0.5) * 0.28;
          }
          nodes.push(v);
        }

        const segGroup = new THREE.Group();
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.98,
          depthWrite: false
        });
        const glowMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.52,
          depthWrite: false
        });

        for (let s = 0; s < nodes.length - 1; s++) {
          const p0 = nodes[s], p1 = nodes[s + 1];
          const dirVec = p1.clone().sub(p0);
          const len = dirVec.length();
          if (len < 0.001) continue;

          const mid = p0.clone().add(p1).multiplyScalar(0.5);
          const quat = new THREE.Quaternion().setFromUnitVectors(up, dirVec.normalize());

          const glowMesh = new THREE.Mesh(glowGeo, glowMat);
          glowMesh.position.copy(mid);
          glowMesh.quaternion.copy(quat);
          glowMesh.scale.set(1, len, 1);

          const coreMesh = new THREE.Mesh(coreGeo, coreMat);
          coreMesh.position.copy(mid);
          coreMesh.quaternion.copy(quat);
          coreMesh.scale.set(1, len, 1);

          segGroup.add(glowMesh, coreMesh);
        }

        projContainer.add(segGroup);
        activeBolts.push({
          group: segGroup,
          coreMat,
          glowMat,
          coreGeo,
          glowGeo,
          life: BOLT_LIFE,
          maxLife: BOLT_LIFE,
          flickerAcc: 0
        });
      }
    };

    const createDartMesh = (kind) => { const palette = { BA: { body: 0x84cc16, tip: 0xfef08a, fin: 0x4d7c0f, scale: 0.9 }, Q: { body: 0x38bdf8, tip: 0xe0f2fe, fin: 0x0284c7, scale: 1.2 }, E: { body: 0x22c55e, tip: 0xdcfce7, fin: 0x15803d, scale: 1.05 } }, p = palette[kind] || palette.BA, g = new THREE.Group(); const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.62, 10), new THREE.MeshStandardMaterial({ color: p.body, emissive: p.body, emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.3 })); shaft.rotation.z = -Math.PI / 2; shaft.position.x = -0.02; const tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 10), new THREE.MeshStandardMaterial({ color: p.tip, emissive: p.tip, emissiveIntensity: 0.65, metalness: 0.6, roughness: 0.2 })); tip.rotation.z = -Math.PI / 2; tip.position.x = 0.44; const finMat = new THREE.MeshStandardMaterial({ color: p.fin, emissive: p.fin, emissiveIntensity: 0.2, side: THREE.DoubleSide }), finGeo = new THREE.BoxGeometry(0.24, 0.2, 0.03), finA = new THREE.Mesh(finGeo, finMat); finA.position.x = -0.24; const finB = new THREE.Mesh(finGeo, finMat); finB.rotation.x = Math.PI / 2; finB.position.x = -0.24; const trail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.72, 8, 1, true), new THREE.MeshBasicMaterial({ color: p.body, transparent: true, opacity: 0.45, side: THREE.DoubleSide })); trail.rotation.z = Math.PI / 2; trail.position.x = -0.7; g.add(shaft, tip, finA, finB, trail); g.scale.setScalar(p.scale); return g; };
    spawnDartHook = (targetMob, kind, dur) => { const start = new THREE.Vector3(-1.6, 1.05, 0), entry = targetMob && mobEntries.get(targetMob.id), end = entry ? entry.group.position.clone().add(new THREE.Vector3(0, 0.75, 0)) : new THREE.Vector3(2.2, 0.75, 0), mesh = createDartMesh(kind); mesh.position.copy(start); mesh.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), end.clone().sub(start).normalize())); projContainer.add(mesh); activeDarts.push({ mesh, start, end, t: 0, dur }); };
    throwTeemoRHook = (targetMob, dur) => { const mesh = teemoRTemplate ? skeletonClone(teemoRTemplate.scene) : new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color: 0x84cc16 })); if (teemoRTemplate) mesh.scale.setScalar(UNIT_SCALE.teemoR); const entry = targetMob && mobEntries.get(targetMob.id), end = entry ? entry.group.position.clone().add(new THREE.Vector3(0, 0.65, 0)) : new THREE.Vector3(2.2, 0.65, 0), start = new THREE.Vector3(-1.6, 1.05, 0); mesh.position.copy(start); projContainer.add(mesh); activeArcs.push({ mesh, start, end, peak: 2.3, t: 0, dur }); };
    teemoPlayAnimHook = (mode) => { if (!teemoMixer || !teemoClips.length) return; const clip = mode === "idle" ? findClip(teemoClips, [/idle/i]) : mode === "spell1" ? findClip(teemoClips, [/spell1/i, /attack/i]) : mode === "spell2" ? findClip(teemoClips, [/spell2/i, /attack/i]) : mode === "spell4" ? findClip(teemoClips, [/spell4/i, /attack/i]) : [...teemoClips].filter((c) => /attack/i.test(c.name || "")).sort((a, b) => a.duration - b.duration)[0] || findClip(teemoClips, [/attack/i]); if (!clip) return; const isAtk = mode === "attack", key = `${mode}:${clip.name}`; if (!isAtk && currentTeemoKey === key && currentTeemoAction?.isRunning()) return; if (currentTeemoAction && currentTeemoAction.getClip() !== clip) currentTeemoAction.stop(); const act = teemoMixer.clipAction(clip); act.enabled = true; act.setEffectiveWeight(1); act.paused = false; if (isAtk) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = false; act.setEffectiveTimeScale(Math.max(1.0, (clip.duration || 0.4) / Math.min(1 / Math.max(0.2, getAs()), (clip.duration || 0.4) * 1.15))); act.reset().play(); } else { act.setLoop(THREE.LoopRepeat, Infinity); if (currentTeemoKey !== key) act.reset().play(); } currentTeemoAction = act; currentTeemoKey = key; };

    applySkin3DHook = async (skinId) => { const seq = ++skinLoadSeq, skin = SKINS[skinId] || SKINS.default, modelUrl = skin.modelUrl || SKINS.default.modelUrl, rModelUrl = skin.rModelUrl || SKINS.default.rModelUrl; let mainG = gltfCache.get(modelUrl); if (!mainG) { mainG = await tryLoad(modelUrl); if (mainG) gltfCache.set(modelUrl, mainG); } if (!mainG && skinId !== "default") { mainG = gltfCache.get(SKINS.default.modelUrl) || await tryLoad(SKINS.default.modelUrl); if (mainG) gltfCache.set(SKINS.default.modelUrl, mainG); } if (seq !== skinLoadSeq || !mainG) return; const cloned = skeletonClone(mainG.scene); teemoPivot.clear(); groundWithScale(cloned, UNIT_SCALE_BY_NAME.티모); teemoPivot.add(cloned); teemoClips = mainG.animations || []; teemoMixer = new THREE.AnimationMixer(cloned); currentTeemoAction = null; currentTeemoKey = ""; teemoPlayAnimHook("attack"); let rG = gltfCache.get(rModelUrl); if (!rG) { rG = await tryLoad(rModelUrl); if (rG) gltfCache.set(rModelUrl, rG); } if (!rG && skinId !== "default") { rG = gltfCache.get(SKINS.default.rModelUrl) || await tryLoad(SKINS.default.rModelUrl); if (rG) gltfCache.set(SKINS.default.rModelUrl, rG); } if (seq === skinLoadSeq) teemoRTemplate = rG || teemoRTemplate; };
    applySkin3DHook(state.equippedSkin);

    syncMobs3DHook = async (list, seq = spawnSeq) => {
      latestSeq = seq; const ids = new Set(list.map((m) => m.id));
      for (const [id, e] of mobEntries.entries()) if (!ids.has(id) && e.deathTimer <= 0) { mobContainer.remove(e.group); mobEntries.delete(id); }
      for (const m of list) {
        if (mobEntries.has(m.id)) continue;
        const group = new THREE.Group(), same = list.filter((x) => x.type === m.type), idx = same.findIndex((x) => x.id === m.id);
        group.position.set(m.isBoss ? 2.1 : (m.type === "siege" ? 2.7 : (m.type === "melee" ? 0.5 : 1.9)), 0, m.isBoss || m.type === "siege" ? 0 : ([-1.8, 0, 1.8][idx] ?? 0));
        group.rotation.y = MOB_FACE_Y; mobContainer.add(group);
        const baseR = m.isBoss ? 1.3 : 0.85, innerR = baseR * 0.78, innerTube = 0.065, outerTube = 0.07, ringGap = 0.025, outerR = innerR + innerTube + outerTube + ringGap;
        const liandryRing = new THREE.Mesh(new THREE.TorusGeometry(innerR * 0.68, 0.055, 10, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })); liandryRing.rotation.x = Math.PI / 2; liandryRing.position.y = 0.10; liandryRing.visible = false; group.add(liandryRing);
        const poisonRingE = new THREE.Mesh(new THREE.TorusGeometry(innerR, innerTube, 10, 28), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.92 })); poisonRingE.rotation.x = Math.PI / 2; poisonRingE.position.y = 0.12; poisonRingE.visible = false; group.add(poisonRingE);
        const poisonRingR = new THREE.Mesh(new THREE.TorusGeometry(outerR, outerTube, 10, 28), new THREE.MeshBasicMaterial({ color: 0xa3e635, transparent: true, opacity: 0.88 })); poisonRingR.rotation.x = Math.PI / 2; poisonRingR.position.y = 0.13; poisonRingR.visible = false; group.add(poisonRingR);
        const entry = { group, liandryRing, poisonRingE, poisonRingR, mixer: null, clips: [], deathTimer: 0 }; mobEntries.set(m.id, entry);
        let p = gltfCache.get(m.file); if (!p) { p = tryLoad(MODEL_BASE + m.file); if (!m.isBoss) gltfCache.set(m.file, p); }
        const g = await p; if (seq !== latestSeq) return;
        if (!g) { const fb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.9), new THREE.MeshStandardMaterial({ color: m.isBoss ? 0xef4444 : 0x3b82f6 })); fb.position.y = 0.55; group.add(fb); continue; }
        const clone = skeletonClone(g.scene); groundWithScale(clone, m.isBoss ? Math.max(1.1, UNIT_SCALE_BY_NAME[m.key] ?? UNIT_SCALE.bossDefault) : (UNIT_SCALE[m.type] ?? 0.9));
        group.add(clone); entry.clips = g.animations || []; if (entry.clips.length) { entry.mixer = new THREE.AnimationMixer(clone); const c = pickMobClip(entry.clips); if (c) { const a = entry.mixer.clipAction(c); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); } }
      }
    };
    mobDeath3DHook = (m) => { const e = mobEntries.get(m.id); if (e) { e.deathTimer = 0.7; e.liandryRing && (e.liandryRing.visible = false); e.poisonRingE && (e.poisonRingE.visible = false); e.poisonRingR && (e.poisonRingR.visible = false); } };

    const resize = () => { const r = host.getBoundingClientRect(); if (r.width < 10 || r.height < 10) return; const w = Math.floor(r.width), h = Math.floor(r.height); renderer.setSize(w, h, false); camera.aspect = w / h; if (camera.aspect < 1.45) { camera.position.set(0.2, 4.9, 9.2); camera.lookAt(0.2, -0.25, 0); } else { camera.position.set(0.2, 4.4, 8.4); camera.lookAt(0.2, 0.25, 0); } camera.updateProjectionMatrix(); };
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => resize()).observe(host);
    window.addEventListener("resize", resize); resize(); spawnWaveGroup(); renderUI(); showOfflineRewardModalIfAny();

    let p = performance.now();
    (function rLoop(now) {
      try {
        const dt = Math.min(0.05, Math.max(0, (now - p) / 1000)) * speedMul;
        p = now;
        teemoMixer?.update(dt);
        if (wBuffGroup.visible) wBuffGroup.rotation.y += dt * 3.5;
        for (let i = activeDarts.length - 1; i >= 0; i--) { const d = activeDarts[i]; d.t += dt; d.mesh.position.lerpVectors(d.start, d.end, Math.min(1, d.t / d.dur)); if (d.t >= d.dur) { projContainer.remove(d.mesh); activeDarts.splice(i, 1); } }
        for (let i = activeArcs.length - 1; i >= 0; i--) { const a = activeArcs[i]; a.t += dt; const k = Math.min(1, a.t / a.dur); a.mesh.position.lerpVectors(a.start, a.end, k); a.mesh.position.y += 4 * a.peak * k * (1 - k); a.mesh.rotation.z -= dt * 11; if (k >= 1) { projContainer.remove(a.mesh); activeArcs.splice(i, 1); } }
        for (let i = activeBolts.length - 1; i >= 0; i--) {
          const b = activeBolts[i];
          b.life -= dt;
          b.flickerAcc += dt;
          const ratio = Math.max(0, b.life / b.maxLife);
          const pulse = 0.72 + 0.28 * Math.sin(b.flickerAcc * 48);
          b.coreMat.opacity = ratio * pulse;
          b.glowMat.opacity = ratio * 0.55 * pulse;
          const s = 0.85 + 0.35 * pulse;
          b.group.scale.set(s, 1, s);

          if (b.life <= 0) {
            projContainer.remove(b.group);
            b.coreGeo.dispose();
            b.glowGeo.dispose();
            b.coreMat.dispose();
            b.glowMat.dispose();
            activeBolts.splice(i, 1);
          }
        }
        for (const [id, e] of mobEntries.entries()) { e.mixer?.update(dt); if (e.liandryRing?.visible) e.liandryRing.rotation.z += dt * 6.0; if (e.poisonRingE?.visible) e.poisonRingE.rotation.z += dt * 4.8; if (e.poisonRingR?.visible) e.poisonRingR.rotation.z -= dt * 2.6; if (e.deathTimer > 0) { e.deathTimer -= dt; e.group.scale.setScalar(Math.max(0.05, e.deathTimer / 0.7)); if (e.deathTimer <= 0) { mobContainer.remove(e.group); mobEntries.delete(id); } } }
        camera.position.x = 0.2 + (shake > 0 ? (Math.random() - 0.5) * 0.25 : 0);
        renderer.render(scene, camera);
      } catch (err) {
        console.error("[teemo rLoop error]", err);
      }
      requestAnimationFrame(rLoop);
    })(p);
  }

  if (hub.pageType === "teemo") {
    document.querySelectorAll(".tab-btn").forEach((btn) => btn.addEventListener("click", () => { const t = btn.dataset.tab; document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn)); document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === "pane-" + t)); }));
    document.getElementById("sk-q")?.addEventListener("click", castQ); document.getElementById("sk-w")?.addEventListener("click", castW); document.getElementById("sk-e")?.addEventListener("click", toggleE); document.getElementById("sk-r")?.addEventListener("click", castR);
    document.getElementById("btn-boss-toggle")?.addEventListener("click", toggleBossChallenge);
    document.getElementById("btn-skin-happy_elf")?.addEventListener("click", () => handleSkinButtonClick("happy_elf"));
    document.getElementById("btn-skin-recon_squad")?.addEventListener("click", () => handleSkinButtonClick("recon_squad"));
    document.getElementById("btn-skin-badger")?.addEventListener("click", () => handleSkinButtonClick("badger"));
    window.addEventListener("keydown", (e) => { const k = e.key.toLowerCase(); if (k === "q") castQ(); else if (k === "w") castW(); else if (k === "e") toggleE(); else if (k === "r") castR(); });
    const bindUpg = (id, key, fn) => document.getElementById("upg-" + id)?.addEventListener("click", () => { const c = fn(); if (c !== null && state.gold >= c) { state.gold -= c; state[key] += 1; renderUI(); schedulePersist(); } });
    bindUpg("ad", "lvAd", costAd); bindUpg("as", "lvAs", costAs); bindUpg("cdmg", "lvCritDmg", costCritDmg);
    bindUpg("crit", "lvCrit", costCrit); bindUpg("cdr", "lvCdr", costCdr); bindUpg("gold", "lvGold", costGold);
    for (const [k, key, maxLv, base] of [["q", "skQ", 5, 80], ["w", "skW", 5, 80], ["e", "skE", 5, 80], ["r", "skR", 3, 140]]) {
      document.getElementById("sk-up-" + k)?.addEventListener("click", () => { const c = skillUpCost(state[key], maxLv, base); if (c !== null && state.gold >= c) { state.gold -= c; state[key] += 1; renderUI(); schedulePersist(); } });
    }
    document.addEventListener("visibilitychange", () => { if (!state.hasEntered) return; if (document.hidden) { touchLastActive(); hub.persistActiveBundle(); syncRankingPeriodicIfChanged(false); } else { collectOfflineRewardIfDue(); flushPendingWaveRecords(); renderUI(); showOfflineRewardModalIfAny(); } });
    window.addEventListener("pagehide", () => {
      if (!state.hasEntered) return;
      touchLastActive();
      hub.persistActiveBundle();
      if (state.waveSet > lastRecordedWave && !recordedWaves.has(state.waveSet)) {
        recordWaveCleared(state.waveSet, state.cs, state.ownedSkins);
      } else {
        flushPendingWaveRecords();
      }
    });
  }

  hub.registerGame("teemo", {
    onUserDataLoaded(ctx) {
      recordedWaves.clear();
      let maxRecWave = 0;
      let maxRecCs = -1;
      for (const r of ctx?.records || []) {
        if ((r.game_type || "word") === "teemo") {
          const w = Number(r.clear_seconds) || 0;
          if (w > 0) {
            recordedWaves.add(w);
            if (w > maxRecWave) maxRecWave = w;
          }
          const c = Number(r.attempts) || 0;
          if (c > maxRecCs) maxRecCs = c;
        }
      }
      lastRecordedWave = maxRecWave;
      lastRecordedCs = maxRecCs;
      if (ctx?.savedGame) applySavedState(ctx.savedGame);

      const savedWave = Math.max(1, Number(ctx?.savedGame?.waveSet) || state.waveSet || 1);
      if (state.hasEntered && savedWave >= 4 && !recordedWaves.has(savedWave)) {
        recordWaveCleared(savedWave, state.cs, state.ownedSkins, true);
      } else {
        flushPendingWaveRecords();
      }

      updateLobbyBadge(ctx?.savedGame || ctx?.records);
      renderUI();
    },
    applySavedState,
    getSnapshot: () => ({ ...state, lastActiveAt: state.hasEntered ? (state.lastActiveAt || Date.now()) : 0, updatedAt: Date.now() }),
    updateLobbyBadge(saved) {
      const badge = document.getElementById("badge-teemo"); if (!badge) return;
      if (!saved?.hasEntered) { badge.textContent = "새 판"; badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5"; return; }
      const w = Math.max(1, Number(saved?.waveSet) || 1);
      badge.textContent = `진행 중 (웨이브${w})`; badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-lime-600/25 text-lime-300 border border-lime-500/40 font-bold mb-1.5";
    },
    renderAll() {
      const firstEnter = !state.hasEntered; state.hasEntered = true;
      if (firstEnter) { touchLastActive(); hub.persistActiveBundle(); } else collectOfflineRewardIfDue();
      flushPendingWaveRecords();
      startRankSyncTimer(); renderUI();
      initEngineOnce().catch((e) => setLog("3D 초기화 실패: " + (e?.message || e)));
      showOfflineRewardModalIfAny();
    },
    needsForfeit: () => false,
    getHelpContent: () => ({ title: "티모키우기 규칙", html: "<p>6칸 슬롯과 상하위 조합식(중복 구매 및 특수능력 중첩 방지)을 지원하는 3D 방치형 자동전투 게임입니다.</p>" })
  });
})();
