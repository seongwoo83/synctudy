import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "./markdown";

const render = (source: string) => renderToStaticMarkup(<Markdown>{source}</Markdown>);

describe("Markdown", () => {
  it.each([1, 2, 3, 4, 5, 6])("# %i개는 같은 단계의 제목이 된다", (level) => {
    expect(render(`${"#".repeat(level)} 제목`)).toContain(`<h${level}>제목</h${level}>`);
  });

  it("표와 코드 블록을 변환한다", () => {
    expect(render("| a |\n|---|\n| b |")).toContain("<td>b</td>");
    expect(render("```ts\nconst a = 1;\n```")).toContain("<pre><code");
  });

  it("줄바꿈 한 번도 유지한다", () => {
    expect(render("첫 줄\n둘째 줄")).toMatch(/첫 줄<br\/>\s*둘째 줄/);
  });

  it("HTML은 실행하지 않고 글자로 보여준다", () => {
    const html = render('<img src=x onerror="alert(1)">\n\n<script>alert(1)</script>');
    expect(html).not.toMatch(/<(img|script)/);
    expect(html).toContain("&lt;script&gt;");
  });

  it("javascript: 주소를 제거한다", () => {
    const html = render("[x](javascript:alert(1)) ![y](javascript:alert(1))");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<a");
  });

  it("외부 이미지를 불러오지 않고 링크로 보여준다", () => {
    const html = render("![구조도](https://example.com/a.png)");
    expect(html).not.toContain("<img");
    expect(html).toContain('href="https://example.com/a.png"');
    expect(html).toContain("이미지: 구조도");
  });

  it("링크 안의 이미지는 링크를 중첩하지 않는다", () => {
    const html = render("[![배지](https://example.com/a.png)](https://example.com)");
    expect(html.match(/<a /g)).toHaveLength(1);
  });

  // 브라우저에서는 SourceFallback이 이 오류를 받아 원문을 보여준다. (서버 렌더링은 Error Boundary를 지원하지 않는다)
  it("아주 큰 표는 변환하지 않는다", () => {
    const table = `${"|a".repeat(1000)}|\n${"|-".repeat(1000)}|\n${"a\n".repeat(1000)}`;
    expect(() => render(table)).toThrow();
  });

  it.each([
    ["인용", ">".repeat(20_000)],
    ["목록", "- ".repeat(10_000)],
    ["번호 목록", `글\n${"1. ".repeat(6_000)}`],
    ["섞인 중첩", "> - ".repeat(5_000)],
  ])("깊게 중첩한 %s은 원문을 보여준다", (_label, source) => {
    const html = render(source);
    expect(html).toContain("원문을 보여드려요");
    expect(html).not.toMatch(/<(blockquote|ul|ol)/);
  });

  it("보통 크기의 표와 중첩은 변환한다", () => {
    const table = `|a|b|c|\n|-|-|-|\n${"|1|2|3|\n".repeat(200)}`;
    expect(render(table).match(/<tr>/g)).toHaveLength(201);
    expect(render("> > > 인용")).toContain("인용");
  });
});
