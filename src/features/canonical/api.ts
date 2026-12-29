import { queryOptions } from "@tanstack/react-query";
import { z } from "zod/mini";
import { type SavedCanonical, savedCanonicalSchema } from "@/features/reports/api";
import { getDb } from "@/shared/api/supabase";
import { type Edits, editsSchema } from "./edits";

const rowSchema = z.object({
  id: z.string(),
  version: z.number(),
  status: z.enum(["draft", "confirmed"]),
  edits: editsSchema,
  updated_at: z.string(),
  confirmed_by: z.nullable(z.string()),
  confirmed_at: z.nullable(z.string()),
});
const versionSchema = z.extend(rowSchema, { run: savedCanonicalSchema });

/** 사람이 고치거나 확정한 정본. run은 바탕이 된 AI 정본이다. */
export type Version = z.infer<typeof versionSchema>;

/** 최근 판부터 */
async function getVersions(sessionId: string): Promise<Version[]> {
  if (!z.guid().safeParse(sessionId).success) return [];
  const { data, error } = await getDb()
    .from("canonical_versions")
    .select(
      "id, version, status, edits, updated_at, confirmed_by, confirmed_at, run:report_runs(id, finished_at, sources, report)",
    )
    .eq("session_id", sessionId)
    .order("version", { ascending: false });
  if (error) throw error;
  return z.array(versionSchema).parse(data);
}

export type SaveInput = {
  run: SavedCanonical;
  edits: Edits;
  /** 화면에서 본 마지막 판의 updated_at. 아직 없으면 null. 그사이 바뀌었으면 저장하지 않는다. */
  base: string | null;
  confirm: boolean;
};

export async function saveVersion({ run, edits, base, confirm }: SaveInput): Promise<Version> {
  const { data, error } = await getDb().rpc("save_canonical", {
    p_run_id: run.id,
    p_edits: edits,
    p_base: base,
    p_confirm: confirm,
  });
  if (error) throw error;
  return { ...rowSchema.parse(data), run };
}

export async function deleteDraft(id: string): Promise<void> {
  const { error, count } = await getDb()
    .from("canonical_versions")
    .delete({ count: "exact" })
    .eq("id", id);
  if (error) throw error;
  if (count === 0) throw new Error("삭제된 초안이 없습니다.");
}

export const versionsQuery = (teamId: string, sessionId: string) =>
  queryOptions({
    queryKey: ["teams", teamId, "sessions", sessionId, "canonical-versions"],
    queryFn: () => getVersions(sessionId),
  });
