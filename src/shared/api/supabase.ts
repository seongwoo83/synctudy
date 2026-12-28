import { AuthClient, type GoTrueClient } from "@supabase/auth-js";
import { PostgrestClient } from "@supabase/postgrest-js";
import { readEnv } from "@/shared/config/env";

type Supabase = { auth: GoTrueClient; db: PostgrestClient };

let client: Supabase | null = null;

/**
 * 처음 사용할 때 생성한다. 환경 변수가 없으면 명확한 오류를 던진다.
 * 쓰지 않는 Realtime, Storage, Functions가 번들에 들어가지 않도록
 * supabase-js의 createClient가 하는 일 중 로그인과 DB 조회만 직접 구성한다.
 */
function getClient(): Supabase {
  if (client) return client;
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = readEnv();
  const base = new URL(url);

  const auth = new AuthClient({
    url: new URL("auth/v1", base).href,
    headers: { Authorization: `Bearer ${key}`, apikey: key },
    // supabase-js의 기본값과 같은 이름이어야 이미 로그인한 사용자가 유지된다.
    storageKey: `sb-${base.hostname.split(".")[0]}-auth-token`,
    flowType: "pkce",
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  });

  const db = new PostgrestClient(new URL("rest/v1", base).href, {
    // 요청할 때마다 현재 세션의 토큰을 붙인다. 만료가 가까우면 getSession이 갱신한다.
    fetch: async (input, init) => {
      const { data } = await auth.getSession();
      const headers = new Headers(init?.headers);
      headers.set("apikey", key);
      headers.set("Authorization", `Bearer ${data.session?.access_token ?? key}`);
      return fetch(input, { ...init, headers });
    },
  });

  client = { auth, db };
  return client;
}

export const getAuth = () => getClient().auth;
export const getDb = () => getClient().db;
