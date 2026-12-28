import { expect, it } from "vitest";
import { formatDay, today } from "./date";

it("날짜를 하루도 밀리지 않게 표시한다", () => {
  expect(formatDay("2026-12-28")).toBe("2026년 12월 28일");
});

it("현지 시간 기준으로 오늘을 구한다", () => {
  expect(today(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
});
