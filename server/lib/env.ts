/** 서버에서만 읽는 비밀 값. VITE_로 시작하는 변수에 넣으면 브라우저에 공개된다. */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`환경 변수 ${name}이(가) 없습니다. .env.example을 참고해 주세요.`);
  return value;
}

export const supabaseUrl = () => required("VITE_SUPABASE_URL");
export const supabasePublishableKey = () => required("VITE_SUPABASE_PUBLISHABLE_KEY");
export const supabaseSecretKey = () => required("SUPABASE_SECRET_KEY");
/** 무료로 제공하는 횟수에만 쓴다. 키를 등록한 팀은 그 팀의 키를 쓴다. */
export const freeApiKey = () => required("ANTHROPIC_API_KEY");
export const reportModel = () => process.env.REPORT_MODEL || "claude-haiku-5-5";
