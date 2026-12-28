export type Note = { author: string; body: string };
export type Sentence = { id: string; author: string; text: string };

/** 표의 구분선(|---|)이나 가로선처럼 글자가 없는 줄 */
const NO_TEXT = /^[^\p{L}\p{N}]*$/u;

/** 정리를 문장으로 나눈다. 코드 블록은 줄 사이의 맥락이 중요해 통째로 한 문장으로 둔다. */
export function splitSentences(body: string): string[] {
  const sentences: string[] = [];
  let code: string[] | null = null;

  for (const line of body.split(/\r\n|\r|\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      if (code) sentences.push(code.join("\n"));
      code = code ? null : [];
    } else if (code) {
      code.push(line);
    } else {
      sentences.push(...line.split(/(?<=[.!?。])\s+/));
    }
  }
  // 닫지 않은 코드 블록
  if (code) sentences.push(code.join("\n"));

  return sentences.map((sentence) => sentence.trim()).filter((sentence) => !NO_TEXT.test(sentence));
}

/** AI에는 이름 대신 P1, P2로 보낸다. 문장 번호는 P1-1 형식이다. */
export function numberSentences(notes: Note[]): Sentence[] {
  return notes.flatMap(({ author, body }, person) =>
    splitSentences(body).map((text, index) => ({
      id: `P${person + 1}-${index + 1}`,
      author,
      text,
    })),
  );
}
