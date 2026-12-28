import { expect, it } from "vitest";
import { formatDay } from "./date";

it("날짜를 하루도 밀리지 않게 표시한다", () => {
  expect(formatDay("2026-12-28")).toBe("2026년 12월 28일");
});
