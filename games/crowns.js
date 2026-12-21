(function () {
  const HUB = window.GameHub;
  if (!HUB) return;

  const CR_DIFF = {
    easy:   { label: "5×5", size: 5, fontCls: "text-xl sm:text-2xl" },
    medium: { label: "7×7", size: 7, fontCls: "text-lg sm:text-xl" },
    hard:   { label: "9×9", size: 9, fontCls: "text-base sm:text-lg" }
  };

  const REGION_COLORS = [
    "#fca5a5",
    "#fdba74",
    "#fde047",
    "#86efac",
    "#67e8f9",
    "#93c5fd",
    "#c4b5fd",
    "#f0abfc",
    "#cbd5e1",
    "#5eead4"
  ];

  // 검증 완료된 7x7 기준 보드 풀 (수시로 이 배열 끝에 추가)
  const VERIFIED_7X7_POOLS = [
    [0,0,0,0,1,1,1,0,2,0,0,1,1,1,0,2,0,0,4,1,1,0,2,3,3,4,4,1,2,2,5,3,3,4,1,2,5,5,6,6,4,4,2,5,5,6,6,4,4],
    [1,1,0,0,3,3,3,1,0,0,2,3,4,4,1,2,2,2,3,4,4,5,2,3,3,3,4,4,5,5,3,3,6,4,4,5,5,3,6,6,6,4,5,5,6,6,6,6,4],
    [0,0,0,0,0,1,1,0,0,0,0,0,1,1,2,2,2,2,2,1,1,2,2,3,3,2,4,4,2,2,3,6,4,4,4,3,3,3,6,5,5,5,3,3,3,6,6,5,5],
    [0,0,0,0,0,0,1,0,0,0,2,1,1,1,2,2,2,2,1,1,1,3,3,4,2,1,1,1,3,3,4,2,2,2,2,6,4,4,4,4,5,5,6,6,6,4,5,5,5],
    [0,0,0,0,0,1,1,0,0,0,0,0,1,1,0,0,2,2,2,1,1,3,2,2,2,2,4,1,3,3,2,6,4,4,5,3,2,2,6,4,5,5,3,3,2,6,6,5,5],
    [6,2,2,0,1,1,1,6,6,2,0,0,0,1,6,4,2,3,3,3,3,6,4,4,4,5,3,3,6,4,4,4,5,3,3,6,4,6,4,5,5,5,6,6,6,4,4,5,5],
    [0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,0,1,1,1,2,3,3,1,1,1,1,3,3,4,4,4,1,5,3,3,6,6,4,5,5,3,3,6,6,6,5,5],
    [2,2,0,0,0,0,1,2,2,0,3,1,1,1,2,4,3,3,5,5,5,2,4,3,3,5,5,5,4,4,6,3,5,5,5,4,6,6,3,5,5,5,4,6,6,3,5,5,5],
    [2,0,0,0,0,0,0,2,0,0,1,1,1,1,2,2,2,1,1,1,1,2,2,1,1,3,3,3,2,2,3,3,3,4,4,2,5,5,5,6,4,4,5,5,5,5,6,6,6],
    [2,0,0,0,1,1,1,2,2,0,3,3,3,1,2,4,4,3,3,3,1,2,4,4,5,5,3,3,4,4,6,5,5,3,3,4,6,6,6,5,6,6,4,6,6,6,6,6,6],
    [0,0,0,0,2,1,1,0,0,0,0,2,1,1,3,3,3,2,2,1,1,3,3,3,3,1,1,1,3,3,4,3,5,1,1,6,3,4,4,5,5,5,6,6,6,4,5,5,5],
    [1,1,1,1,0,0,0,1,1,1,1,0,2,2,1,5,4,1,3,2,2,5,5,4,3,3,3,3,5,5,4,4,6,6,6,5,5,6,6,6,6,6,5,6,6,6,6,6,6],
    [0,0,0,2,2,1,1,0,0,0,2,2,2,1,0,2,2,2,3,3,1,0,2,4,4,3,3,3,0,2,4,4,3,3,3,4,4,4,6,6,5,5,4,4,4,6,6,5,5],
    [0,0,0,0,0,1,1,0,0,0,0,0,1,1,0,0,0,2,0,1,1,3,3,2,2,2,1,1,3,3,4,4,5,5,5,6,6,6,4,5,5,5,6,6,6,4,5,5,5],
    [0,0,2,2,1,1,1,0,0,2,2,3,3,1,0,2,2,2,3,3,1,0,2,2,3,3,1,1,0,2,5,5,4,4,4,0,0,5,5,6,4,4,0,0,5,5,6,6,6],
    [0,0,0,1,1,1,1,2,0,1,1,1,1,1,2,2,1,3,1,1,1,2,2,3,3,3,3,3,2,3,3,5,5,4,4,2,3,3,5,6,6,4,2,3,3,5,6,6,4],
    [1,1,0,0,0,0,0,1,1,3,3,0,0,0,1,1,3,3,2,2,2,4,4,3,3,3,2,2,4,4,4,6,3,2,2,5,5,6,6,3,2,2,5,5,6,6,3,2,2],
    [0,0,2,2,1,1,1,0,2,2,2,2,2,1,0,2,2,2,1,1,1,0,2,4,4,3,3,3,0,2,4,4,5,5,3,0,2,4,6,5,5,3,0,4,4,6,6,6,6],
    [1,1,0,0,0,0,2,1,1,0,0,0,2,2,1,3,6,6,0,2,2,5,3,3,6,6,2,2,5,3,6,6,4,2,2,5,3,6,4,4,2,2,5,6,6,6,4,4,4],
    [0,0,0,0,2,2,2,0,1,1,4,2,2,2,0,1,1,4,2,2,2,0,3,3,4,2,2,5,0,3,3,4,4,5,5,0,6,6,4,4,5,5,0,6,6,6,4,5,5],
    [1,1,1,0,0,0,0,2,1,1,1,1,1,1,2,2,2,2,2,1,3,4,4,2,2,2,3,3,4,4,4,4,2,3,5,4,4,4,4,6,6,5,4,4,4,6,6,5,5],
    [2,1,0,0,0,0,3,2,1,1,0,0,0,3,2,2,1,3,3,3,3,4,4,3,3,5,5,5,4,4,3,3,3,5,5,4,3,3,6,5,5,5,4,4,6,6,6,5,5],
    [1,1,1,0,0,0,3,1,1,2,4,0,3,3,2,2,2,4,0,3,3,2,2,2,4,0,3,3,5,5,4,4,0,3,3,5,5,6,6,0,0,3,5,5,6,6,6,0,3],
    [0,0,0,0,1,1,1,0,0,0,0,1,1,1,2,2,2,3,3,1,1,2,3,3,3,5,1,4,2,2,3,5,5,1,4,2,2,2,5,6,4,4,2,2,2,5,6,6,6],
    [1,1,1,1,0,0,0,1,1,0,0,0,0,0,1,1,0,2,2,2,2,1,4,0,2,3,2,2,5,4,4,4,3,2,2,5,5,6,6,3,3,2,5,5,6,6,3,3,2],
    [0,0,0,0,1,1,1,3,3,2,2,1,6,6,3,2,2,1,1,6,6,3,4,4,1,4,4,6,5,4,4,4,4,4,6,5,5,5,5,4,6,6,5,5,5,5,6,6,6],
    [0,0,0,0,0,0,0,0,1,1,1,0,0,0,1,1,1,3,3,2,2,1,1,1,3,3,4,2,3,3,3,3,4,4,2,3,5,4,4,4,4,6,5,5,5,6,6,6,6],
    [1,1,0,0,0,0,0,1,1,0,0,0,0,2,4,1,1,0,0,2,2,4,4,3,3,3,2,2,5,4,4,4,3,2,2,5,4,6,6,3,2,2,5,5,6,6,6,2,2],
    [1,1,1,0,0,0,0,1,1,1,0,0,0,0,1,1,2,2,2,2,2,1,1,2,3,2,2,2,1,1,3,3,3,2,4,6,6,5,5,5,4,4,6,6,6,5,5,4,4],
    [1,1,0,0,0,0,0,1,1,3,0,0,0,2,1,1,3,2,2,2,2,4,4,3,3,3,2,2,4,4,4,6,3,3,2,5,5,5,6,3,3,2,5,6,6,6,3,2,2],
    [1,1,1,1,2,0,0,1,1,4,4,2,0,0,4,4,4,4,2,3,3,5,5,5,4,2,3,3,5,5,5,4,4,4,4,5,5,5,6,6,6,6,5,6,6,6,6,6,6],
    [0,0,0,0,0,0,0,0,0,1,1,1,0,0,1,1,1,2,2,2,2,1,1,1,2,2,2,3,4,1,6,5,5,3,3,4,4,6,5,5,3,3,4,6,6,5,5,5,5],
    [0,0,0,0,0,0,0,0,0,0,2,3,3,1,0,2,2,2,3,1,1,2,2,2,3,3,1,1,2,5,5,3,4,4,4,2,5,5,3,4,4,6,2,3,3,3,6,6,6],
    [1,0,0,0,0,0,2,1,1,0,0,0,0,2,1,1,0,2,2,2,2,1,1,2,2,4,3,3,5,1,2,2,4,4,3,5,5,5,4,4,6,3,5,5,5,5,6,6,6],
    [0,0,0,1,1,1,1,0,2,1,1,1,1,3,0,2,4,4,1,3,3,5,2,4,4,3,3,3,5,2,4,4,4,3,3,5,5,6,4,4,3,3,5,6,6,6,4,3,3],
    [2,0,0,1,1,1,6,2,0,0,1,1,6,6,2,2,3,4,4,4,6,3,3,3,4,4,4,6,5,5,5,4,4,4,6,5,5,5,5,4,4,6,5,5,5,5,6,6,6],
    [1,0,0,0,0,0,0,1,1,0,0,0,0,0,1,1,0,2,2,2,2,1,1,2,2,4,3,3,2,2,2,2,4,4,3,5,5,5,4,4,6,3,5,5,5,6,6,6,6],
    [0,0,0,0,0,1,1,0,0,0,0,0,1,1,2,2,2,2,1,1,4,2,2,3,3,3,4,4,2,2,3,6,4,4,4,3,3,3,6,5,5,5,3,3,3,6,6,5,5],
    [0,0,0,0,0,1,1,2,0,0,0,0,1,1,2,2,2,2,2,1,1,2,2,3,3,2,1,4,3,3,3,3,4,4,4,3,3,3,6,6,5,5,3,3,6,6,6,5,5],
    [1,1,0,0,0,0,0,1,1,0,0,0,0,0,1,1,1,1,2,2,0,1,1,1,2,2,2,3,4,4,4,4,6,3,3,5,5,6,6,6,3,3,5,5,5,6,6,3,3],
    [0,0,0,0,0,0,0,0,2,1,1,1,1,1,0,2,2,1,1,1,1,0,2,2,1,1,3,3,0,2,4,4,4,4,3,0,2,5,6,4,4,3,5,5,5,6,6,6,6],
    [1,1,0,0,0,0,0,1,1,0,0,0,0,0,4,1,1,2,2,2,2,4,4,3,3,3,2,2,4,4,4,3,3,3,2,5,5,5,6,3,3,2,5,6,6,6,3,3,2],
    [4,4,4,0,0,0,1,4,4,4,0,0,0,1,4,4,2,2,3,1,1,4,4,2,2,3,3,3,6,4,4,5,5,5,3,6,6,6,6,6,5,5,6,6,6,6,6,5,5],
    [2,0,0,0,0,1,1,2,0,0,0,0,1,1,2,0,0,0,1,1,1,2,2,3,3,1,4,4,2,2,3,3,4,4,4,2,2,2,6,6,5,5,2,2,6,6,6,5,5],
    [2,1,0,0,0,0,0,2,1,1,0,0,0,0,2,1,4,4,0,0,0,2,2,4,4,3,3,3,5,5,4,4,4,3,3,5,5,6,4,4,3,3,5,6,6,6,4,3,3],
    [0,0,0,1,1,1,1,0,3,0,1,1,2,2,3,3,4,4,2,2,2,3,3,4,4,5,6,6,4,4,4,5,5,5,6,5,5,5,5,5,6,6,5,5,5,6,6,6,6],
    [0,0,0,0,0,0,0,1,1,1,0,0,0,0,3,3,1,1,2,2,0,3,3,1,4,2,2,2,5,3,4,4,4,2,2,5,3,6,6,4,2,2,5,5,6,6,4,4,4],
    [1,1,6,6,2,0,0,1,1,6,6,2,0,0,5,5,6,4,2,2,2,5,5,6,4,3,3,3,5,5,6,4,4,3,3,5,5,6,6,4,4,4,5,5,6,6,4,4,4],
    [0,0,0,0,3,3,1,0,0,2,2,2,3,1,0,2,2,2,2,3,1,0,2,2,3,3,3,1,0,2,2,3,6,4,4,0,0,5,3,6,6,4,5,5,5,5,6,6,4],
    [2,0,0,1,3,4,4,2,0,0,1,3,4,4,2,2,1,1,3,4,4,3,3,3,3,3,4,4,3,5,5,3,4,4,4,5,5,5,6,6,6,6,5,6,6,6,6,6,6],
    [2,2,0,0,0,0,4,2,2,1,3,0,4,4,2,1,1,3,3,4,4,1,1,3,3,4,4,4,1,5,5,4,4,4,6,5,5,6,6,6,6,6,5,5,6,6,6,6,6],
    [3,3,0,0,0,1,1,3,3,3,0,0,1,1,3,3,3,2,2,2,2,4,4,3,3,5,5,2,4,4,4,4,4,5,5,4,6,6,6,6,5,5,6,6,6,6,6,6,6],
    [0,0,2,1,1,1,1,0,0,2,2,1,1,1,3,3,2,4,1,5,1,3,3,4,4,5,5,5,3,6,4,4,5,5,5,6,6,6,6,6,5,5,6,6,6,6,6,6,5],
    [1,0,0,0,0,0,0,1,1,0,0,0,0,0,1,1,1,1,0,3,2,1,1,1,1,3,3,2,5,4,4,4,6,3,2,5,4,4,6,6,2,2,5,5,4,6,6,2,2],
    [0,0,0,0,0,0,0,0,0,0,3,1,1,0,2,3,3,3,1,1,0,2,2,3,3,3,1,1,2,4,6,3,1,1,1,4,4,6,3,1,5,1,4,6,6,3,5,5,5],
    [1,1,1,1,0,0,0,2,2,1,1,1,0,0,2,2,2,1,1,0,0,3,2,2,1,1,1,0,3,3,3,4,4,4,4,5,5,5,6,4,4,4,5,6,6,6,4,4,4],
    [1,1,0,0,0,2,2,1,1,0,0,2,2,2,1,1,5,2,2,2,3,1,1,5,2,2,2,3,1,1,5,2,4,3,3,5,5,5,4,4,4,6,5,5,5,4,6,6,6],
    [1,0,0,0,2,4,4,1,1,1,0,2,4,4,1,3,3,2,2,4,4,5,3,3,2,2,4,6,5,5,2,2,4,4,6,5,2,2,6,6,6,6,5,2,6,6,6,6,6],
    [0,0,0,3,3,1,1,2,0,0,3,3,1,1,2,2,0,3,1,1,1,2,2,3,3,3,4,4,2,2,3,4,4,4,4,2,2,3,6,6,5,5,2,2,3,6,6,5,5],
    [3,3,3,1,0,0,0,3,3,1,1,0,2,0,3,3,3,1,2,2,2,4,4,3,3,3,3,5,6,4,4,4,4,5,5,6,6,6,4,4,4,5,6,6,6,6,4,5,5],
    [0,0,0,0,1,1,1,0,0,0,1,1,1,1,0,2,1,1,1,1,1,2,2,2,2,3,3,3,2,2,3,3,3,4,4,2,5,5,5,6,4,4,5,5,5,5,6,6,6],
    [1,1,1,2,0,0,0,1,1,2,2,2,0,0,1,1,2,2,2,2,0,1,1,4,3,3,2,0,1,4,4,3,3,2,0,4,4,6,5,5,0,0,6,6,6,5,5,5,5],
    [1,1,0,0,0,0,0,1,1,0,0,0,0,3,2,1,2,2,2,2,3,2,2,2,2,2,3,3,5,5,4,4,3,3,3,5,5,6,4,3,3,3,6,6,6,4,3,3,3],
    [1,1,1,0,0,0,0,1,1,0,0,0,0,2,1,3,3,3,0,0,2,4,4,3,3,3,2,2,4,4,4,3,3,2,2,5,5,6,6,3,2,2,5,5,6,6,3,2,2],
    [1,1,0,0,0,2,2,1,1,0,3,3,2,6,3,3,3,3,2,2,6,3,3,4,4,5,5,6,4,4,4,5,5,6,6,4,4,5,5,5,5,6,4,4,5,6,6,6,6],
    [1,1,1,1,2,0,0,1,1,1,2,2,2,0,1,1,1,2,2,2,0,4,1,3,3,3,2,0,4,4,5,5,3,0,0,4,4,5,5,6,0,0,4,6,6,6,6,0,0],
    [1,1,2,0,0,4,4,1,1,2,0,0,4,4,2,2,2,0,3,4,4,2,5,3,3,3,4,4,5,5,3,6,4,4,4,5,5,6,6,6,6,6,5,5,6,6,6,6,6],
    [0,0,0,0,0,1,1,2,2,0,0,0,1,1,2,2,0,3,3,1,1,2,2,3,3,3,4,5,2,2,3,3,4,4,5,2,2,3,6,4,5,5,2,2,3,6,6,6,5],
    [1,1,1,1,1,0,0,5,1,1,1,1,0,0,5,1,1,3,3,0,2,5,1,3,3,3,2,2,5,5,3,4,4,4,2,5,5,5,6,4,6,6,5,5,5,6,6,6,6],
    [0,0,0,1,1,1,1,0,0,1,1,1,1,1,0,1,1,3,3,2,2,0,1,1,3,2,2,4,0,0,3,3,4,4,4,6,0,6,5,5,5,5,6,6,6,5,5,5,5],
    [2,2,2,2,0,0,0,2,2,1,1,1,1,0,2,2,3,5,4,4,4,3,3,3,5,4,4,4,6,6,3,5,4,4,4,6,6,5,5,4,4,4,6,6,6,6,6,6,6],
    [1,3,3,2,2,0,0,1,3,3,2,2,0,0,1,1,3,2,2,2,0,4,3,3,3,2,2,0,4,4,4,3,3,3,0,4,6,4,4,5,0,0,6,6,6,6,5,5,5],
    [0,0,0,0,0,0,1,0,0,1,1,1,1,1,0,4,1,1,1,3,2,0,4,1,3,3,3,2,4,4,4,5,5,2,2,4,4,4,5,5,6,6,4,4,4,6,6,6,6],
    [0,0,1,1,1,1,1,0,0,1,1,1,1,1,2,0,1,1,1,1,1,2,2,2,1,3,3,3,2,5,4,4,4,4,3,5,5,5,4,4,4,6,5,5,6,6,6,6,6],
    [0,0,0,0,1,1,1,3,0,2,2,1,1,1,3,3,2,4,1,5,5,3,3,2,4,6,5,5,3,3,4,4,6,6,5,6,6,6,6,6,5,5,6,6,6,6,6,5,5],
    [0,0,0,1,2,6,6,0,0,1,1,2,6,6,0,0,1,1,2,2,6,0,4,3,3,2,2,6,0,4,3,3,2,6,6,5,4,4,5,5,5,6,5,5,5,5,6,6,6],
    [1,1,1,1,1,0,0,1,1,1,1,1,0,0,1,2,2,2,2,2,0,3,3,3,2,2,2,0,3,4,4,5,0,0,0,6,4,4,5,5,0,0,6,6,6,5,5,5,0],
    [0,0,2,2,1,1,1,0,2,2,1,1,1,3,0,2,2,1,1,3,3,0,0,2,5,4,3,3,0,0,2,5,4,4,4,0,0,5,5,4,4,6,0,0,5,5,6,6,6],
    [0,0,0,1,1,1,1,0,0,0,2,3,3,1,0,2,2,2,2,3,1,0,0,3,3,3,3,1,0,3,3,4,4,4,6,0,3,5,5,5,4,6,3,3,5,5,6,6,6],
    [0,0,0,1,1,1,1,0,0,1,1,1,1,2,0,0,1,2,2,2,2,0,3,3,4,4,2,2,0,0,3,6,4,2,2,0,3,3,6,4,5,5,0,3,3,6,6,5,5],
    [1,0,0,0,3,4,4,1,1,2,0,3,4,4,1,2,2,3,3,4,4,2,2,3,3,3,4,4,2,5,3,6,6,4,4,5,5,3,6,6,6,6,5,5,3,6,6,6,6],
    [0,0,0,0,2,2,2,3,1,1,1,2,6,6,3,3,3,1,2,4,6,3,5,3,3,3,4,6,5,5,3,4,4,4,6,5,5,3,4,4,6,6,5,5,4,4,6,6,6],
    [0,0,0,1,1,2,2,0,0,1,1,1,2,2,0,0,1,4,1,2,2,0,3,3,4,4,4,2,0,0,3,4,5,5,2,0,0,3,4,6,5,5,0,3,3,6,6,6,5],
    [0,0,0,0,0,1,1,0,0,0,1,1,1,2,0,0,0,1,1,1,2,3,3,3,3,1,2,2,3,4,3,3,3,3,5,4,4,6,6,6,5,5,4,4,6,6,6,6,5],
    [1,1,0,0,0,0,0,1,1,0,0,0,0,0,1,1,3,2,2,2,2,3,3,3,3,3,2,2,4,4,4,3,3,3,2,5,5,4,6,6,3,2,5,5,6,6,6,2,2],
    [1,1,0,0,0,0,0,1,1,1,2,2,2,2,1,1,1,2,4,3,3,5,1,1,4,4,3,3,5,5,5,5,4,6,6,5,5,5,5,6,6,6,5,5,5,5,6,6,6],
    [4,3,3,0,0,1,1,4,3,0,0,2,1,1,4,3,3,3,2,2,2,4,4,3,3,3,2,2,4,4,4,4,4,5,5,6,6,6,6,6,5,5,6,6,6,6,6,5,5],
    [0,0,0,2,2,1,1,0,2,0,2,2,1,1,0,2,2,2,1,1,1,0,2,2,3,3,3,4,0,6,6,3,5,4,4,0,6,6,3,5,5,4,0,6,6,6,6,5,4],
    [3,3,0,0,1,1,1,3,3,3,0,1,2,2,3,3,3,0,1,2,2,4,4,3,3,3,5,5,6,4,4,4,5,5,5,6,6,6,4,4,5,5,6,6,6,4,4,5,5],
    [3,3,3,1,1,0,0,3,3,3,1,1,0,0,3,3,3,3,2,2,0,3,3,3,2,2,4,0,6,6,4,4,4,4,0,6,6,4,5,5,4,0,6,6,6,5,5,4,0],
    [2,0,0,0,0,0,0,2,3,3,0,1,0,0,2,2,3,3,1,1,0,2,2,3,3,3,1,0,4,4,5,3,3,3,0,4,5,5,3,6,6,6,4,5,6,6,6,6,6],
    [0,0,0,1,1,1,2,0,0,1,1,2,2,2,0,0,1,2,2,2,2,3,3,3,3,2,2,2,3,4,3,3,3,3,2,3,4,5,5,5,5,6,4,4,4,6,6,6,6],
    [0,0,1,1,1,1,1,0,0,1,1,1,1,1,2,0,0,1,1,1,1,2,2,0,1,3,3,3,2,2,3,3,3,3,4,2,5,5,5,4,4,4,5,5,5,6,6,6,6],
    [1,1,0,0,0,0,0,1,1,0,0,0,2,2,1,1,0,2,2,2,2,1,1,1,2,2,3,3,1,1,1,2,4,3,3,5,5,5,4,4,6,6,5,5,5,5,4,6,6],
    [1,1,0,0,3,3,3,1,2,2,0,3,3,3,1,2,2,0,3,3,3,5,5,5,3,3,4,4,5,5,4,4,4,4,4,5,5,6,6,6,6,4,5,5,6,6,6,6,6],
    [0,0,4,1,1,1,1,2,0,4,1,1,1,1,2,0,4,4,1,1,5,2,3,3,4,4,5,5,2,3,4,4,4,5,5,3,3,6,4,4,5,5,6,6,6,6,6,5,5],
    [0,0,0,0,0,1,1,0,0,0,0,0,1,1,0,0,0,2,0,0,1,3,3,2,2,2,1,1,3,4,4,4,5,1,5,3,4,4,6,5,5,5,3,6,6,6,5,5,5],
    [1,1,0,0,0,0,2,1,1,1,0,2,2,2,3,1,1,0,0,2,2,3,3,1,0,0,2,2,5,3,3,0,4,2,2,5,6,6,6,4,4,4,5,5,6,6,4,4,4],
    [0,0,0,3,3,1,1,0,0,0,0,3,1,1,0,2,2,3,3,1,3,0,2,2,4,3,3,3,2,2,4,4,3,5,5,2,2,2,4,6,6,5,2,2,2,6,6,6,5],
    [0,0,0,1,1,1,1,0,1,1,1,1,1,1,0,1,1,3,2,2,2,0,0,0,3,4,4,2,5,5,5,3,3,4,2,5,5,5,6,6,4,6,5,5,5,5,6,6,6]
  ];

  // 검증 완료된 9x9 기준 보드 풀 (수시로 이 배열 끝에 추가)
  const VERIFIED_9X9_POOLS = [
    [0,0,0,0,0,0,0,0,4,0,1,1,1,0,2,0,0,4,1,1,3,3,2,2,2,4,4,1,3,3,3,2,4,4,4,4,1,3,3,2,2,4,4,5,5,1,3,3,2,2,4,6,6,5,1,3,3,2,2,4,6,6,5,7,7,7,6,6,6,6,8,8,7,7,7,6,6,6,6,8,8],
    [1,1,1,1,0,0,2,2,2,1,1,1,1,0,0,2,2,2,1,1,1,1,2,2,2,3,3,7,1,7,7,4,4,4,3,3,7,7,7,6,4,6,5,5,5,7,7,6,6,6,6,6,5,5,7,7,7,6,6,6,6,6,5,7,8,8,8,6,6,8,8,8,8,8,8,8,8,8,8,8,8],
    [1,1,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,1,1,1,2,2,2,2,2,2,1,3,2,2,2,2,4,4,4,3,3,3,2,2,4,4,4,4,3,3,3,2,4,4,6,6,5,3,3,3,4,4,7,6,5,5,3,3,4,4,7,7,6,8,5,3,3,4,7,7,7,8,8,8],
    [0,0,0,0,0,0,0,0,1,0,3,0,0,0,0,0,0,1,3,3,2,2,2,2,2,1,1,3,2,2,4,4,4,5,1,1,3,3,2,4,4,4,5,5,5,3,3,2,4,5,5,5,5,5,3,3,2,4,5,5,5,6,6,3,2,2,4,7,7,8,6,6,3,4,4,4,7,7,8,8,8],
    [1,1,1,1,1,1,1,0,0,4,4,4,1,1,1,1,0,0,4,4,4,1,1,1,1,2,2,4,4,4,4,5,5,3,2,2,4,4,4,4,5,5,3,3,3,7,7,4,4,6,5,5,3,5,7,7,7,6,6,6,5,5,5,7,7,8,6,8,8,8,5,5,7,7,8,8,8,8,8,8,8],
    [1,1,1,1,1,1,0,0,0,1,1,1,2,2,1,1,0,0,2,2,2,2,2,3,1,0,0,2,2,2,2,3,3,1,0,0,4,4,2,2,3,3,3,0,0,4,5,5,5,3,3,3,3,0,4,5,5,6,6,7,7,3,3,4,8,8,6,6,7,7,7,3,8,8,8,6,6,6,7,3,3],
    [6,6,1,1,1,1,0,0,0,6,6,4,4,4,1,1,0,2,6,6,4,4,4,4,2,2,2,6,6,4,4,4,4,3,3,3,6,6,5,5,4,4,5,3,3,6,5,5,5,5,5,5,5,3,6,8,7,5,5,8,5,5,3,6,8,7,7,7,8,8,8,8,6,8,8,8,8,8,8,8,8],
    [1,1,1,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,1,1,1,0,0,2,2,2,2,1,1,1,4,3,3,3,2,2,5,5,5,4,4,4,3,3,2,5,5,5,4,3,3,3,3,2,5,5,6,4,7,3,3,2,2,6,6,6,8,7,7,3,2,2,6,6,8,8,8,7,7,7,2],
    [5,5,4,0,0,0,1,1,1,5,5,4,0,4,0,1,1,2,5,4,4,4,4,0,1,2,2,5,4,4,4,4,3,3,2,2,5,5,5,4,4,6,3,3,7,5,5,5,6,6,6,3,7,7,5,6,6,6,6,6,7,7,7,8,8,8,8,6,6,7,7,7,8,8,8,8,8,8,7,7,7],
    [0,0,1,1,1,5,7,7,7,0,0,0,1,3,5,7,7,7,2,2,2,3,3,5,7,7,7,2,3,3,3,5,5,5,7,7,3,3,3,3,4,5,5,7,7,3,3,4,4,4,5,5,5,7,6,6,6,6,6,6,6,5,7,6,6,6,6,6,8,8,8,7,6,6,6,6,6,8,8,8,8],
    [6,5,5,1,1,2,0,0,0,6,6,5,1,1,2,0,0,0,6,6,5,1,1,2,2,3,3,6,5,5,4,4,2,2,3,7,6,5,5,4,4,4,4,3,7,6,5,5,5,5,4,4,7,7,6,6,6,6,5,4,4,7,7,8,8,8,8,8,8,4,7,7,8,8,8,8,8,8,4,7,7],
    [1,1,1,1,3,0,0,0,0,7,1,3,3,3,3,0,2,2,7,3,3,3,3,3,2,2,4,7,7,6,5,5,3,3,4,4,7,7,6,5,5,5,5,5,4,7,6,6,6,5,5,5,5,5,7,7,6,6,6,6,6,5,5,7,7,8,8,8,8,6,6,8,7,7,8,8,8,8,8,8,8],
    [1,1,1,1,1,1,0,0,2,5,1,1,1,1,0,0,2,2,5,3,1,1,1,1,1,2,2,5,3,3,1,3,3,2,2,4,5,3,3,3,3,3,2,2,4,5,5,5,5,3,3,4,4,4,6,6,6,7,3,4,4,4,4,8,8,6,7,3,4,4,4,4,8,8,8,7,7,7,7,4,4],
    [1,0,0,0,2,2,2,2,4,1,1,0,0,2,2,4,2,4,1,3,3,2,2,2,4,4,4,1,3,3,2,4,4,4,4,4,1,1,3,1,5,4,4,4,4,1,1,1,1,5,4,4,4,4,5,5,5,5,5,5,6,6,7,5,5,5,5,8,6,6,6,7,5,5,5,5,8,8,8,7,7],
    [5,0,0,0,0,0,0,1,1,5,0,0,0,0,2,0,3,1,5,0,0,4,4,2,2,3,1,5,5,5,6,4,2,3,3,1,5,5,5,6,4,4,3,1,1,5,5,5,6,6,6,3,1,1,5,7,8,6,6,6,3,1,1,7,7,8,6,6,6,3,1,1,7,8,8,6,6,6,3,1,1],
    [0,0,1,1,1,1,6,6,6,0,2,1,1,1,5,5,6,6,0,2,3,3,5,5,5,5,6,4,2,2,3,3,5,5,6,6,4,4,4,7,7,5,5,6,6,4,4,7,7,7,5,5,6,6,8,7,7,7,7,7,5,6,6,8,8,8,7,7,7,7,8,8,8,8,8,8,8,8,8,8,8],
    [4,0,0,0,0,0,0,0,1,4,0,0,0,0,0,0,1,1,4,0,2,2,2,2,3,3,1,4,2,2,2,2,2,3,3,3,4,4,8,8,5,2,3,3,3,7,4,8,8,5,2,2,3,3,7,6,6,8,5,5,5,5,3,7,6,8,8,5,5,5,5,3,7,6,8,8,5,5,5,3,3],
    [3,3,1,0,0,0,0,0,0,5,3,1,1,1,2,2,2,2,5,3,3,3,3,3,2,4,4,5,5,5,5,3,3,4,4,7,8,5,5,5,3,3,6,4,7,8,6,5,5,5,6,6,7,7,8,6,6,6,6,6,6,7,7,8,8,6,6,6,8,8,7,7,8,8,8,8,8,8,8,8,8],
    [0,0,0,1,2,2,2,6,6,0,1,1,1,2,4,6,6,6,3,3,2,2,2,4,4,6,6,4,3,3,4,4,4,5,5,6,4,4,4,4,5,5,5,5,6,4,7,7,7,5,5,5,6,6,7,7,8,7,7,7,7,6,6,8,8,8,7,7,7,7,8,6,8,8,8,8,8,8,8,8,8],
    [1,1,1,1,1,0,0,0,0,1,1,1,1,1,0,0,2,2,4,5,1,1,1,0,2,2,2,4,5,5,1,1,3,3,2,2,4,4,5,5,3,3,3,2,2,4,4,4,5,5,5,3,3,3,7,7,6,6,6,5,3,3,3,7,8,8,6,5,5,3,3,3,7,8,8,6,5,5,5,5,3],
    [1,1,0,0,0,0,0,0,0,1,1,0,2,0,0,0,3,3,1,1,0,2,2,0,0,3,3,1,1,0,2,5,3,3,3,4,1,2,2,2,5,3,3,4,4,2,2,2,5,5,3,3,3,4,5,5,5,5,5,5,3,3,6,5,8,8,8,7,7,7,7,6,8,8,8,8,8,8,8,6,6],
    [1,1,1,1,1,1,0,0,0,4,1,1,1,1,1,0,2,2,4,5,5,1,1,3,3,2,2,4,5,5,5,1,3,3,3,2,4,4,5,5,5,3,3,3,2,6,4,5,5,5,3,2,2,2,6,4,5,5,5,3,2,2,2,6,7,7,7,8,3,2,2,2,6,7,8,8,8,3,2,2,2],
    [1,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,4,4,4,0,2,2,3,3,1,4,4,4,4,2,2,3,3,1,6,6,6,4,4,2,3,3,5,5,5,6,4,4,4,3,3,5,5,8,6,6,4,4,3,3,7,7,8,6,6,6,6,3,3,7,7,8,8,8,6,6,3,3],
    [1,1,1,0,0,0,0,0,0,1,1,1,0,2,2,2,0,0,1,1,2,2,2,2,2,0,0,1,1,4,4,4,2,2,3,3,1,1,4,4,4,4,2,2,3,5,5,8,6,4,4,4,3,3,7,5,8,6,6,4,4,3,3,7,5,8,8,6,6,6,6,6,7,7,8,8,6,6,6,6,6],
    [0,0,0,1,1,1,4,6,6,0,2,2,1,1,1,4,6,6,2,2,3,3,4,4,4,5,6,3,3,3,4,4,5,5,5,6,4,4,4,4,4,5,5,5,6,7,7,4,5,5,5,5,6,6,7,7,7,7,7,7,7,6,6,8,7,7,8,8,7,8,6,6,8,8,8,8,8,8,8,8,6],
    [0,0,0,1,1,1,3,3,5,2,2,0,1,3,3,3,5,5,4,2,2,3,3,3,5,5,5,4,4,4,3,3,3,5,5,5,4,4,4,3,3,6,6,5,5,4,4,6,6,6,6,6,5,5,4,4,6,8,8,6,7,7,7,4,6,6,8,8,8,8,7,7,6,6,8,8,8,8,8,8,7],
    [0,0,0,0,1,1,1,1,4,2,2,1,1,1,1,1,1,4,2,2,2,1,1,1,1,1,4,2,2,3,3,3,3,3,4,4,2,2,3,3,4,4,4,4,4,2,2,3,3,4,4,4,4,5,2,3,3,3,6,5,5,5,5,2,3,6,6,6,8,8,7,7,2,3,6,6,8,8,8,7,7],
    [1,1,1,1,1,0,0,0,0,1,1,1,1,1,2,2,0,0,1,1,1,1,2,2,2,2,0,3,3,3,1,2,4,2,2,0,3,3,3,3,4,4,4,2,0,3,3,5,5,4,4,4,4,0,3,6,5,5,4,4,4,4,0,3,6,8,8,7,7,4,4,0,6,6,8,8,7,7,7,7,7],
    [6,6,2,2,2,0,0,1,1,6,6,2,2,2,0,0,1,1,6,6,5,5,2,2,2,3,3,6,6,5,5,5,2,2,3,3,6,6,5,5,7,7,4,4,3,6,5,5,5,7,7,7,4,4,6,5,7,7,7,7,7,4,4,8,8,8,7,7,7,8,8,8,8,8,8,8,8,8,8,8,8],
    [0,0,0,1,1,1,1,6,6,2,0,1,1,3,3,3,6,6,2,2,2,3,3,3,6,6,6,3,3,3,3,4,5,6,6,6,3,3,4,4,4,5,5,6,6,3,3,7,4,5,5,5,5,6,7,3,7,7,5,5,5,6,6,7,7,7,7,7,7,8,8,8,7,7,7,7,7,7,8,8,8],
    [3,3,3,3,3,0,0,0,2,6,3,3,3,1,1,0,2,2,6,3,3,3,1,1,4,4,2,6,6,6,3,4,4,4,4,4,6,6,6,5,4,4,4,7,7,6,6,5,5,5,4,7,7,7,6,6,8,8,5,5,5,7,7,6,8,8,5,5,5,5,7,7,8,8,8,8,8,8,7,7,7],
    [2,2,2,2,2,2,0,0,1,5,2,2,2,2,2,0,1,1,5,5,5,4,4,2,0,3,1,5,5,5,4,4,2,2,3,3,5,5,5,4,4,4,4,4,3,6,6,5,5,5,5,4,4,7,6,6,6,6,6,7,7,7,7,7,7,7,7,7,7,7,8,8,8,8,8,8,8,8,8,8,8],
    [0,0,0,0,2,2,2,2,5,0,1,1,1,2,2,2,2,5,0,1,1,1,2,2,2,2,5,0,3,3,3,3,2,2,2,5,0,3,4,4,4,4,4,4,5,0,3,3,4,4,4,5,5,5,0,3,3,3,4,7,6,6,6,0,3,3,4,4,7,6,8,8,0,0,3,4,4,7,7,8,8],
    [1,1,0,0,2,2,2,2,2,1,3,0,0,2,2,2,2,6,1,3,2,2,2,4,6,6,6,3,3,4,2,4,4,6,6,6,7,7,4,4,4,4,6,6,5,7,7,7,4,4,6,6,5,5,7,7,7,4,4,6,6,5,8,7,7,7,4,8,8,8,8,8,7,7,7,8,8,8,8,8,8],
    [0,0,0,1,1,1,1,5,5,0,0,0,2,1,6,5,5,5,3,2,2,2,4,6,5,5,5,3,3,4,4,4,6,6,5,5,3,4,4,4,4,4,6,5,5,7,7,7,7,7,7,6,6,5,7,7,7,7,7,6,6,6,6,7,7,8,7,8,8,8,8,6,8,8,8,8,8,8,8,8,8],
    [7,7,5,5,1,1,0,0,0,7,7,5,5,1,1,0,0,0,7,7,5,5,1,3,3,2,2,7,7,5,5,3,3,3,2,2,7,7,5,5,3,3,3,3,4,7,5,5,5,3,3,4,4,4,7,5,6,6,6,6,6,6,6,7,6,6,8,8,6,6,8,8,7,8,8,8,8,8,8,8,8],
    [1,0,0,0,0,0,0,6,6,1,1,0,0,0,0,0,6,6,1,1,2,2,2,2,2,6,6,3,3,2,2,4,4,5,6,6,3,2,2,2,4,4,5,6,6,3,2,2,7,7,5,5,5,6,7,7,7,7,7,7,7,7,6,7,8,8,8,8,7,7,8,8,7,8,8,8,8,8,8,8,8],
    [0,0,2,2,1,5,7,7,7,0,0,2,1,1,5,5,7,7,0,2,2,2,1,5,5,7,7,0,0,2,3,3,5,5,7,7,0,0,4,3,3,5,5,7,7,0,4,4,6,6,5,5,5,7,6,6,4,6,6,6,5,5,7,6,6,6,6,6,8,8,7,7,8,8,8,8,8,8,8,8,7],
    [0,0,0,1,1,1,1,1,2,0,1,1,1,1,1,1,1,2,0,3,1,4,2,1,1,1,2,0,3,3,4,2,2,2,2,2,0,3,3,4,2,2,2,2,2,0,3,3,4,2,2,2,5,5,0,3,4,4,6,6,8,5,7,0,3,4,4,6,8,8,5,7,3,3,4,4,6,8,8,7,7],
    [6,6,1,1,1,1,0,0,0,6,6,5,5,1,2,2,3,0,6,6,5,5,1,4,2,3,3,6,6,5,5,4,4,2,2,3,6,6,5,5,4,4,4,4,3,6,6,5,5,5,5,4,4,4,6,6,5,7,7,7,7,4,4,6,8,7,7,7,7,7,4,4,8,8,8,7,7,7,7,4,4],
    [1,1,0,0,0,0,2,5,6,1,1,1,1,2,2,2,5,6,4,3,1,1,2,2,5,5,6,4,3,3,3,2,2,5,5,6,4,4,2,2,2,5,5,6,6,7,7,7,7,5,5,5,6,6,7,7,7,7,7,7,7,6,6,8,8,8,8,8,7,7,8,6,8,8,8,8,8,8,8,8,8],
    [2,2,2,2,0,0,0,0,0,3,3,1,2,2,2,2,0,0,3,3,1,1,2,2,2,0,0,3,1,1,3,3,3,2,0,0,3,3,3,3,3,4,2,2,0,5,3,4,4,4,4,4,4,4,5,5,7,7,7,6,6,6,4,5,5,5,5,7,7,6,7,4,8,8,8,8,7,7,7,7,4],
    [4,6,6,6,6,1,1,0,0,4,4,4,6,6,1,1,0,0,4,4,4,4,6,3,2,2,2,4,4,4,4,6,3,3,3,2,4,4,4,6,6,5,5,5,5,7,4,6,6,5,5,5,5,5,7,7,6,6,6,5,5,5,8,7,7,7,6,8,8,8,5,8,7,7,8,8,8,8,8,8,8],
    [1,1,0,0,0,0,0,0,0,1,1,1,1,1,0,0,2,0,3,1,3,1,1,0,8,2,0,3,3,3,3,3,3,8,2,2,3,3,4,4,4,4,8,2,6,4,4,4,5,5,8,8,6,6,4,4,4,5,5,8,6,6,7,4,4,4,5,5,8,8,7,7,4,4,4,5,5,8,8,7,7],
    [1,1,1,1,1,0,0,0,0,5,5,5,6,1,1,1,2,3,5,5,5,6,6,2,2,2,3,5,5,5,6,6,6,4,2,3,5,5,5,6,4,4,4,4,3,5,5,5,6,6,6,4,4,4,7,7,6,6,6,8,4,4,4,7,7,8,8,8,8,4,4,4,7,8,8,8,8,8,8,8,8],
    [0,0,0,1,1,1,1,1,5,0,2,0,1,1,1,1,1,5,2,2,0,0,0,1,1,1,5,3,2,3,0,0,0,1,6,5,3,3,3,0,4,4,6,6,5,3,3,3,3,4,6,6,5,5,3,3,3,3,4,6,8,8,7,3,3,6,6,6,6,8,7,7,6,6,6,6,6,6,8,8,7],
    [1,1,1,1,1,1,1,0,2,1,1,4,1,1,1,3,0,2,4,4,4,1,1,1,3,0,2,4,4,4,1,1,3,3,0,2,4,4,4,4,4,3,3,0,0,5,5,5,4,4,3,3,0,0,5,6,6,4,4,3,3,0,0,5,6,6,7,7,3,3,0,0,8,8,8,8,7,7,7,0,0],
    [0,0,0,0,0,0,0,0,0,2,0,1,1,1,1,0,0,0,2,2,2,1,1,1,1,0,0,2,2,3,3,1,1,1,1,1,2,2,3,3,4,4,4,5,5,3,3,3,4,4,4,4,5,5,3,3,3,4,6,6,5,5,5,3,3,3,3,6,7,7,7,8,6,6,6,6,6,7,8,8,8],
    [0,0,0,0,0,2,2,2,2,0,0,0,2,2,2,1,1,1,0,5,5,5,5,2,4,1,3,7,7,6,5,5,2,4,1,3,7,6,6,6,5,4,4,3,3,7,6,6,6,5,5,5,5,5,7,7,6,6,8,8,8,8,5,7,7,8,8,8,8,8,8,5,7,7,7,8,8,8,8,8,5],
    [0,0,0,0,0,0,0,0,5,1,1,0,2,0,0,0,0,5,1,1,1,2,0,2,2,2,5,3,3,2,2,2,2,2,4,5,3,3,3,2,4,4,4,4,5,3,3,3,2,4,4,4,5,5,3,3,3,4,4,6,7,7,7,3,3,3,4,4,6,8,8,7,6,6,6,6,6,6,8,8,7],
    [0,0,0,0,0,0,1,1,1,2,2,0,0,0,0,1,1,1,2,2,0,3,3,0,1,1,1,2,2,3,3,3,3,1,1,1,2,2,3,3,3,3,4,4,5,2,2,5,5,5,5,4,4,5,2,2,5,6,5,5,5,5,5,2,6,6,6,8,8,7,7,5,2,6,6,6,8,8,7,7,7],
    [0,0,1,1,1,1,1,1,1,0,2,1,1,1,5,5,5,5,0,2,1,3,3,5,5,5,5,2,2,1,1,3,5,6,5,5,4,4,4,1,3,6,6,5,7,4,4,6,6,6,6,6,5,7,4,8,8,6,6,6,6,5,7,4,8,8,8,8,8,8,5,7,4,8,8,8,8,8,8,8,7],
    [1,0,0,0,0,0,0,0,0,1,3,0,0,2,2,2,2,2,1,3,2,2,2,2,5,5,5,1,3,3,2,4,4,5,5,6,1,1,3,3,4,4,5,6,6,1,1,3,3,5,5,5,6,6,1,1,3,3,5,7,6,6,6,1,1,3,3,7,7,8,8,6,1,1,3,3,7,7,8,8,6],
    [5,3,3,3,1,0,0,0,2,5,5,3,3,1,1,0,2,2,5,5,5,3,3,1,0,2,2,5,5,4,4,3,3,3,3,3,5,5,6,4,4,4,4,3,3,5,5,6,6,4,4,4,7,7,5,5,6,6,4,4,4,7,7,8,8,8,8,8,8,8,8,7,8,8,8,8,8,8,8,7,7]
  ];

  const CACHED_VALID_POOLS = { 7: null, 9: null };

  function createEmptyDiffStat() {
    return { played: 0, wins: 0, bestSec: null, winSecSum: 0, winSecCount: 0 };
  }

  function createEmptyStats() {
    return {
      easy: createEmptyDiffStat(),
      medium: createEmptyDiffStat(),
      hard: createEmptyDiffStat()
    };
  }

  const crState = {
    difficulty: "easy",
    size: 5,
    regions: [],
    solution: [],
    cells: [],
    autoXSources: [],
    autoX: true,
    elapsedSec: 0,
    gameOver: false,
    won: false,
    hasUserInput: false,
    updatedAt: 0,
    stats: createEmptyStats()
  };

  let undoStack = [];
  let timerId = null;
  let genTimerId = null;
  let activeGenToken = 0;
  let isGenerating = false;
  let isDragging = false;
  let dragStartIdx = -1;
  let dragMarkMode = null;

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function areAllRegionsConnected(n, regions) {
    const total = n * n;
    if (!Array.isArray(regions) || regions.length !== total) return false;

    const buckets = Array.from({ length: n }, () => []);
    for (let i = 0; i < total; i++) {
      const rg = regions[i];
      if (rg < 0 || rg >= n) return false;
      buckets[rg].push(i);
    }

    const visited = new Uint8Array(total);
    for (let rg = 0; rg < n; rg++) {
      const list = buckets[rg];
      if (!list.length) return false;

      visited.fill(0);
      const queue = [list[0]];
      visited[list[0]] = 1;
      let head = 0;

      while (head < queue.length) {
        const cur = queue[head++];
        const r = Math.floor(cur / n);
        const c = cur % n;

        if (r > 0) {
          const up = (r - 1) * n + c;
          if (!visited[up] && regions[up] === rg) { visited[up] = 1; queue.push(up); }
        }
        if (r < n - 1) {
          const down = (r + 1) * n + c;
          if (!visited[down] && regions[down] === rg) { visited[down] = 1; queue.push(down); }
        }
        if (c > 0) {
          const left = r * n + (c - 1);
          if (!visited[left] && regions[left] === rg) { visited[left] = 1; queue.push(left); }
        }
        if (c < n - 1) {
          const right = r * n + (c + 1);
          if (!visited[right] && regions[right] === rg) { visited[right] = 1; queue.push(right); }
        }
      }

      if (queue.length !== list.length) return false;
    }

    return true;
  }

  function hasMinimumRegionSize(n, regions, minSize) {
    if (!Array.isArray(regions) || regions.length !== n * n) return false;
    const counts = new Uint16Array(n);
    for (let i = 0; i < regions.length; i++) {
      const rg = regions[i];
      if (rg < 0 || rg >= n) return false;
      counts[rg]++;
    }
    for (let rg = 0; rg < n; rg++) {
      if (counts[rg] < minSize) return false;
    }
    return true;
  }

  function getMinRegionSizeForBoard(n) {
    return n === 5 ? 3 : 1;
  }

  function transformRegions(n, regions, symId, permuteColors = true) {
    const perm = permuteColors
      ? shuffleArr(Array.from({ length: n }, (_, i) => i))
      : null;
    const out = new Array(n * n);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        let sr = r;
        let sc = c;
        switch (symId % 4) {
          case 1:
            sr = n - 1 - c;
            sc = r;
            break;
          case 2:
            sr = n - 1 - r;
            sc = n - 1 - c;
            break;
          case 3:
            sr = c;
            sc = n - 1 - r;
            break;
        }
        if (symId >= 4) {
          sc = n - 1 - sc;
        }
        const rawReg = regions[sr * n + sc];
        out[r * n + c] = perm ? perm[rawReg] : rawReg;
      }
    }
    return out;
  }

  function generateValidQueenPlacement(n) {
    const cols = new Array(n).fill(-1);
    const usedCol = new Uint8Array(n);

    function dfs(r) {
      if (r === n) return true;
      const order = shuffleArr(Array.from({ length: n }, (_, i) => i));
      for (const c of order) {
        if (usedCol[c]) continue;
        if (r > 0 && Math.abs(cols[r - 1] - c) <= 1) continue;
        cols[r] = c;
        usedCol[c] = 1;
        if (dfs(r + 1)) return true;
        usedCol[c] = 0;
        cols[r] = -1;
      }
      return false;
    }

    dfs(0);
    return cols;
  }

  function generateConnectedRegions(n, queenCols, minSize = 1) {
    const total = n * n;
    const reg = new Int16Array(total).fill(-1);
    const frontiers = Array.from({ length: n }, () => []);
    const sizes = new Array(n).fill(1);
    const maxCap = new Array(n);

    const smallCount = n === 5 ? 1 : (n === 7 ? 2 : 3);
    const shuffledIds = shuffleArr(Array.from({ length: n }, (_, i) => i));
    const avgSize = Math.ceil(total / n);

    for (let i = 0; i < n; i++) {
      const id = shuffledIds[i];
      const cap = i < smallCount ? Math.max(minSize, 2) : (avgSize + 2);
      maxCap[id] = Math.max(minSize, cap);
    }

    for (let r = 0; r < n; r++) {
      const idx = r * n + queenCols[r];
      reg[idx] = r;
      frontiers[r].push(idx);
    }

    let unassigned = total - n;
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    while (unassigned > 0) {
      const candidates = [];
      for (let i = 0; i < n; i++) {
        if (frontiers[i].length > 0 && sizes[i] < maxCap[i]) {
          candidates.push(i);
        }
      }

      if (candidates.length === 0) {
        for (let i = 0; i < n; i++) {
          if (frontiers[i].length > 0) {
            maxCap[i] += 2;
            candidates.push(i);
          }
        }
      }

      if (candidates.length === 0) break;

      candidates.sort((a, b) => {
        const aBelow = sizes[a] < minSize ? 0 : 1;
        const bBelow = sizes[b] < minSize ? 0 : 1;
        if (aBelow !== bBelow) return aBelow - bBelow;
        return (sizes[a] - sizes[b]) || (Math.random() - 0.5);
      });

      for (const id of candidates) {
        const frontier = frontiers[id];
        const pickPos = Math.floor(Math.random() * frontier.length);
        const cell = frontier[pickPos];
        const r = Math.floor(cell / n);
        const c = cell % n;

        const neighbors = [];
        for (let d = 0; d < 4; d++) {
          const nr = r + dirs[d][0];
          const nc = c + dirs[d][1];
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const nIdx = nr * n + nc;
          if (reg[nIdx] === -1) neighbors.push(nIdx);
        }

        if (neighbors.length === 0) {
          frontier.splice(pickPos, 1);
          continue;
        }

        const chosen = neighbors[Math.floor(Math.random() * neighbors.length)];
        reg[chosen] = id;
        frontier.push(chosen);
        sizes[id]++;
        unassigned--;
        break;
      }
    }

    while (unassigned > 0) {
      let attached = false;
      for (let i = 0; i < total; i++) {
        if (reg[i] !== -1) continue;
        const r = Math.floor(i / n);
        const c = i % n;
        let bestReg = -1;
        let bestSize = Infinity;

        for (let d = 0; d < 4; d++) {
          const nr = r + dirs[d][0];
          const nc = c + dirs[d][1];
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const adjId = reg[nr * n + nc];
          if (adjId !== -1 && sizes[adjId] < bestSize) {
            bestSize = sizes[adjId];
            bestReg = adjId;
          }
        }

        if (bestReg !== -1) {
          reg[i] = bestReg;
          sizes[bestReg]++;
          unassigned--;
          attached = true;
        }
      }
      if (!attached) return null;
    }

    const colorPerm = shuffleArr(Array.from({ length: n }, (_, i) => i));
    const arr = new Array(total);
    for (let i = 0; i < total; i++) {
      arr[i] = colorPerm[reg[i]];
    }

    if (!areAllRegionsConnected(n, arr)) return null;
    if (!hasMinimumRegionSize(n, arr, minSize)) return null;
    return arr;
  }

  function countSolutions(n, regions, limit = 2) {
    const total = n * n;
    const regCells = Array.from({ length: n }, () => []);
    for (let i = 0; i < total; i++) {
      regCells[regions[i]].push(i);
    }
    if (regCells.some((arr) => arr.length === 0)) return 0;

    const blocked = new Int16Array(total);
    const rowDone = new Uint8Array(n);
    const colDone = new Uint8Array(n);
    const regDone = new Uint8Array(n);
    let found = 0;

    function markArea(idx, delta) {
      const r = Math.floor(idx / n);
      const c = idx % n;
      const rg = regions[idx];

      for (let k = 0; k < n; k++) {
        blocked[r * n + k] += delta;
        blocked[k * n + c] += delta;
      }
      const list = regCells[rg];
      for (let k = 0; k < list.length; k++) {
        blocked[list[k]] += delta;
      }
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
            blocked[nr * n + nc] += delta;
          }
        }
      }
    }

    function selectNextUnit() {
      let bestCands = null;
      let bestLen = Infinity;

      for (let r = 0; r < n; r++) {
        if (rowDone[r]) continue;
        const cands = [];
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          if (blocked[idx] === 0 && !colDone[c] && !regDone[regions[idx]]) {
            cands.push(idx);
          }
        }
        if (cands.length === 0) return null;
        if (cands.length < bestLen) {
          bestLen = cands.length;
          bestCands = cands;
          if (bestLen === 1) return bestCands;
        }
      }

      for (let c = 0; c < n; c++) {
        if (colDone[c]) continue;
        const cands = [];
        for (let r = 0; r < n; r++) {
          const idx = r * n + c;
          if (blocked[idx] === 0 && !rowDone[r] && !regDone[regions[idx]]) {
            cands.push(idx);
          }
        }
        if (cands.length === 0) return null;
        if (cands.length < bestLen) {
          bestLen = cands.length;
          bestCands = cands;
          if (bestLen === 1) return bestCands;
        }
      }

      for (let rg = 0; rg < n; rg++) {
        if (regDone[rg]) continue;
        const cands = [];
        const list = regCells[rg];
        for (let k = 0; k < list.length; k++) {
          const idx = list[k];
          const r = Math.floor(idx / n);
          const c = idx % n;
          if (blocked[idx] === 0 && !rowDone[r] && !colDone[c]) {
            cands.push(idx);
          }
        }
        if (cands.length === 0) return null;
        if (cands.length < bestLen) {
          bestLen = cands.length;
          bestCands = cands;
          if (bestLen === 1) return bestCands;
        }
      }

      return bestCands;
    }

    function dfs(placedCount) {
      if (found >= limit) return;
      if (placedCount === n) {
        found++;
        return;
      }

      const cands = selectNextUnit();
      if (!cands) return;

      for (let i = 0; i < cands.length; i++) {
        const idx = cands[i];
        const r = Math.floor(idx / n);
        const c = idx % n;
        const rg = regions[idx];

        rowDone[r] = 1;
        colDone[c] = 1;
        regDone[rg] = 1;
        markArea(idx, 1);

        dfs(placedCount + 1);

        markArea(idx, -1);
        rowDone[r] = 0;
        colDone[c] = 0;
        regDone[rg] = 0;

        if (found >= limit) return;
      }
    }

    dfs(0);
    return found;
  }

  function findSolutionCols(n, regions) {
    const total = n * n;
    const regCells = Array.from({ length: n }, () => []);
    for (let i = 0; i < total; i++) {
      regCells[regions[i]].push(i);
    }
    const blocked = new Int16Array(total);
    const rowDone = new Uint8Array(n);
    const colDone = new Uint8Array(n);
    const regDone = new Uint8Array(n);
    const cols = new Array(n).fill(-1);
    let solved = false;

    function markArea(idx, delta) {
      const r = Math.floor(idx / n);
      const c = idx % n;
      const rg = regions[idx];
      for (let k = 0; k < n; k++) {
        blocked[r * n + k] += delta;
        blocked[k * n + c] += delta;
      }
      const list = regCells[rg];
      for (let k = 0; k < list.length; k++) {
        blocked[list[k]] += delta;
      }
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
            blocked[nr * n + nc] += delta;
          }
        }
      }
    }

    function dfs(placedCount) {
      if (solved) return;
      if (placedCount === n) {
        solved = true;
        return;
      }
      for (let r = 0; r < n; r++) {
        if (rowDone[r]) continue;
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          const rg = regions[idx];
          if (blocked[idx] !== 0 || colDone[c] || regDone[rg]) continue;
          rowDone[r] = 1;
          colDone[c] = 1;
          regDone[rg] = 1;
          cols[r] = c;
          markArea(idx, 1);
          dfs(placedCount + 1);
          if (solved) return;
          markArea(idx, -1);
          cols[r] = -1;
          rowDone[r] = 0;
          colDone[c] = 0;
          regDone[rg] = 0;
        }
        return;
      }
    }

    dfs(0);
    return cols;
  }

  function getValidatedPool(n) {
    if (n !== 7 && n !== 9) return [];
    if (CACHED_VALID_POOLS[n] !== null) return CACHED_VALID_POOLS[n];
    const rawPool = n === 9 ? VERIFIED_9X9_POOLS : VERIFIED_7X7_POOLS;
    const minSz = getMinRegionSizeForBoard(n);
    const valid = rawPool.filter(
      (board) =>
        areAllRegionsConnected(n, board) &&
        hasMinimumRegionSize(n, board, minSz) &&
        countSolutions(n, board, 2) === 1
    );
    CACHED_VALID_POOLS[n] = valid;
    return valid;
  }

  function tryPickVerifiedPoolPuzzle(n) {
    const validBases = getValidatedPool(n);
    if (!validBases.length) return null;

    const base = validBases[Math.floor(Math.random() * validBases.length)];
    const symId = Math.floor(Math.random() * 8);
    const regions = transformRegions(n, base, symId, true);
    return { regions, solution: findSolutionCols(n, regions) };
  }

  function cancelPendingGeneration() {
    activeGenToken += 1;
    if (genTimerId) {
      clearTimeout(genTimerId);
      genTimerId = null;
    }
    isGenerating = false;
  }

  function generateConnectedUniquePuzzleAsync(n, token, onFound) {
    const minSz = getMinRegionSizeForBoard(n);

    // 7x7, 9x9는 검증된 풀에서 우선 추출
    if (n === 7 || n === 9) {
      const picked = tryPickVerifiedPoolPuzzle(n);
      if (picked) {
        isGenerating = false;
        genTimerId = null;
        if (token === activeGenToken) onFound(picked);
        return;
      }
    }

    // 5x5는 즉시 동기 탐색으로 바로 생성 (최소 3칸 이상 강제)
    if (n === 5) {
      for (let i = 0; i < 1200; i++) {
        const solution = generateValidQueenPlacement(5);
        const regions = generateConnectedRegions(5, solution, minSz);
        if (regions && hasMinimumRegionSize(5, regions, minSz) && countSolutions(5, regions, 2) === 1) {
          isGenerating = false;
          genTimerId = null;
          if (token === activeGenToken) onFound({ regions, solution });
          return;
        }
      }
    }

    const chunkSize = n === 5 ? 250 : 60;

    function stepChunk() {
      if (token !== activeGenToken) return;

      for (let i = 0; i < chunkSize; i++) {
        if (token !== activeGenToken) return;
        const solution = generateValidQueenPlacement(n);
        const regions = generateConnectedRegions(n, solution, minSz);
        if (!regions || !hasMinimumRegionSize(n, regions, minSz)) continue;

        if (countSolutions(n, regions, 2) === 1) {
          isGenerating = false;
          genTimerId = null;
          if ((n === 7 || n === 9) && CACHED_VALID_POOLS[n]) {
            CACHED_VALID_POOLS[n].push(regions.slice());
          }
          onFound({ regions, solution });
          return;
        }
      }

      genTimerId = setTimeout(stepChunk, 0);
    }

    isGenerating = true;
    genTimerId = setTimeout(stepChunk, 0);
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (HUB.pageType !== "crowns") return;
    timerId = setInterval(() => {
      if (crState.gameOver || isGenerating || document.hidden) return;
      crState.elapsedSec += 1;
      const badge = document.getElementById("cr-timer-badge");
      if (badge) badge.textContent = HUB.formatSec(crState.elapsedSec);
      if (crState.elapsedSec % 5 === 0) persistState(false);
    }, 1000);
  }

  function getSnapshot() {
    return {
      difficulty: crState.difficulty,
      size: crState.size,
      regions: crState.regions.slice(),
      solution: crState.solution.slice(),
      cells: crState.cells.slice(),
      autoXSources: crState.autoXSources.slice(),
      autoX: crState.autoX,
      elapsedSec: crState.elapsedSec,
      gameOver: crState.gameOver,
      won: crState.won,
      hasUserInput: crState.hasUserInput,
      updatedAt: crState.updatedAt || Date.now()
    };
  }

  function applySavedState(saved) {
    if (saved && CR_DIFF[saved.difficulty]) {
      const cfg = CR_DIFF[saved.difficulty];
      const total = cfg.size * cfg.size;
      const minSz = getMinRegionSizeForBoard(cfg.size);
      if (
        Array.isArray(saved.regions) && saved.regions.length === total &&
        Array.isArray(saved.cells) && saved.cells.length === total &&
        areAllRegionsConnected(cfg.size, saved.regions) &&
        hasMinimumRegionSize(cfg.size, saved.regions, minSz) &&
        countSolutions(cfg.size, saved.regions, 2) === 1
      ) {
        cancelPendingGeneration();
        Object.assign(crState, {
          difficulty: saved.difficulty,
          size: cfg.size,
          regions: saved.regions.slice(),
          solution: Array.isArray(saved.solution) ? saved.solution.slice() : [],
          cells: saved.cells.slice(),
          autoXSources: Array.isArray(saved.autoXSources) && saved.autoXSources.length === total
            ? saved.autoXSources.slice()
            : new Array(total).fill(null),
          autoX: saved.autoX !== undefined ? Boolean(saved.autoX) : true,
          elapsedSec: Math.max(0, Number(saved.elapsedSec) || 0),
          gameOver: Boolean(saved.gameOver),
          won: Boolean(saved.won),
          hasUserInput: Boolean(saved.hasUserInput),
          updatedAt: HUB.parseTs(saved.updatedAt) || Date.now()
        });
        return;
      }
    }
    createFreshGame(crState.difficulty || "easy", false, false);
  }

  function getDiffStatsFromRecords(records, diff) {
    const out = createEmptyDiffStat();
    const list = Array.isArray(records) ? records : [];
    const sorted = [...list].sort((a, b) => HUB.parseTs(a.created_at) - HUB.parseTs(b.created_at));

    for (const r of sorted) {
      if ((r.game_type || "word") !== "crowns") continue;
      if (String(r.mode) !== String(diff)) continue;
      out.played += 1;
      if (Boolean(r.is_win)) {
        out.wins += 1;
        const sec = Number(r.clear_seconds);
        if (Number.isFinite(sec) && sec > 0) {
          const sInt = Math.floor(sec);
          out.winSecSum += sInt;
          out.winSecCount += 1;
          if (out.bestSec === null || sInt < out.bestSec) {
            out.bestSec = sInt;
          }
        }
      }
    }
    return out;
  }

  function recomputeStatsFromRecords(records) {
    const next = createEmptyStats();
    ["easy", "medium", "hard"].forEach((d) => {
      next[d] = getDiffStatsFromRecords(records, d);
    });
    crState.stats = next;
  }

  function normalizeStats(rawStats) {
    const base = createEmptyStats();
    if (!rawStats || typeof rawStats !== "object") return base;
    ["easy", "medium", "hard"].forEach((d) => {
      const s = rawStats[d];
      if (!s || typeof s !== "object") return;
      const best = (s.bestSec !== null && s.bestSec !== undefined && Number(s.bestSec) > 0)
        ? Math.floor(Number(s.bestSec))
        : null;
      const sum = Number(s.winSecSum) || 0;
      const cnt = Number(s.winSecCount) || (Number(s.wins) > 0 && sum > 0 ? Number(s.wins) : 0);
      base[d] = {
        played: Math.max(0, Number(s.played) || 0),
        wins: Math.max(0, Number(s.wins) || 0),
        bestSec: best,
        winSecSum: Math.max(0, sum),
        winSecCount: Math.max(0, cnt)
      };
    });
    return base;
  }

  function readLocalBundle(uid) {
    try {
      const raw = localStorage.getItem(HUB.getStorageKey("crowns_local", uid || "guest"));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function persistState(syncBundle = true) {
    crState.updatedAt = Date.now();
    const uid = HUB.getCurrentUser()?.id || "guest";
    try {
      localStorage.setItem(HUB.getStorageKey("crowns_local", uid), JSON.stringify({
        snapshot: getSnapshot(),
        stats: crState.stats
      }));
    } catch (_) {}
    if (syncBundle && HUB.getCurrentUser()) {
      HUB.persistActiveBundle();
    }
  }

  function createFreshGame(diff = crState.difficulty, shouldPersist = true, shouldRender = true) {
    stopTimer();
    cancelPendingGeneration();

    const cfg = CR_DIFF[diff] || CR_DIFF.easy;
    const total = cfg.size * cfg.size;
    const myToken = activeGenToken;

    crState.difficulty = diff;
    crState.size = cfg.size;
    crState.regions = [];
    crState.solution = [];
    crState.cells = new Array(total).fill(0);
    crState.autoXSources = new Array(total).fill(null);
    crState.elapsedSec = 0;
    crState.gameOver = false;
    crState.won = false;
    crState.hasUserInput = false;
    crState.updatedAt = Date.now();
    undoStack = [];

    if (shouldRender && HUB.pageType === "crowns") {
      renderStatusBar();
      const board = document.getElementById("cr-board");
      if (board) {
        board.style.gridTemplateColumns = "repeat(1, minmax(0, 1fr))";
        board.innerHTML = `<div class="py-12 text-center text-xs text-zinc-400">유일해 퍼즐 생성 중 (${cfg.label})...</div>`;
      }
    }

    generateConnectedUniquePuzzleAsync(cfg.size, myToken, ({ regions, solution }) => {
      if (myToken !== activeGenToken) return;
      crState.regions = regions;
      crState.solution = solution;
      crState.updatedAt = Date.now();

      if (shouldRender && HUB.pageType === "crowns") {
        renderAll();
        startTimer();
      }
      if (shouldPersist) persistState(true);
    });
  }

  function pushUndoSnapshot() {
    undoStack.push({
      cells: crState.cells.slice(),
      autoXSources: crState.autoXSources.slice()
    });
    if (undoStack.length > 60) undoStack.shift();
  }

  function isCellBlockedByAnyCrown(cellIdx, ignoreCrownIdx = -1) {
    const n = crState.size;
    const ir = Math.floor(cellIdx / n);
    const ic = cellIdx % n;
    const ireg = crState.regions[cellIdx];

    for (let cIdx = 0; cIdx < n * n; cIdx++) {
      if (cIdx === ignoreCrownIdx || crState.cells[cIdx] !== 2) continue;
      const cr = Math.floor(cIdx / n);
      const cc = cIdx % n;
      const creg = crState.regions[cIdx];
      if (
        ir === cr ||
        ic === cc ||
        ireg === creg ||
        (Math.abs(ir - cr) <= 1 && Math.abs(ic - cc) <= 1)
      ) {
        return true;
      }
    }
    return false;
  }

  function applyAutoXAroundCrown(crownIdx) {
    if (!crState.autoX) return;
    const n = crState.size;
    const r = Math.floor(crownIdx / n);
    const c = crownIdx % n;
    const regId = crState.regions[crownIdx];

    for (let i = 0; i < n * n; i++) {
      if (i === crownIdx || crState.cells[i] !== 0) continue;
      const ir = Math.floor(i / n);
      const ic = i % n;
      const sameRow = ir === r;
      const sameCol = ic === c;
      const sameReg = crState.regions[i] === regId;
      const adjacent = Math.abs(ir - r) <= 1 && Math.abs(ic - c) <= 1;
      if (sameRow || sameCol || sameReg || adjacent) {
        crState.cells[i] = 1;
        crState.autoXSources[i] = crownIdx;
      }
    }
  }

  function removeAutoXForCrown(crownIdx) {
    const total = crState.size * crState.size;
    for (let i = 0; i < total; i++) {
      if (crState.autoXSources[i] === crownIdx) {
        crState.autoXSources[i] = null;
        if (crState.cells[i] === 1 && !isCellBlockedByAnyCrown(i, crownIdx)) {
          crState.cells[i] = 0;
        }
      }
    }
  }

  function findCrownConflicts() {
    const n = crState.size;
    const crowns = [];
    for (let i = 0; i < n * n; i++) {
      if (crState.cells[i] === 2) crowns.push(i);
    }

    const conflictSet = new Set();
    for (let a = 0; a < crowns.length; a++) {
      for (let b = a + 1; b < crowns.length; b++) {
        const i1 = crowns[a];
        const i2 = crowns[b];
        const r1 = Math.floor(i1 / n), c1 = i1 % n;
        const r2 = Math.floor(i2 / n), c2 = i2 % n;
        const sameRow = r1 === r2;
        const sameCol = c1 === c2;
        const sameReg = crState.regions[i1] === crState.regions[i2];
        const adjacent = Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1;

        if (sameRow || sameCol || sameReg || adjacent) {
          conflictSet.add(i1);
          conflictSet.add(i2);
        }
      }
    }
    return { crowns, conflictSet };
  }

  async function recordOutcome(won) {
    const d = crState.difficulty;
    const crownCount = crState.cells.filter((v) => v === 2).length;
    const secVal = Math.max(0, Math.floor(Number(crState.elapsedSec) || 0));

    await HUB.insertRecordToSupabase({
      game_type: "crowns",
      mode: String(d),
      target_word: "",
      attempts: Math.max(1, crownCount),
      is_win: Boolean(won),
      clear_seconds: won ? secVal : 0
    });

    if (typeof HUB.getUserRecordsByType === "function") {
      recomputeStatsFromRecords(HUB.getUserRecordsByType("crowns"));
    } else {
      crState.stats = normalizeStats(crState.stats);
      const st = crState.stats[d];
      st.played += 1;
      if (won) {
        st.wins += 1;
        if (secVal > 0) {
          st.winSecSum += secVal;
          st.winSecCount += 1;
          if (st.bestSec === null || secVal < st.bestSec) {
            st.bestSec = secVal;
          }
        }
      }
    }
    persistState(true);
  }

  function openResultModal() {
    if (typeof HUB.getUserRecordsByType === "function") {
      recomputeStatsFromRecords(HUB.getUserRecordsByType("crowns"));
    }
    const st = normalizeStats(crState.stats)[crState.difficulty];
    const wins = st.wins;
    const played = st.played;
    const avgSec = st.winSecCount > 0 ? Math.round(st.winSecSum / st.winSecCount) : null;

    document.getElementById("result-emoji").textContent = "👑";
    document.getElementById("result-title").textContent = "크라운즈 완성!";
    document.getElementById("result-subtitle").textContent =
      `${CR_DIFF[crState.difficulty].label} 퍼즐을 ${HUB.formatSec(crState.elapsedSec)} 만에 클리어했습니다.`;
    document.getElementById("res-col1").textContent = `${wins}승 (${HUB.getWinRate(wins, played)}%)`;
    document.getElementById("res-col2").textContent = HUB.formatSec(st.bestSec);
    document.getElementById("res-col3").textContent = HUB.formatSec(avgSec);
    document.getElementById("modal-result")?.classList.remove("hidden");
  }

  async function checkWinAndFinish() {
    const n = crState.size;
    const { crowns, conflictSet } = findCrownConflicts();
    if (crowns.length !== n || conflictSet.size > 0) return;

    const rowCnt = new Array(n).fill(0);
    const colCnt = new Array(n).fill(0);
    const regCnt = new Array(n).fill(0);
    for (const idx of crowns) {
      rowCnt[Math.floor(idx / n)]++;
      colCnt[idx % n]++;
      regCnt[crState.regions[idx]]++;
    }

    const validBoard =
      rowCnt.every((v) => v === 1) &&
      colCnt.every((v) => v === 1) &&
      regCnt.every((v) => v === 1);

    if (validBoard) {
      crState.gameOver = true;
      crState.won = true;
      stopTimer();
      await recordOutcome(true);
      renderAll();
      setTimeout(() => openResultModal(), 250);
    }
  }

  function cycleCell(idx) {
    if (crState.gameOver || isGenerating) return;
    pushUndoSnapshot();
    crState.hasUserInput = true;
    const cur = crState.cells[idx];
    const next = (cur + 1) % 3;

    if (cur === 2 && next === 0) {
      crState.cells[idx] = 0;
      crState.autoXSources[idx] = null;
      removeAutoXForCrown(idx);
    } else {
      crState.cells[idx] = next;
      crState.autoXSources[idx] = null;
      if (next === 2) {
        applyAutoXAroundCrown(idx);
      }
    }

    renderAll();
    persistState(true);
    checkWinAndFinish();
  }

  function renderStatusBar() {
    if (HUB.pageType !== "crowns") return;
    document.querySelectorAll(".cr-diff-btn").forEach((b) => {
      b.className = b.dataset.diff === crState.difficulty
        ? "cr-diff-btn px-2.5 py-1 rounded-lg bg-zinc-700 text-white whitespace-nowrap"
        : "cr-diff-btn px-2.5 py-1 rounded-lg text-zinc-400 hover:text-white whitespace-nowrap";
    });

    const st = normalizeStats(crState.stats)[crState.difficulty];
    const crownCount = crState.cells.filter((v) => v === 2).length;
    const cntEl = document.getElementById("cr-count-badge");
    const tmrEl = document.getElementById("cr-timer-badge");
    const specEl = document.getElementById("cr-spec-label");
    const bestEl = document.getElementById("cr-best-badge");

    if (cntEl) cntEl.textContent = `👑 ${crownCount}/${crState.size}`;
    if (tmrEl) tmrEl.textContent = HUB.formatSec(crState.elapsedSec);
    if (specEl) specEl.textContent = `${crState.size}×${crState.size} · 구역 ${crState.size}개 · 유일해 검증`;
    if (bestEl) bestEl.textContent = `최단 기록 ${HUB.formatSec(st.bestSec)}`;

    const autoBtn = document.getElementById("btn-cr-autox");
    const autoPill = document.getElementById("cr-autox-pill");
    if (autoBtn && autoPill) {
      if (crState.autoX) {
        autoBtn.className = "py-2.5 rounded-xl bg-sky-600 text-white border border-sky-400/50 transition flex items-center justify-center gap-1";
        autoPill.textContent = "ON";
        autoPill.className = "text-[10px] px-1.5 py-0.5 rounded bg-white text-sky-700 font-black";
      } else {
        autoBtn.className = "py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition flex items-center justify-center gap-1";
        autoPill.textContent = "OFF";
        autoPill.className = "text-[10px] px-1.5 py-0.5 rounded bg-zinc-700 text-zinc-300";
      }
    }

    const undoBtn = document.getElementById("btn-cr-undo");
    if (undoBtn) undoBtn.disabled = undoStack.length === 0 || crState.gameOver || isGenerating;
  }

  function renderBoard() {
    const board = document.getElementById("cr-board");
    if (!board || !Array.isArray(crState.regions) || crState.regions.length !== crState.size * crState.size) return;
    const n = crState.size;
    board.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
    board.innerHTML = "";

    const fontCls = CR_DIFF[crState.difficulty]?.fontCls || "text-xl";
    const { conflictSet } = findCrownConflicts();

    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n);
      const c = i % n;
      const reg = crState.regions[i];
      const val = crState.cells[i];

      const borders = [];
      if (r > 0 && crState.regions[(r - 1) * n + c] !== reg) borders.push("reg-top");
      if (r < n - 1 && crState.regions[(r + 1) * n + c] !== reg) borders.push("reg-bottom");
      if (c > 0 && crState.regions[r * n + (c - 1)] !== reg) borders.push("reg-left");
      if (c < n - 1 && crState.regions[r * n + (c + 1)] !== reg) borders.push("reg-right");

      const el = document.createElement("div");
      el.id = `crcell-${i}`;
      el.className = [
        "crown-cell",
        fontCls,
        ...borders,
        conflictSet.has(i) ? "conflict-cell" : ""
      ].join(" ");
      el.style.backgroundColor = REGION_COLORS[reg % REGION_COLORS.length];

      if (val === 1) {
        el.innerHTML = `<span class="text-zinc-900/75 font-black text-sm sm:text-base">×</span>`;
      } else if (val === 2) {
        el.innerHTML = `<span class="drop-shadow-xs">👑</span>`;
      }

      el.addEventListener("pointerdown", (e) => {
        if (crState.gameOver || isGenerating) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        isDragging = true;
        dragStartIdx = i;
        dragMarkMode = null;
        cycleCell(i);
      });

      el.addEventListener("pointerenter", () => {
        if (!isDragging || crState.gameOver || isGenerating || i === dragStartIdx) return;
        if (dragMarkMode === null) {
          dragMarkMode = crState.cells[dragStartIdx] === 0 ? 0 : 1;
        }
        if (dragMarkMode === 1 && crState.cells[i] === 0) {
          crState.cells[i] = 1;
          crState.autoXSources[i] = null;
          crState.hasUserInput = true;
          renderBoard();
          persistState(true);
        } else if (dragMarkMode === 0 && crState.cells[i] === 1) {
          crState.cells[i] = 0;
          crState.autoXSources[i] = null;
          renderBoard();
          persistState(true);
        }
      });

      board.appendChild(el);
    }
  }

  function renderAll() {
    renderStatusBar();
    renderBoard();
  }

  function bindEvents() {
    if (HUB.pageType !== "crowns") return;
    window.addEventListener("pointerup", () => {
      isDragging = false;
      dragStartIdx = -1;
      dragMarkMode = null;
    });

    document.querySelectorAll(".cr-diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextD = btn.dataset.diff;
        if (nextD === crState.difficulty && !crState.gameOver && !crState.hasUserInput) return;
        HUB.runWithForfeitGuard(
          () => createFreshGame(nextD, true, true),
          "크라운즈에서 진행 중인 판이 있습니다. 계속하면 현재 판은 <strong>패배</strong>로 기록됩니다."
        );
      });
    });

    document.getElementById("btn-modal-next")?.addEventListener("click", () => {
      HUB.closeAllModals();
      createFreshGame(crState.difficulty, true, true);
    });

    document.getElementById("btn-cr-undo")?.addEventListener("click", () => {
      if (crState.gameOver || isGenerating || undoStack.length === 0) return;
      const snap = undoStack.pop();
      crState.cells = snap.cells;
      crState.autoXSources = snap.autoXSources;
      renderAll();
      persistState(true);
    });

    document.getElementById("btn-cr-autox")?.addEventListener("click", () => {
      crState.autoX = !crState.autoX;
      renderStatusBar();
      persistState(true);
    });

    document.getElementById("btn-cr-clear")?.addEventListener("click", () => {
      if (crState.gameOver || isGenerating) return;
      pushUndoSnapshot();
      const total = crState.size * crState.size;
      crState.cells = new Array(total).fill(0);
      crState.autoXSources = new Array(total).fill(null);
      renderAll();
      persistState(true);
    });
  }

  bindEvents();

  HUB.registerGame("crowns", {
    needsForfeit: () => !crState.gameOver && crState.hasUserInput,
    getForfeitMessage: (actionLabel) =>
      `크라운즈에서 진행 중인 판이 있습니다. ${actionLabel}하면 현재 판은 <strong>패배</strong>로 기록됩니다.`,
    onForfeitConfirmed: async () => {
      crState.gameOver = true;
      crState.won = false;
      stopTimer();
      cancelPendingGeneration();
      await recordOutcome(false);
    },
    startNewGame: async () => {
      createFreshGame(crState.difficulty, true, true);
    },
    getSnapshot,
    applySavedState,
    onUserDataLoaded: ({ userId, records, savedGame }) => {
      const localBundle = readLocalBundle(userId);
      if (localBundle?.stats) {
        crState.stats = normalizeStats(localBundle.stats);
      }
      if (Array.isArray(records) && records.length > 0) {
        recomputeStatsFromRecords(records);
      }

      const localSnap = localBundle?.snapshot || null;
      const bestSnap = HUB.parseTs(savedGame?.updatedAt) >= HUB.parseTs(localSnap?.updatedAt)
        ? savedGame
        : localSnap;

      applySavedState(bestSnap);
    },
    renderAll: () => {
      renderAll();
      if (!crState.gameOver && !isGenerating) startTimer();
    },
    getActiveRankingFilter: () => crState.difficulty,
    getHelpContent: () => ({
      title: "크라운즈 규칙",
      html: `
        <p><strong>1. 한 줄 · 한 구역당 왕관 1개:</strong> 모든 가로줄, 세로줄, 색상 구역에 <strong>👑 왕관</strong>을 1개씩 놓습니다.</p>
        <p><strong>2. 인접 금지:</strong> 왕관은 상하좌우 및 <strong>대각선(주변 8칸)</strong>으로도 서로 닿을 수 없습니다.</p>
        <p><strong>3. 입력 방법:</strong> 1회 탭 <strong>×</strong>, 2회 탭 <strong>👑</strong>, 3회 탭 <strong>빈칸</strong>이며, 왕관 해제 시 해당 왕관으로 생긴 자동 ×도 원복됩니다(드래그로 × 연속 표시/지우기 가능).</p>
        <p><strong>4. 유일해 검증:</strong> 유일한 정답이 검증된 퍼즐만 생성됩니다.</p>
      `
    }),
    onBeforeSignOut: () => {
      stopTimer();
      cancelPendingGeneration();
      persistState(true);
    },
    updateLobbyBadge: (snap) => {
      const badge = document.getElementById("badge-crowns");
      if (!badge) return;
      const lbl = CR_DIFF[snap?.difficulty]?.label || "5×5";
      if (snap && !snap.gameOver && snap.hasUserInput) {
        badge.textContent = `진행 중 (${lbl})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold mb-1.5";
      } else {
        badge.textContent = `새 판 (${lbl})`;
        badge.className = "inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 mb-1.5";
      }
    }
  });
})();
