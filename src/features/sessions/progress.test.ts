import { expect, it } from "vitest";
import type { SessionProgress } from "./api";
import { progressLabels } from "./progress";

const progress = (
  kinds: ("report" | "canonical")[],
  statuses: ("draft" | "confirmed")[] = [],
): SessionProgress => ({
  id: "s",
  submissions: [{ author_id: "a" }, { author_id: "나간 사람" }],
  report_runs: kinds.map((kind) => ({ kind })),
  canonical_versions: statuses.map((status) => ({ status })),
});

it("지금 있는 팀원의 제출만 센다", () => {
  expect(progressLabels(progress([]), ["a", "b"])).toEqual(["1/2 제출"]);
  expect(progressLabels(progress([]), ["a"])).toEqual(["모두 제출"]);
  expect(progressLabels(undefined, ["a"])).toEqual(["0/1 제출"]);
});

it("만든 결과는 가장 나중 단계만 보여준다", () => {
  const result = (...args: Parameters<typeof progress>) =>
    progressLabels(progress(...args), ["a"])[1];
  expect(result(["report"])).toBe("리포트 있음");
  expect(result(["report", "canonical"])).toBe("정본 초안 있음");
  expect(result(["report", "canonical"], ["draft"])).toBe("정본 초안 있음");
  // 확정한 뒤 다음 판을 고치고 있어도 팀원이 볼 확정본이 있다.
  expect(result(["report", "canonical"], ["draft", "confirmed"])).toBe("정본 확정");
});
