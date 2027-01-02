import type { SessionProgress } from "./api";

/** 회차 목록에 날짜 옆으로 보여줄 상태. 만든 결과는 가장 나중 단계 하나만 적는다. */
export function progressLabels(progress: SessionProgress | undefined, memberIds: string[]) {
  const authors = progress?.submissions.map(({ author_id }) => author_id) ?? [];
  const done = memberIds.filter((id) => authors.includes(id)).length;
  const submitted = done === memberIds.length ? "모두 제출" : `${done}/${memberIds.length} 제출`;
  return [submitted, progress && resultLabel(progress)].filter((label) => label !== undefined);
}

function resultLabel({ report_runs, canonical_versions }: SessionProgress): string | undefined {
  if (canonical_versions.some(({ status }) => status === "confirmed")) return "정본 확정";
  if (report_runs.some(({ kind }) => kind === "canonical")) return "정본 초안 있음";
  if (report_runs.length > 0) return "리포트 있음";
}
