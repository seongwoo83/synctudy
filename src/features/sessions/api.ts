import { z } from "zod";
import { getSupabase } from "@/shared/api/supabase";

const sessionSchema = z.object({ id: z.string(), title: z.string(), held_on: z.string() });

const submissionSchema = z.object({
  id: z.string(),
  author_id: z.string(),
  body: z.string(),
  updated_at: z.string(),
});

export type StudySession = z.infer<typeof sessionSchema>;
export type Submission = z.infer<typeof submissionSchema>;

/** 최근 회차부터 */
export async function getSessions(teamId: string): Promise<StudySession[]> {
  const { data, error } = await getSupabase()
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
  if (!z.array(z.guid()).safeParse([teamId, sessionId]).success) return null;
  const { data, error } = await getSupabase()
    .from("study_sessions")
    .select("id, title, held_on")
    .eq("workspace_id", teamId)
    .eq("id", sessionId)
    .maybeSingle();
  if (error) throw error;
  return sessionSchema.nullable().parse(data);
}

/** @returns 새 회차의 id */
export async function createSession(
  teamId: string,
  { title, heldOn }: { title: string; heldOn: string },
): Promise<string> {
  const { data, error } = await getSupabase()
    .from("study_sessions")
    .insert({ workspace_id: teamId, title, held_on: heldOn })
    .select("id")
    .single();
  if (error) throw error;
  return z.object({ id: z.string() }).parse(data).id;
}

export async function getSubmissions(sessionId: string): Promise<Submission[]> {
  const { data, error } = await getSupabase()
    .from("submissions")
    .select("id, author_id, body, updated_at")
    .eq("session_id", sessionId)
    .order("created_at");
  if (error) throw error;
  return z.array(submissionSchema).parse(data);
}

/** 작성자는 DB가 로그인한 사용자로 채운다. */
export async function createSubmission(
  teamId: string,
  sessionId: string,
  body: string,
): Promise<void> {
  const { error } = await getSupabase()
    .from("submissions")
    .insert({ workspace_id: teamId, session_id: sessionId, body });
  if (error) throw error;
}

export async function updateSubmission(id: string, body: string): Promise<void> {
  const { error, count } = await getSupabase()
    .from("submissions")
    .update({ body }, { count: "exact" })
    .eq("id", id);
  if (error) throw error;
  // 권한이 없거나 이미 삭제되었으면 RLS는 오류 대신 0건을 돌려준다.
  if (count === 0) throw new Error("수정된 정리가 없습니다.");
}

export async function deleteSubmission(id: string): Promise<void> {
  const { error, count } = await getSupabase()
    .from("submissions")
    .delete({ count: "exact" })
    .eq("id", id);
  if (error) throw error;
  if (count === 0) throw new Error("삭제된 정리가 없습니다.");
}
