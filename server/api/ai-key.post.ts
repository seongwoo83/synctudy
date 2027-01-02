import Anthropic from "@anthropic-ai/sdk";
import { defineHandler, HTTPError } from "nitro";
import { z } from "zod";
import { keyProblem, parseApiKey } from "../lib/api-key.ts";
import { reportModel } from "../lib/env.ts";
import { adminDb, getUserId } from "../lib/supabase.ts";

const bodySchema = z.object({ teamId: z.guid(), key: z.string().max(1000) });

const fail = (status: number, code: string) => new HTTPError({ status, message: code });

/** 팀에서 쓸 Anthropic API 키를 확인하고 저장한다. 키는 응답이나 로그에 남기지 않는다. */
export default defineHandler(async (event) => {
  const userId = await getUserId(event.req.headers.get("authorization"));
  if (!userId) throw fail(401, "not_signed_in");

  const body = bodySchema.safeParse(await event.req.json().catch(() => null));
  if (!body.success) throw fail(400, "invalid_request");
  const key = parseApiKey(body.data.key);
  if (!key) throw fail(400, "key_format");

  // 비용이 들지 않는 모델 조회로 쓸 수 있는 키인지 본다. 잔액은 실제로 만들 때만 알 수 있다.
  try {
    const client = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 15_000 });
    await client.models.retrieve(reportModel());
  } catch (error) {
    const problem = keyProblem(error);
    if (problem) throw fail(400, problem);
    if (error instanceof Anthropic.NotFoundError) throw fail(400, "key_model");
    console.error("[ai-key] check", (error as Error).name);
    throw fail(502, "key_check_failed");
  }

  const { error } = await adminDb().rpc("save_ai_key", {
    p_workspace_id: body.data.teamId,
    p_user_id: userId,
    p_key: key,
  });
  if (error?.message === "not_allowed") throw fail(403, "not_allowed");
  if (error) {
    console.error("[ai-key] save_ai_key", error.code);
    throw fail(500, "save_failed");
  }
  return { ok: true };
});
