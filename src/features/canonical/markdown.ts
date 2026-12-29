import { authorsOf, isDisputed, splitTopics } from "./canonical";
import { type Doc, type DocStatement, type DocTopic, withoutRemoved } from "./edits";

/** 한 줄로 만들고, 글자로 쓴 기호가 서식으로 바뀌지 않게 한다. */
function escapeText(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\`*_[\]<>~|#&]/g, "\\$&")
    .replace(/^([-+])/, "\\$1")
    .replace(/^(\d+)([.)])/, "$1\\$2");
}

/** 결론은 여러 줄일 수 있어 인용 블록으로 줄을 살린다. */
function quoteLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .flatMap((line, index) => [...(index > 0 ? [">"] : []), `> ${escapeText(line)}`]);
}

type Options = { title: string; status: string; doc: Doc; nameOf: (author: string) => string };

/** 팀 정본을 마크다운 문서로 만든다. 문장마다 끝에 [작성자]가 붙는다. */
export function toMarkdown({ title, status, doc: rawDoc, nameOf }: Options): string {
  const doc = withoutRemoved(rawDoc);
  const { shared, single } = splitTopics(doc);

  const line = (statement: DocStatement) =>
    `- ${escapeText(statement.text)} [${authorsOf(statement).map(nameOf).map(escapeText).join(", ")}]`;
  const topicLines = (topics: DocTopic[]) =>
    topics.flatMap(({ title: topic, statements }) => [
      `### ${escapeText(topic)}`,
      "",
      ...statements.map((s) => (isDisputed(doc, s) ? `${line(s)} (다른 설명도 있음)` : line(s))),
      "",
    ]);
  const section = (heading: string, lines: string[]) =>
    lines.length > 0 ? [`## ${heading}`, "", ...lines] : [];

  const lines = [
    `# ${escapeText(title)} 팀 정본`,
    "",
    `> ${escapeText(status)}`,
    "",
    ...section("여러 사람이 쓴 내용", topicLines(shared)),
    ...section("한 사람만 쓴 내용", topicLines(single)),
    ...section(
      "설명이 갈린 내용",
      doc.issues.flatMap((issue) => [
        `### ${escapeText(issue.title)}`,
        "",
        ...issue.positions.map(line),
        ...(issue.positions.length > 0 ? [""] : []),
        ...(issue.conclusion
          ? ["**팀의 결론**", "", ...quoteLines(issue.conclusion)]
          : ["아직 결론이 없어요."]),
        "",
      ]),
    ),
    ...section("다음에 확인할 질문", doc.questions.map(line)),
  ];
  return `${lines.join("\n").trim()}\n`;
}

/** 파일 이름에 쓸 수 없는 글자를 뺀다. */
export function fileName(title: string): string {
  const safe = title
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${safe} 팀 정본.md`;
}

export function downloadMarkdown(name: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // 일부 브라우저는 누른 뒤에 파일을 읽으므로 바로 지우지 않는다.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
