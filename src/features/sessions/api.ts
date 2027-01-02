import { queryOptions } from "@tanstack/react-query";
import { z } from "zod/mini";
import { queryClient } from "@/shared/api/query-client";
import { getDb } from "@/shared/api/supabase";

const sessionSchema = z.object({ id: z.string(), title: z.string(), held_on: z.string() });

const submissionSchema = z.object({
  id: z.string(),
  author_id: z.string(),
  body: z.string(),
  updated_at: z.string(),
});

const submissionColumns = "id, author_id, body, updated_at";

export type StudySession = z.infer<typeof sessionSchema>;
export type Submission = z.infer<typeof submissionSchema>;

const isId = (value: string) => z.guid().safeParse(value).success;

/** 최근 회차부터 */
export async function getSessions(teamId: string): Promise<StudySession[]> {
  if (!isId(teamId)) return [];
  const { data, error } = await getDb()
    .from("study_sessions")
    .select("id, title, held_on")
    .eq("workspace_id", teamId)
    .order("held_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return z.array(sessionSchema).parse(data);
}

/** 없는 회차이거나 멤버가 아니면 null */
export async function getSession(teamId: string, sessionId: string): Promise<StudySession | null> {
  if (!isId(teamId) || !isId(sessionId)) return null;
  const { data, error } = await getDb()
    .from("study_sessions")
    .select("id, title, held_on")
    .eq("workspace_id", teamId)
    .eq("id", sessionId)
    .maybeSingle();
  if (error) throw error;
  return z.nullable(sessionSchema).parse(data);
}

/** @returns 새 회차의 id */
export async function createSession(
  teamId: string,
  { title, heldOn }: { title: string; heldOn: string },
): Promise<string> {
  const { data, error } = await getDb()
    .from("study_sessions")
    .insert({ workspace_id: teamId, title, held_on: heldOn })
    .select("id")
    .single();
  if (error) throw error;
  return z.object({ id: z.string() }).parse(data).id;
}

export async function getSubmissions(sessionId: string): Promise<Submission[]> {
  if (!isId(sessionId)) return [];
  const { data, error } = await getDb()
    .from("submissions")
    .select(submissionColumns)
    .eq("session_id", sessionId)
    .order("created_at");
  if (error) throw error;
  return z.array(submissionSchema).parse(data);
}

const progressSchema = z.object({
  id: z.string(),
  submissions: z.array(z.object({ author_id: z.string() })),
  /** 완성된 리포트나 정본 */
  report_runs: z.array(z.object({ kind: z.enum(["report", "canonical"]) })),
  canonical_versions: z.array(z.object({ status: z.enum(["draft", "confirmed"]) })),
});

export type SessionProgress = z.infer<typeof progressSchema>;

/** 회차마다 누가 제출했고 무엇을 만들었는지. 본문은 받지 않는다. @returns 회차 id → 진행 상태 */
async function getProgress(teamId: string): Promise<Record<string, SessionProgress>> {
  if (!isId(teamId)) return {};
  // submissions를 바로 조회하면 기록이 쌓였을 때 API의 최대 행 수에 걸려 일부가 빠질 수 있다.
  const { data, error } = await getDb()
    .from("study_sessions")
    .select("id, submissions(author_id), report_runs(kind), canonical_versions(status)")
    .eq("report_runs.status", "succeeded")
    .eq("workspace_id", teamId);
  if (error) throw error;
  return Object.fromEntries(
    z
      .array(progressSchema)
      .parse(data)
      .map((progress) => [progress.id, progress]),
  );
}

/** 작성자는 DB가 로그인한 사용자로 채운다. */
export async function createSubmission(
  teamId: string,
  sessionId: string,
  body: string,
): Promise<Submission> {
  const { data, error } = await getDb()
    .from("submissions")
    .insert({ workspace_id: teamId, session_id: sessionId, body })
    .select(submissionColumns)
    .single();
  if (error) throw error;
  return submissionSchema.parse(data);
}

/** 편집을 시작한 뒤 다른 곳에서 바뀌었으면 덮어쓰지 않고 오류를 던진다. */
export async function updateSubmission(
  { id, updated_at }: Pick<Submission, "id" | "updated_at">,
  body: string,
): Promise<Submission> {
  const { data, error } = await getDb()
    .from("submissions")
    .update({ body })
    .eq("id", id)
    .eq("updated_at", updated_at)
    .select(submissionColumns)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("정리가 그사이 수정되었거나 삭제되었습니다.");
  return submissionSchema.parse(data);
}

export async function deleteSubmission(id: string): Promise<void> {
  const { error, count } = await getDb()
    .from("submissions")
    .delete({ count: "exact" })
    .eq("id", id);
  if (error) throw error;
  if (count === 0) throw new Error("삭제된 정리가 없습니다.");
}

export const sessionsQuery = (teamId: string) =>
  queryOptions({
    queryKey: ["teams", teamId, "sessions"],
    queryFn: () => getSessions(teamId),
  });

export const sessionQuery = (teamId: string, sessionId: string) =>
  queryOptions({
    queryKey: ["teams", teamId, "sessions", sessionId],
    queryFn: () => getSession(teamId, sessionId),
    // 목록에서 본 회차면 제목을 기다리지 않고 바로 보여준다.
    placeholderData: () =>
      queryClient.getQueryData(sessionsQuery(teamId).queryKey)?.find(({ id }) => id === sessionId),
  });

export const submissionsQuery = (teamId: string, sessionId: string) =>
  queryOptions({
    queryKey: ["teams", teamId, "sessions", sessionId, "submissions"],
    queryFn: () => getSubmissions(sessionId),
  });

export const progressQuery = (teamId: string) =>
  queryOptions({
    queryKey: ["teams", teamId, "progress"],
    queryFn: () => getProgress(teamId),
  });
