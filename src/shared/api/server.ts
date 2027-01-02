import { z } from "zod/mini";
import { getAuth } from "./supabase";

/** 서버가 알려준 이유. code는 화면 문구를 고르는 데 쓴다. */
export class ServerError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

/** 로그인한 사용자로 우리 서버(server/api)에 요청한다. */
export async function postJson(path: string, body: unknown): Promise<void> {
  const { data } = await getAuth().getSession();
  const response = await fetch(path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify(body),
  });
  if (response.ok) return;
  const failure = z
    .object({ message: z.string() })
    .safeParse(await response.json().catch(() => null));
  throw new ServerError(failure.success ? failure.data.message : `HTTP_${response.status}`);
}
