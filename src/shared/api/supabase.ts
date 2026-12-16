import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readEnv } from "@/shared/config/env";

let client: SupabaseClient | null = null;

/** 처음 사용할 때 생성한다. 환경 변수가 없으면 명확한 오류를 던진다. */
export function getSupabase(): SupabaseClient {
  if (!client) {
    const env = readEnv();
    client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}
