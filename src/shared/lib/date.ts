const dayFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "long" });

/** "2026-12-28" → "2026년 12월 28일". 시간대에 따라 하루가 밀리지 않게 현지 자정으로 읽는다. */
export function formatDay(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00`));
}
