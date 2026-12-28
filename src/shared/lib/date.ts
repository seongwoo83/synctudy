const dayFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "long" });

/** "2026-12-28" → "2026년 12월 28일". 시간대에 따라 하루가 밀리지 않게 현지 자정으로 읽는다. */
export function formatDay(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00`));
}

/** 현지 시간 기준 오늘. <input type="date">의 값 형식(YYYY-MM-DD) */
export function today(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const date = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${date}`;
}
