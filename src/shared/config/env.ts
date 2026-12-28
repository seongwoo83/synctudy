import { z } from "zod/mini";

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().check(z.minLength(1)),
});

export type Env = z.infer<typeof envSchema>;

/**
 * 브라우저에 노출되는 공개 설정만 읽는다.
 * secret / service_role 키는 여기(VITE_*)에 절대 두지 않는다.
 */
export function readEnv(source: Record<string, unknown> = import.meta.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const missing = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(
      `환경 변수가 올바르지 않습니다: ${missing}. .env.example을 참고해 .env.local을 만들어 주세요.`,
    );
  }
  return result.data;
}
