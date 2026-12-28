/** DB의 submissions.body 제한과 같은 값 */
export const MAX_BODY_LENGTH = 20_000;

/** Postgres char_length와 같게 센다. (이모지는 "".length로 세면 2가 된다.) */
export function bodyLength(body: string): number {
  return [...body].length;
}

export function canSubmit(body: string): boolean {
  return body.trim() !== "" && bodyLength(body) <= MAX_BODY_LENGTH;
}
