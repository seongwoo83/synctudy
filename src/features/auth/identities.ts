import type { UserIdentity } from "@supabase/supabase-js";
import { getSupabase } from "@/shared/api/supabase";
import type { LoginProvider } from "./api";

export const PROVIDER_LABELS: Record<LoginProvider, string> = {
  google: "Google",
  kakao: "카카오",
};

export async function getIdentities(): Promise<UserIdentity[]> {
  const { data, error } = await getSupabase().auth.getUserIdentities();
  if (error) throw error;
  return data.identities;
}

/** 성공하면 브라우저가 로그인 제공자 화면으로 이동한다. */
export async function linkProvider(provider: LoginProvider): Promise<void> {
  const { error } = await getSupabase().auth.linkIdentity({
    provider,
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) throw error;
}

export async function unlinkProvider(identity: UserIdentity): Promise<void> {
  const { auth } = getSupabase();
  const { error } = await auth.unlinkIdentity(identity);
  if (error) throw error;
  // 해제하면 대표 이메일이 바뀔 수 있어 세션의 사용자 정보를 갱신한다.
  // 해제는 이미 끝났으므로 갱신에 실패해도 오류로 처리하지 않는다.
  await auth.refreshSession();
}

type IdentityEmail = Pick<UserIdentity, "identity_id" | "identity_data">;

function verifiedEmail({ identity_data }: IdentityEmail): string | null {
  return identity_data?.email && identity_data.email_verified === true ? identity_data.email : null;
}

/**
 * 해제한 뒤 남는 인증된 이메일. null이면 해제하면 안 된다.
 * Supabase는 해제할 때 대표 이메일을 남은 로그인 수단의 이메일로 바꾸거나 비운다.
 */
export function emailAfterUnlink(
  identities: IdentityEmail[],
  target: IdentityEmail,
  currentEmail: string | undefined,
): string | null {
  const emails = identities
    .filter(({ identity_id }) => identity_id !== target.identity_id)
    .map(verifiedEmail)
    .filter((email) => email !== null);
  return emails.find((email) => email === currentEmail) ?? emails[0] ?? null;
}
