(function () {
  const hub = window.GameHub;
  if (!hub) return;

  const CHOSEONG_TABLE = [
    ["ㄱ"], ["ㄱ", "ㄱ"], ["ㄴ"], ["ㄷ"], ["ㄷ", "ㄷ"],
    ["ㄹ"], ["ㅁ"], ["ㅂ"], ["ㅂ", "ㅂ"], ["ㅅ"],
    ["ㅅ", "ㅅ"], ["ㅇ"], ["ㅈ"], ["ㅈ", "ㅈ"], ["ㅊ"],
    ["ㅋ"], ["ㅌ"], ["ㅍ"], ["ㅎ"]
  ];
  const JUNGSEONG_TABLE = [
    ["ㅏ"], ["ㅏ", "ㅣ"], ["ㅑ"], ["ㅑ", "ㅣ"], ["ㅓ"],
    ["ㅓ", "ㅣ"], ["ㅕ"], ["ㅕ", "ㅣ"], ["ㅗ"], ["ㅗ", "ㅏ"],
    ["ㅗ", "ㅏ", "ㅣ"], ["ㅗ", "ㅣ"], ["ㅛ"], ["ㅜ"], ["ㅜ", "ㅓ"],
    ["ㅜ", "ㅓ", "ㅣ"], ["ㅜ", "ㅣ"], ["ㅠ"], ["ㅡ"], ["ㅡ", "ㅣ"],
    ["ㅣ"]
  ];
  const JONGSEONG_TABLE = [
    [],
    ["ㄱ"], ["ㄱ", "ㄱ"], ["ㄱ", "ㅅ"], ["ㄴ"], ["ㄴ", "ㅈ"],
    ["ㄴ", "ㅎ"], ["ㄷ"], ["ㄹ"], ["ㄹ", "ㄱ"], ["ㄹ", "ㅁ"],
    ["ㄹ", "ㅂ"], ["ㄹ", "ㅅ"], ["ㄹ", "ㅌ"], ["ㄹ", "ㅍ"], ["ㄹ", "ㅎ"],
    ["ㅁ"], ["ㅂ"], ["ㅂ", "ㅅ"], ["ㅅ"], ["ㅅ", "ㅅ"],
    ["ㅇ"], ["ㅈ"], ["ㅊ"], ["ㅋ"], ["ㅌ"],
    ["ㅍ"], ["ㅎ"]
  ];
  const BASIC_CONSONANTS = ["ㄱ", "ㄴ", "ㄷ", "ㄹ", "ㅁ", "ㅂ", "ㅅ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
  const BASIC_VOWELS = ["ㅏ", "ㅑ", "ㅓ", "ㅕ", "ㅗ", "ㅛ", "ㅜ", "ㅠ", "ㅡ", "ㅣ"];
  const ALL_BASIC_JAMOS = new Set([...BASIC_CONSONANTS, ...BASIC_VOWELS]);
  const CONSONANT_SET = new Set(BASIC_CONSONANTS);
  const VOWEL_SET = new Set(BASIC_VOWELS);

  function decomposeHangulWord(str, strictSyllableOnly = true) {
    if (!str || typeof str !== "string") return null;
    const result = [];
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code >= 0xAC00 && code <= 0xD7A3) {
        const offset = code - 0xAC00;
        const choIdx = Math.floor(offset / (21 * 28));
        const jungIdx = Math.floor((offset % (21 * 28)) / 28);
        const jongIdx = offset % 28;
        result.push(...CHOSEONG_TABLE[choIdx]);
        result.push(...JUNGSEONG_TABLE[jungIdx]);
        if (jongIdx > 0) result.push(...JONGSEONG_TABLE[jongIdx]);
      } else if (!strictSyllableOnly && ALL_BASIC_JAMOS.has(str[i])) {
        result.push(str[i]);
      } else {
        return null;
      }
    }
    return result;
  }

  const CHO_COMPOSE_MAP = {
    "ㄱ": 0, "ㄱㄱ": 1, "ㄴ": 2, "ㄷ": 3, "ㄷㄷ": 4,
    "ㄹ": 5, "ㅁ": 6, "ㅂ": 7, "ㅂㅂ": 8, "ㅅ": 9,
    "ㅅㅅ": 10, "ㅇ": 11, "ㅈ": 12, "ㅈㅈ": 13, "ㅊ": 14,
    "ㅋ": 15, "ㅌ": 16, "ㅍ": 17, "ㅎ": 18
  };
  const JUNG_COMPOSE_MAP = {
    "ㅏ": 0, "ㅏㅣ": 1, "ㅑ": 2, "ㅑㅣ": 3, "ㅓ": 4,
    "ㅓㅣ": 5, "ㅕ": 6, "ㅕㅣ": 7, "ㅗ": 8, "ㅗㅏ": 9,
    "ㅗㅏㅣ": 10, "ㅗㅣ": 11, "ㅛ": 12, "ㅜ": 13, "ㅜㅓ": 14,
    "ㅜㅓㅣ": 15, "ㅜㅣ": 16, "ㅠ": 17, "ㅡ": 18, "ㅡㅣ": 19,
    "ㅣ": 20
  };
  const JONG_COMPOSE_MAP = {
    "ㄱ": 1, "ㄱㄱ": 2, "ㄱㅅ": 3, "ㄴ": 4, "ㄴㅈ": 5,
    "ㄴㅎ": 6, "ㄷ": 7, "ㄹ": 8, "ㄹㄱ": 9, "ㄹㅁ": 10,
    "ㄹㅂ": 11, "ㄹㅅ": 12, "ㄹㅌ": 13, "ㄹㅍ": 14, "ㄹㅎ": 15,
    "ㅁ": 16, "ㅂ": 17, "ㅂㅅ": 18, "ㅅ": 19, "ㅅㅅ": 20,
    "ㅇ": 21, "ㅈ": 22, "ㅊ": 23, "ㅋ": 24, "ㅌ": 25,
    "ㅍ": 26, "ㅎ": 27
  };

  function composeHangulFromJamos(jamos) {
    let out = "";
    let i = 0;
    const n = jamos.length;
    while (i < n) {
      if (!CONSONANT_SET.has(jamos[i])) {
        out += jamos[i];
        i += 1;
        continue;
      }
      let choStr = jamos[i];
      let choIdx = CHO_COMPOSE_MAP[choStr];
      let step = 1;
      if (i + 1 < n && CONSONANT_SET.has(jamos[i + 1]) && (i + 2 < n && VOWEL_SET.has(jamos[i + 2]))) {
        const dCho = jamos[i] + jamos[i + 1];
        if (CHO_COMPOSE_MAP[dCho] !== undefined) {
          choStr = dCho;
          choIdx = CHO_COMPOSE_MAP[dCho];
          step = 2;
        }
      }
      if (i + step >= n || !VOWEL_SET.has(jamos[i + step])) {
        out += choStr;
        i += step;
        continue;
      }
      i += step;
      let jungIdx = JUNG_COMPOSE_MAP[jamos[i]];
      let vStep = 1;
      if (i + 2 < n && VOWEL_SET.has(jamos[i + 1]) && VOWEL_SET.has(jamos[i + 2])) {
        const triV = jamos[i] + jamos[i + 1] + jamos[i + 2];
        if (JUNG_COMPOSE_MAP[triV] !== undefined) {
          jungIdx = JUNG_COMPOSE_MAP[triV];
          vStep = 3;
        }
      }
      if (vStep === 1 && i + 1 < n && VOWEL_SET.has(jamos[i + 1])) {
        const diV = jamos[i] + jamos[i + 1];
        if (JUNG_COMPOSE_MAP[diV] !== undefined) {
          jungIdx = JUNG_COMPOSE_MAP[diV];
          vStep = 2;
        }
      }
      i += vStep;
      let jongIdx = 0;
      if (i < n && CONSONANT_SET.has(jamos[i])) {
        if (i + 1 < n && CONSONANT_SET.has(jamos[i + 1]) && (i + 2 >= n || !VOWEL_SET.has(jamos[i + 2]))) {
          const dJong = jamos[i] + jamos[i + 1];
          if (JONG_COMPOSE_MAP[dJong] !== undefined) {
            jongIdx = JONG_COMPOSE_MAP[dJong];
            i += 2;
          }
        }
        if (jongIdx === 0 && (i + 1 >= n || !VOWEL_SET.has(jamos[i + 1]))) {
          const sJong = jamos[i];
          if (JONG_COMPOSE_MAP[sJong] !== undefined) {
            jongIdx = JONG_COMPOSE_MAP[sJong];
            i += 1;
          }
        }
      }
      out += String.fromCharCode(0xAC00 + (choIdx * 21 + jungIdx) * 28 + jongIdx);
    }
    return out;
  }

  const RAW_TWO_CHAR_NOUNS = [
    "갈비", "모래", "고래", "다래", "노래", "미래", "모자", "사자", "바위", "가위",
    "더위", "추위", "기차", "마차", "치마", "피자", "라면", "우산", "구름", "바람",
    "사람", "사랑", "자랑", "가방", "지붕", "단추", "만두", "호두", "자두", "포도",
    "토끼", "까치", "참새", "제비", "나비", "거미", "모기", "파리", "개미", "매미",
    "메기", "문어", "조개", "소라", "새우", "미역", "김치", "두부", "국수", "만화",
    "동화", "영화", "전화", "대화", "평화", "문화", "과학", "수학", "국어", "영어",
    "미술", "음악", "체육", "도덕", "사회", "역사", "지리", "지구", "우주", "태양",
    "달님", "별빛", "햇빛", "눈빛", "물빛", "달밤", "가을", "겨울", "봄비", "단비",
    "이슬", "서리", "얼음", "눈꽃", "꽃잎", "숲속", "강물", "호수", "연못", "폭포",
    "동굴", "언덕", "능선", "사막", "항구", "등대", "선박", "전철", "여우", "늑대",
    "사슴", "노루", "산양", "염소", "돼지", "오리", "거위", "백조", "상어", "갈치",
    "조기", "멸치", "연어", "참치", "붕어", "잉어", "송어", "장어", "지네", "자라",
    "수박", "참외", "딸기", "사과", "살구", "앵두", "버찌", "석류", "감자", "당근",
    "양파", "마늘", "생강", "고추", "피망", "오이", "호박", "가지", "배추", "상추",
    "부추", "버섯", "숙주", "무청", "보리", "수수", "기장", "녹두", "팥죽", "완두",
    "은행", "단풍", "낙엽", "장미", "국화", "백합", "연꽃", "수련", "동백", "매화",
    "책상", "의자", "칠판", "분필", "교실", "학교", "교문", "복도", "옥상", "서점",
    "약국", "병원", "의원", "치과", "안과", "내과", "외과", "시장", "가게", "식당",
    "빵집", "꽃집", "극장", "공연", "선물", "편지", "엽서", "일기", "수첩", "공책",
    "연필", "필통", "주말", "명절", "추석", "설날", "생일", "소풍", "여행", "휴가",
    "방학", "낚시", "등산", "축구", "야구", "농구", "배구", "탁구", "수영", "운동",
    "공원", "광장", "골목", "도로", "터널", "교량", "육교", "보도", "공항", "위성",
    "로켓", "비행", "화물", "여객", "가슴", "마음", "기분", "생각", "느낌", "표정",
    "미소", "웃음", "눈물", "한숨", "목숨", "생명", "건강", "음식", "반찬", "국물",
    "찌개", "구이", "볶음", "조림", "무침", "나물", "김밥", "떡국", "송편", "식혜",
    "녹차", "홍차", "우유", "주스", "커피", "한글", "신발", "달빛", "날개", "안개",
    "번개", "천둥", "계곡", "정상", "평야", "초원", "밀림", "정글", "가로", "세로",
    "높이", "깊이", "넓이", "무게", "부피", "온도", "습도", "속도", "각도", "거리",
    "방향", "위치", "장소", "공간", "시간", "세월", "순간", "찰나", "영원", "과거",
    "현재", "장래", "희망", "소망", "꿈길", "목표", "계획", "준비", "시작", "출발",
    "도착", "과정", "결과", "성공", "실패", "노력", "최선", "열정", "용기", "지혜",
    "지식", "정보", "자료", "문서", "기록", "역할", "책임", "의무", "권리", "규칙",
    "질서", "약속", "신뢰", "믿음", "우정", "정성", "배려", "존중", "칭찬", "격려",
    "위로", "도움", "봉사", "나눔", "기부", "가족", "부모", "자녀", "형제", "자매",
    "남매", "부부", "친척", "이웃", "친구", "동료", "선배", "후배", "스승", "제자",
    "손님", "주인", "국민", "시민", "주민", "농부", "어부", "의사", "교사", "학생",
    "작가", "화가", "가수", "배우", "선수", "감독", "코치", "심판", "경찰", "소방",
    "군인", "판사", "검사", "장갑", "양말", "안경", "시계", "반지", "팔찌", "지갑",
    "열쇠", "거울", "빗살", "수건", "비누", "칫솔", "치약", "샴푸", "휴지", "걸레",
    "냄비", "접시", "그릇", "수저", "도마", "식탁", "소파", "침대", "이불", "베개",
    "옷장", "서랍", "창문", "현관", "마당", "정원", "기둥", "벽돌", "철근", "유리",
    "종이", "나무", "가죽", "비단", "면직", "털실", "구리", "철강", "금속", "보석",
    "진주", "수정", "석탄", "석유", "가스", "전기", "전력", "전선", "전구", "전지",
    "자석", "렌즈", "지도", "달력", "저울", "자루", "상자", "봉투", "과자", "사탕",
    "젤리", "도넛", "식빵", "쌀밥", "잡곡", "현미", "찹쌀", "설탕", "소금", "간장",
    "된장", "식초", "기름", "참깨", "들깨", "땅콩", "밤톨", "봄날", "여름", "새벽",
    "아침", "점심", "저녁", "한밤", "자정", "정오", "황혼", "여명", "일출", "일몰",
    "월식", "일식", "유성", "혜성", "행성", "항성", "은하", "성운", "중력", "압력",
    "마찰", "진동", "파동", "소리", "빛깔", "색깔", "무늬", "모양", "형태", "크기",
    "길이", "두께", "농도", "밀도", "산소", "수소", "질소", "탄소", "헬륨", "철분",
    "칼슘", "단백", "지방", "수분", "영양", "질병", "감기", "발열", "기침", "두통",
    "복통", "상처", "치료", "수술", "처방", "복용", "주사", "예방", "검진", "진찰",
    "입원", "퇴원", "구급", "응급", "안전", "위험", "사고", "재난", "화재", "홍수",
    "가뭄", "태풍", "지진", "해일", "폭설", "한파", "폭염", "황사", "오염", "환경",
    "자연", "생태", "보호", "보존", "절약", "재활", "자원", "발전", "풍력", "수력",
    "관심", "산맥", "불꽃", "닭발", "발끝", "혈관", "활극", "관광", "왕관", "활짝"
  ];

  const DICTIONARY_BY_LENGTH = { 5: [], 6: [], 7: [] };
  (function buildDictionary() {
    const seen = new Set();
    for (const word of RAW_TWO_CHAR_NOUNS) {
      if (seen.has(word) || word.length !== 2) continue;
      const jamos = decomposeHangulWord(word, true);
      if (!jamos) continue;
      if ([5, 6, 7].includes(jamos.length)) {
        seen.add(word);
        DICTIONARY_BY_LENGTH[jamos.length].push(word);
      }
    }
  })();

  function createWordStats() {
    return {
      played: 0,
      wins: 0,
      currentStreak: 0,
      maxStreak: 0,
      totalAttempts: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      byLength: {
        5: { played: 0, wins: 0, totalAttempts: 0 },
        6: { played: 0, wins: 0, totalAttempts: 0 },
        7: { played: 0, wins: 0, totalAttempts: 0 }
      }
    };
  }

  const wordState = {
    mode: "random",
    targetLength: 6,
    targetWord: "",
    targetJamos: [],
    maxRows: 6,
    guesses: [],
    gameOver: false,
    won: false,
    jamoStatusMap: {},
    updatedAt: 0,
    stats: createWordStats()
  };

  function rebuildStatsFromRecords(rows) {
    const nextStats = createWordStats();
    for (const r of rows) {
      if ((r.game_type || "word") !== "word") continue;
      const won = Boolean(r.is_win);
      const lenKey = [5, 6, 7].includes(Number(r.mode))
        ? Number(r.mode)
        : decomposeHangulWord(r.target_word || "", true)?.length;
      const att = Number(r.attempts) || 6;

      nextStats.played += 1;
      nextStats.totalAttempts += att;
      if (lenKey && nextStats.byLength[lenKey]) {
        nextStats.byLength[lenKey].played += 1;
        nextStats.byLength[lenKey].totalAttempts += att;
        if (won) nextStats.byLength[lenKey].wins += 1;
      }
      if (won) {
        nextStats.wins += 1;
        nextStats.currentStreak += 1;
        if (nextStats.currentStreak > nextStats.maxStreak) {
          nextStats.maxStreak = nextStats.currentStreak;
        }
        if (att >= 1 && att <= 6) {
          nextStats.distribution[att] = (nextStats.distribution[att] || 0) + 1;
        }
      } else {
        nextStats.currentStreak = 0;
      }
    }
    wordState.stats = nextStats;
    try {
      const uid = hub.getCurrentUser()?.id;
      localStorage.setItem(hub.getStorageKey("word_stats", uid), JSON.stringify(nextStats));
    } catch (_) {}
  }

  function evaluateWordGuess(guessJamos, targetJamos) {
    const len = targetJamos.length;
    const statuses = new Array(len).fill("absent");
    const counts = {};
    for (let i = 0; i < len; i++) {
      if (guessJamos[i] === targetJamos[i]) statuses[i] = "correct";
      else counts[targetJamos[i]] = (counts[targetJamos[i]] || 0) + 1;
    }
    for (let i = 0; i < len; i++) {
      if (statuses[i] === "correct") continue;
      const ch = guessJamos[i];
      if (counts[ch] > 0) {
        statuses[i] = "present";
        counts[ch]--;
      }
    }
    return statuses;
  }

  function updateWordKeyStatus(guessJamos, statuses) {
    const prio = { correct: 3, present: 2, absent: 1 };
    for (let i = 0; i < guessJamos.length; i++) {
      const ch = guessJamos[i];
      const st = statuses[i];
      if (!wordState.jamoStatusMap[ch] || prio[st] > prio[wordState.jamoStatusMap[ch]]) {
        wordState.jamoStatusMap[ch] = st;
      }
    }
  }

  function createFreshWordGame(mode = wordState.mode, shouldPersist = true, shouldRender = true) {
    wordState.mode = mode;
    wordState.targetLength = mode === "random"
      ? [5, 6, 7][Math.floor(Math.random() * 3)]
      : parseInt(mode, 10);

    const pool = DICTIONARY_BY_LENGTH[wordState.targetLength];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    wordState.targetWord = pick;
    wordState.targetJamos = decomposeHangulWord(pick, true);
    wordState.guesses = [];
    wordState.gameOver = false;
    wordState.won = false;
    wordState.jamoStatusMap = {};
    wordState.updatedAt = Date.now();

    if (shouldRender && hub.pageType === "word") {
      const input = document.getElementById("word-input");
      if (input) {
        input.value = "";
        input.disabled = false;
      }
      const subBtn = document.getElementById("btn-word-submit");
      if (subBtn) subBtn.disabled = false;
      document.getElementById("btn-clear-word-input")?.classList.add("hidden");
      renderWordBoard();
      renderWordKeyboard();
      updateWordLivePreview("");
    }
    if (shouldPersist) hub.persistActiveBundle();
  }

  function renderWordBoard() {
    const badgeLen = document.getElementById("word-badge-len");
    if (badgeLen) badgeLen.textContent = `${wordState.targetLength}칸`;
    document.querySelectorAll(".mode-btn").forEach((b) => {
      b.className = b.dataset.mode === wordState.mode
        ? "mode-btn px-2 py-1 rounded-lg font-bold transition bg-zinc-700 text-white whitespace-nowrap"
        : "mode-btn px-2 py-1 rounded-lg font-bold transition text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const cols = wordState.targetLength;
    const boardEl = document.getElementById("word-board");
    if (!boardEl) return;
    boardEl.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    boardEl.innerHTML = "";
    const fontCls = cols === 7 ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl";

    for (let r = 0; r < wordState.maxRows; r++) {
      const g = wordState.guesses[r];
      for (let c = 0; c < cols; c++) {
        const tile = document.createElement("div");
        tile.id = `wtile-${r}-${c}`;
        tile.className = `tile ${fontCls}`;
        if (g) {
          tile.textContent = g.jamos[c];
          tile.classList.add(g.statuses[c]);
        }
        boardEl.appendChild(tile);
      }
    }

    const input = document.getElementById("word-input");
    if (input) input.disabled = wordState.gameOver;
    const subBtn = document.getElementById("btn-word-submit");
    if (subBtn) subBtn.disabled = wordState.gameOver;
  }

  function updateWordLivePreview(raw) {
    if (hub.pageType !== "word" || wordState.gameOver) return;
    const trimmed = raw.trim();
    document.getElementById("btn-clear-word-input")?.classList.toggle("hidden", trimmed.length === 0);
    const activeRow = wordState.guesses.length;
    const cols = wordState.targetLength;
    const jamos = decomposeHangulWord(trimmed, false) || [];

    if (activeRow < wordState.maxRows) {
      for (let c = 0; c < cols; c++) {
        const tile = document.getElementById(`wtile-${activeRow}-${c}`);
        if (!tile) continue;
        const ch = jamos[c] || "";
        if (tile.textContent !== ch) {
          tile.textContent = ch;
          if (ch) {
            tile.classList.add("filled", "tile-pop");
            setTimeout(() => tile.classList.remove("tile-pop"), 170);
          } else {
            tile.classList.remove("filled");
          }
        }
      }
    }

    const tokensEl = document.getElementById("jamo-preview-tokens");
    if (tokensEl) {
      tokensEl.innerHTML = "";
      if (jamos.length === 0) {
        tokensEl.innerHTML = '<span class="text-xs text-zinc-500">두 글자 단어를 입력하면 자모로 자동 분해됩니다</span>';
      } else {
        jamos.forEach((jm, idx) => {
          const chip = document.createElement("span");
          chip.className = `inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-extrabold border ${
            idx >= cols ? "bg-rose-950/70 border-rose-500/60 text-rose-300" : "bg-zinc-800 border-zinc-700 text-white"
          }`;
          chip.textContent = jm;
          tokensEl.appendChild(chip);
        });
      }
    }

    const badge = document.getElementById("jamo-count-badge");
    if (badge) {
      badge.textContent = `${jamos.length} / ${cols}`;
      badge.className = jamos.length === cols
        ? "text-xs font-extrabold px-2 py-0.5 rounded-lg bg-emerald-600/25 text-emerald-400 border border-emerald-500/40 shrink-0"
        : jamos.length > cols
          ? "text-xs font-extrabold px-2 py-0.5 rounded-lg bg-rose-600/25 text-rose-400 border border-rose-500/40 shrink-0"
          : "text-xs font-extrabold px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-400 shrink-0";
    }
  }

  function renderWordKeyboard() {
    const cWrap = document.getElementById("kb-consonants");
    const vWrap = document.getElementById("kb-vowels");
    if (!cWrap || !vWrap) return;
    cWrap.innerHTML = "";
    vWrap.innerHTML = "";

    const appendKeys = (list, targetWrap) => {
      list.forEach((ch) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `jamo-key h-10 sm:h-11 text-sm sm:text-base ${wordState.jamoStatusMap[ch] || ""}`;
        btn.textContent = ch;
        btn.addEventListener("click", () => {
          if (wordState.gameOver) return;
          const input = document.getElementById("word-input");
          if (!input) return;
          const cur = decomposeHangulWord(input.value.trim(), false) || [];
          if (cur.length >= wordState.targetLength) {
            hub.showToast(`최대 ${wordState.targetLength}자모까지 입력할 수 있습니다.`);
            return;
          }
          cur.push(ch);
          input.value = composeHangulFromJamos(cur);
          updateWordLivePreview(input.value);
        });
        targetWrap.appendChild(btn);
      });
    };

    appendKeys(BASIC_CONSONANTS, cWrap);
    appendKeys(BASIC_VOWELS, vWrap);
  }

  function shakeWordRow() {
    const r = wordState.guesses.length;
    for (let c = 0; c < wordState.targetLength; c++) {
      const tile = document.getElementById(`wtile-${r}-${c}`);
      if (tile) {
        tile.classList.remove("row-shake");
        void tile.offsetWidth;
        tile.classList.add("row-shake");
      }
    }
  }

  async function recordWordOutcome(won, attemptsCount) {
    const att = won ? attemptsCount : Math.max(1, wordState.guesses.length || 6);
    const lenKey = wordState.targetLength;
    wordState.stats.played += 1;
    wordState.stats.totalAttempts += att;
    if (wordState.stats.byLength[lenKey]) {
      wordState.stats.byLength[lenKey].played += 1;
      wordState.stats.byLength[lenKey].totalAttempts += att;
      if (won) wordState.stats.byLength[lenKey].wins += 1;
    }
    if (won) {
      wordState.stats.wins += 1;
      wordState.stats.currentStreak += 1;
      if (wordState.stats.currentStreak > wordState.stats.maxStreak) {
        wordState.stats.maxStreak = wordState.stats.currentStreak;
      }
      wordState.stats.distribution[attemptsCount] = (wordState.stats.distribution[attemptsCount] || 0) + 1;
    } else {
      wordState.stats.currentStreak = 0;
    }
    try {
      const uid = hub.getCurrentUser()?.id;
      localStorage.setItem(hub.getStorageKey("word_stats", uid), JSON.stringify(wordState.stats));
    } catch (_) {}

    await hub.insertRecordToSupabase({
      game_type: "word",
      mode: String(wordState.targetLength),
      target_word: wordState.targetWord,
      attempts: att,
      is_win: won
    });
  }

  function openWordResultModal() {
    const st = wordState.stats;
    const avg = st.played > 0 ? (st.totalAttempts / st.played).toFixed(1) : "0.0";
    document.getElementById("result-emoji").textContent = wordState.won ? "🎉" : "😢";
    document.getElementById("result-title").textContent = wordState.won ? "정답입니다!" : "아쉽네요! 다음 기회에";
    document.getElementById("result-subtitle").textContent = wordState.won
      ? `${wordState.guesses.length}번 만에 성공했습니다.`
      : "6번의 기회를 모두 사용했습니다.";

    const box = document.getElementById("result-extra-box");
    if (box) {
      box.classList.remove("hidden");
      box.innerHTML = `<div class="text-xs text-zinc-400 mb-1">정답 단어</div><div class="text-2xl font-black text-emerald-400">${wordState.targetWord}</div>`;
    }

    document.getElementById("res-lbl1").textContent = "승수";
    document.getElementById("res-col1").textContent = `${st.wins}승`;
    document.getElementById("res-lbl2").textContent = "승률";
    document.getElementById("res-col2").textContent = `${hub.getWinRate(st.wins, st.played)}%`;
    document.getElementById("res-lbl3").textContent = "평균 시도";
    document.getElementById("res-col3").textContent = avg;

    const nextBtn = document.getElementById("btn-modal-next");
    if (nextBtn) {
      nextBtn.textContent = "다음 문제";
      nextBtn.onclick = () => {
        hub.closeAllModals();
        createFreshWordGame(wordState.mode, true, true);
      };
    }
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  function handleWordSubmit(e) {
    e.preventDefault();
    if (wordState.gameOver) return;
    const input = document.getElementById("word-input");
    if (!input) return;
    const raw = input.value.trim();
    if (!raw) { shakeWordRow(); hub.showToast("두 글자 한글 단어를 입력해 주세요."); return; }
    const jamos = decomposeHangulWord(raw, true);
    if (!jamos || raw.length !== 2) { shakeWordRow(); hub.showToast("완성된 두 글자 한글 단어만 입력할 수 있습니다."); return; }
    if (jamos.length !== wordState.targetLength) { shakeWordRow(); hub.showToast(`자모 개수가 맞지 않습니다. (${jamos.length}/${wordState.targetLength}자모)`); return; }
    if (wordState.guesses.some((g) => g.jamos.join("") === jamos.join(""))) { shakeWordRow(); hub.showToast("이미 시도한 자모 배열입니다."); return; }

    const rowIndex = wordState.guesses.length;
    const statuses = evaluateWordGuess(jamos, wordState.targetJamos);
    wordState.guesses.push({ word: raw, jamos, statuses });
    updateWordKeyStatus(jamos, statuses);
    wordState.updatedAt = Date.now();

    input.value = "";
    document.getElementById("btn-clear-word-input")?.classList.add("hidden");
    updateWordLivePreview("");

    const isWin = statuses.every((s) => s === "correct");
    const isLoss = !isWin && wordState.guesses.length >= wordState.maxRows;
    if (isWin || isLoss) {
      wordState.gameOver = true;
      wordState.won = isWin;
      input.disabled = true;
      const subBtn = document.getElementById("btn-word-submit");
      if (subBtn) subBtn.disabled = true;
    }

    hub.persistActiveBundle();

    statuses.forEach((st, idx) => {
      const tile = document.getElementById(`wtile-${rowIndex}-${idx}`);
      setTimeout(() => {
        if (!tile) return;
        tile.textContent = jamos[idx];
        tile.classList.remove("filled");
        tile.classList.add("tile-flip", st);
        if (idx === statuses.length - 1) {
          setTimeout(async () => {
            renderWordKeyboard();
            if (isWin) {
              for (let c = 0; c < wordState.targetLength; c++) {
                const t = document.getElementById(`wtile-${rowIndex}-${c}`);
                if (t) setTimeout(() => t.classList.add("tile-bounce"), c * 60);
              }
              await recordWordOutcome(true, wordState.guesses.length);
              await hub.persistActiveBundle();
              setTimeout(() => openWordResultModal(), 650);
            } else if (isLoss) {
              await recordWordOutcome(false, 0);
              await hub.persistActiveBundle();
              setTimeout(() => openWordResultModal(), 450);
            }
          }, 260);
        }
      }, idx * 85);
    });
  }

  function applySavedWordState(saved) {
    if (saved?.targetWord) {
      Object.assign(wordState, {
        mode: saved.mode || "random",
        targetLength: saved.targetLength || saved.targetJamos?.length || 6,
        targetWord: saved.targetWord,
        targetJamos: saved.targetJamos || [],
        guesses: Array.isArray(saved.guesses) ? saved.guesses : [],
        gameOver: Boolean(saved.gameOver),
        won: Boolean(saved.won),
        jamoStatusMap: saved.jamoStatusMap || {},
        updatedAt: hub.parseTs(saved.updatedAt) || Date.now()
      });
    } else {
      createFreshWordGame("random", false, false);
    }
  }

  function bindWordPageEvents() {
    if (hub.pageType !== "word") return;
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextM = btn.dataset.mode;
        if (nextM === wordState.mode && !wordState.gameOver && wordState.guesses.length === 0) return;
        hub.runWithForfeitGuard(
          async () => createFreshWordGame(nextM, true, true),
          `단어추리에서 <strong>${wordState.guesses.length}번</strong> 시도했습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다.`
        );
      });
    });

    document.getElementById("word-guess-form")?.addEventListener("submit", handleWordSubmit);
    document.getElementById("word-input")?.addEventListener("input", (e) => updateWordLivePreview(e.target.value));
    document.getElementById("btn-clear-word-input")?.addEventListener("click", () => {
      const input = document.getElementById("word-input");
      if (input) input.value = "";
      updateWordLivePreview("");
    });
    document.getElementById("btn-word-backspace")?.addEventListener("click", () => {
      if (wordState.gameOver) return;
      const input = document.getElementById("word-input");
      if (!input) return;
      const cur = decomposeHangulWord(input.value.trim(), false) || [];
      if (cur.length > 0) {
        cur.pop();
        input.value = composeHangulFromJamos(cur);
      } else {
        input.value = input.value.trim().slice(0, -1);
      }
      updateWordLivePreview(input.value);
    });
  }

  bindWordPageEvents();

  hub.registerGame("word", {
    onUserDataLoaded({ userId, records, savedGame }) {
      try {
        const raw = localStorage.getItem(hub.getStorageKey("word_stats", userId));
        if (raw) wordState.stats = { ...createWordStats(), ...JSON.parse(raw) };
      } catch (_) {}
      const wRecs = (records || []).filter((r) => (r.game_type || "word") === "word");
      if (wRecs.length > 0) rebuildStatsFromRecords(wRecs);
      applySavedWordState(savedGame);
    },
    applySavedState: applySavedWordState,
    getSnapshot() {
      return {
        mode: wordState.mode,
        targetLength: wordState.targetLength,
        targetWord: wordState.targetWord,
        targetJamos: wordState.targetJamos,
        guesses: wordState.guesses,
        gameOver: wordState.gameOver,
        won: wordState.won,
        jamoStatusMap: wordState.jamoStatusMap,
        updatedAt: wordState.updatedAt
      };
    },
    updateLobbyBadge(saved) {
      const badge = document.getElementById("lobby-word-status");
      if (!badge) return;
      const st = saved || wordState;
      if (!st.gameOver && Array.isArray(st.guesses) && st.guesses.length > 0) {
        badge.textContent = `진행 중 (${st.targetLength}칸 · ${st.guesses.length}회)`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-emerald-600/25 text-emerald-300 font-bold mb-1.5";
      } else {
        badge.textContent = `새 판 (${st.targetLength || 6}칸)`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    },
    renderAll() {
      renderWordBoard();
      renderWordKeyboard();
      updateWordLivePreview(document.getElementById("word-input")?.value || "");
    },
    needsForfeit() {
      return !wordState.gameOver && wordState.guesses.length >= 1;
    },
    getForfeitMessage(actionLabel) {
      return `단어추리에서 <strong>${wordState.guesses.length}번</strong> 시도했습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`;
    },
    async onForfeitConfirmed() {
      wordState.gameOver = true;
      wordState.won = false;
      await recordWordOutcome(false, 0);
    },
    async startNewGame() {
      createFreshWordGame(wordState.mode, true, true);
    },
    getHelpContent() {
      return {
        title: "단어추리 규칙",
        html: `
          <p><strong>6번의 기회</strong> 안에 숨겨진 <strong>두 글자 한국어 표준 명사</strong>의 <strong>자음과 모음 배열</strong>을 맞춥니다.</p>
          <p>복합모음·쌍자음·겹받침은 기본 자모로 풀어쓰며, 초록(위치+자모 일치)·노랑(포함·위치 다름)·회색(미포함)으로 힌트를 줍니다.</p>
        `
      };
    },
    renderMyStats({ nickname, records, getWinRate }) {
      const wRecs = (records || []).filter((r) => (r.game_type || "word") === "word");
      if (wRecs.length > 0) rebuildStatsFromRecords(wRecs);
      const st = wordState.stats;
      const avg = st.played > 0 ? (st.totalAttempts / st.played).toFixed(1) : "0.0";

      document.getElementById("stats-modal-title").textContent = "단어추리 전적 및 랭킹";
      document.getElementById("stats-user-label").textContent = `${nickname} · 총 ${st.played}전 ${st.wins}승`;
      document.getElementById("st-wins").textContent = `${st.wins}승`;
      document.getElementById("st-winrate").textContent = `${getWinRate(st.wins, st.played)}%`;
      document.getElementById("st-metric3-lbl").textContent = "평균 시도";
      document.getElementById("st-metric3").textContent = avg;
      document.getElementById("st-metric4-lbl").textContent = "최대 연승";
      document.getElementById("st-metric4").textContent = st.maxStreak;

      const subCards = document.getElementById("stats-sub-cards");
      subCards.className = "grid grid-cols-3 gap-2 mb-4 text-xs";
      subCards.innerHTML = "";
      [5, 6, 7].forEach((len) => {
        const s = st.byLength[len] || { played: 0, wins: 0, totalAttempts: 0 };
        const lAvg = s.played > 0 ? (s.totalAttempts / s.played).toFixed(1) : "0.0";
        const el = document.createElement("div");
        el.className = "bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-center";
        el.innerHTML = `
          <div class="font-black text-emerald-400 mb-1">${len}칸</div>
          <div class="text-white font-bold">${s.wins}승 / ${s.played}전</div>
          <div class="text-[11px] text-zinc-400 mt-0.5">승률 ${getWinRate(s.wins, s.played)}% · 평균 ${lAvg}회</div>
        `;
        subCards.appendChild(el);
      });

      const distWrap = document.getElementById("word-dist-wrap");
      distWrap.classList.remove("hidden");
      const distEl = document.getElementById("guess-distribution");
      distEl.innerHTML = "";
      const maxVal = Math.max(1, ...Object.values(st.distribution));
      for (let i = 1; i <= 6; i++) {
        const cnt = st.distribution[i] || 0;
        const pct = Math.max(8, Math.round((cnt / maxVal) * 100));
        const row = document.createElement("div");
        row.className = "flex items-center gap-2";
        row.innerHTML = `
          <span class="w-4 font-bold text-zinc-400">${i}</span>
          <div class="flex-1 bg-zinc-950 rounded-md overflow-hidden h-5 flex items-center">
            <div style="width: ${pct}%" class="h-full ${cnt > 0 ? "bg-emerald-600" : "bg-zinc-800"} flex items-center justify-end pr-2 font-bold text-white text-[11px]">${cnt}</div>
          </div>
        `;
        distEl.appendChild(row);
      }
    },
    getRankingFilters() {
      return [
        { id: "all", label: "종합" },
        { id: "5", label: "5칸" },
        { id: "6", label: "6칸" },
        { id: "7", label: "7칸" }
      ];
    },
    getRankingSorts() {
      return [
        { id: "wins", label: "승수 순" },
        { id: "winrate", label: "승률 순" },
        { id: "avg", label: "평균시도 순" }
      ];
    }
  });
})();
