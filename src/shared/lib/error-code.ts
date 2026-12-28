/** 원인을 찾을 수 있도록 메시지 대신 오류 코드만 보여준다. */
export function errorCode(error: Error): string {
  return "code" in error && typeof error.code === "string" && error.code ? error.code : error.name;
}
