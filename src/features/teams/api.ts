import { queryOptions } from "@tanstack/react-query";
import { z } from "zod/mini";
import { queryClient } from "@/shared/api/query-client";
import { getDb } from "@/shared/api/supabase";

const teamSchema = z.object({ id: z.string(), name: z.string() });

const memberSchema = z.object({
  user_id: z.string(),
  role: z.enum(["owner", "member"]),
  profiles: z.object({ display_name: z.nullable(z.string()), avatar_url: z.nullable(z.string()) }),
});

const invitationSchema = z.object({ token: z.string(), expires_at: z.string() });

const invitationPreviewSchema = z.object({
  workspace_id: z.string(),
  workspace_name: z.string(),
  is_member: z.boolean(),
});

export type Team = z.infer<typeof teamSchema>;
export type TeamMember = z.infer<typeof memberSchema>;
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;

const isId = (value: string) => z.guid().safeParse(value).success;

/** RLS가 내가 속한 팀만 돌려준다. */
export async function getTeams(): Promise<Team[]> {
  const { data, error } = await getDb().from("workspaces").select("id, name").order("created_at");
  if (error) throw error;
  return z.array(teamSchema).parse(data);
}

/** 없는 팀이거나 멤버가 아니면 null */
export async function getTeam(teamId: string): Promise<Team | null> {
  if (!isId(teamId)) return null;
  const { data, error } = await getDb()
    .from("workspaces")
    .select("id, name")
    .eq("id", teamId)
    .maybeSingle();
  if (error) throw error;
  return z.nullable(teamSchema).parse(data);
}

export async function getTeamMembers(teamId: string): Promise<TeamMember[]> {
  if (!isId(teamId)) return [];
  const { data, error } = await getDb()
    .from("workspace_members")
    .select("user_id, role, profiles(display_name, avatar_url)")
    .eq("workspace_id", teamId)
    .order("created_at");
  if (error) throw error;
  return z.array(memberSchema).parse(data);
}

/** @returns 새 팀의 id */
export async function createTeam(name: string): Promise<string> {
  const { data, error } = await getDb().rpc("create_workspace", { p_name: name });
  if (error) throw error;
  return z.string().parse(data);
}

/** 멤버를 내보내거나 스스로 나간다. */
export async function removeMember(teamId: string, userId: string): Promise<void> {
  const { error, count } = await getDb()
    .from("workspace_members")
    .delete({ count: "exact" })
    .eq("workspace_id", teamId)
    .eq("user_id", userId);
  if (error) throw error;
  // 권한이 없으면 RLS는 오류 대신 0건을 돌려준다.
  if (count === 0) throw new Error("삭제된 멤버가 없습니다.");
}

/** 새 초대 링크를 만든다. 이전 링크는 무효가 된다. 링크는 이때만 볼 수 있다. */
export async function issueInvitation(teamId: string): Promise<{ url: string; expiresAt: string }> {
  const { data, error } = await getDb()
    .rpc("issue_invitation", { p_workspace_id: teamId })
    .single();
  if (error) throw error;
  const { token, expires_at } = invitationSchema.parse(data);
  // 토큰을 # 뒤에 두면 서버로 전송되지 않아 접속 로그에 남지 않는다.
  return { url: `${window.location.origin}/invite#${token}`, expiresAt: expires_at };
}

/** 현재 초대 링크의 만료 시각. 발급한 링크가 없으면 null (운영자만 조회 가능) */
export async function getInvitationExpiry(teamId: string): Promise<string | null> {
  const { data, error } = await getDb()
    .from("invitations")
    .select("expires_at")
    .eq("workspace_id", teamId)
    .maybeSingle();
  if (error) throw error;
  return z.nullable(z.object({ expires_at: z.string() })).parse(data)?.expires_at ?? null;
}

/** 만료되었거나 없는 초대면 null */
export async function previewInvitation(token: string): Promise<InvitationPreview | null> {
  const { data, error } = await getDb().rpc("preview_invitation", { p_token: token }).maybeSingle();
  if (error) throw error;
  return z.nullable(invitationPreviewSchema).parse(data);
}

/** @returns 참여한 팀의 id */
export async function acceptInvitation(token: string): Promise<string> {
  const { data, error } = await getDb().rpc("accept_invitation", { p_token: token });
  if (error) throw error;
  return z.string().parse(data);
}

export const teamsQuery = queryOptions({ queryKey: ["teams"], queryFn: getTeams });

export const teamQuery = (teamId: string) =>
  queryOptions({
    queryKey: ["teams", teamId],
    queryFn: () => getTeam(teamId),
    // 목록에서 본 팀이면 이름을 기다리지 않고 바로 보여준다.
    placeholderData: () =>
      queryClient.getQueryData(teamsQuery.queryKey)?.find(({ id }) => id === teamId),
  });

export const membersQuery = (teamId: string) =>
  queryOptions({ queryKey: ["teams", teamId, "members"], queryFn: () => getTeamMembers(teamId) });
