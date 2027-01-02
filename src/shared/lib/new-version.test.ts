import { expect, it } from "vitest";
import { shouldReload } from "./new-version";

const missing = new TypeError("Failed to fetch dynamically imported module: /assets/a.js");

it("사라진 파일 때문에 실패했을 때만 1분에 한 번 새로고침한다", () => {
  expect(shouldReload(missing, 0, 100_000)).toBe(true);
  expect(shouldReload(new Error("Unable to preload CSS for /assets/a.css"), 0, 100_000)).toBe(true);
  expect(shouldReload(missing, 70_000, 100_000)).toBe(false);
  expect(shouldReload(new Error("다른 오류"), 0, 100_000)).toBe(false);
  expect(shouldReload(null, 0, 100_000)).toBe(false);
});
