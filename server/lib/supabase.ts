import { PostgrestClient } from "@supabase/postgrest-js";
import { supabasePublishableKey, supabaseSecretKey, supabaseUrl } from "./env.ts";

/** RLS를 건너뛰는 클라이언트. 요청한 사람의 권한은 호출하는 쪽에서 확인해야 한다. */
export function adminDb(): PostgrestClient {
  const key = supabaseSecretKey();
  return new PostgrestClient(new URL("rest/v1", supabaseUrl()).href, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
}

/** 로그인 토큰의 주인을 Supabase에 확인한다. 유효하지 않으면 null */
export async function getUserId(authorization: string | null): Promise<string | null> {
  if (!authorization?.startsWith("Bearer ")) return null;
  const response = await fetch(new URL("auth/v1/user", supabaseUrl()), {
    headers: { apikey: supabasePublishableKey(), Authorization: authorization },
  });
  if (response.status >= 500) throw new Error(`Supabase Auth 오류 (${response.status})`);
  if (!response.ok) return null;
  const user: { id?: unknown } = await response.json();
  return typeof user.id === "string" ? user.id : null;
}
