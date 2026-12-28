import { createContext, use, useId } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

const InsideLink = createContext(false);

const components: Components = {
  a: ({ node: _node, children, href, ...props }) => {
    // 각주처럼 글 안에서 이동하는 링크는 같은 탭에서 연다.
    const external = href?.startsWith("#") ? {} : { target: "_blank", rel: "noreferrer" };
    return (
      <a {...props} href={href} {...external}>
        <InsideLink value={true}>{children}</InsideLink>
      </a>
    );
  },
  // 글을 여는 것만으로 외부 서버에 접속하지 않도록 이미지는 링크로 보여준다.
  img: function ImageLink({ src, alt }) {
    const insideLink = use(InsideLink);
    const label = `이미지: ${alt || "설명 없음"}`;
    if (insideLink || typeof src !== "string" || !src) return <span>{label}</span>;
    return (
      <a href={src} target="_blank" rel="noreferrer">
        {label}
      </a>
    );
  },
  // 넓은 표는 화면을 밀어내지 않고 표 안에서 스크롤한다.
  table: ({ node: _node, ...props }) => (
    <div className="overflow-x-auto">
      <table {...props} />
    </div>
  ),
};

/**
 * 사용자가 쓴 마크다운을 서식으로 보여준다. 모양은 index.css의 .markdown에서 정한다.
 * 글에 섞인 HTML은 실행하지 않고 글자로 보여주며, javascript: 같은 주소는 제거된다(react-markdown 기본 동작).
 */
export function Markdown({ children }: { children: string }) {
  // 한 화면에 여러 글이 있어도 각주 링크가 섞이지 않게 한다.
  const id = useId();
  return (
    <div className="markdown">
      <ReactMarkdown
        // remarkBreaks: 줄바꿈 한 번도 그대로 줄을 바꾼다. (마크다운 기본 동작은 이어 붙이기)
        remarkPlugins={[remarkGfm, remarkBreaks]}
        remarkRehypeOptions={{ clobberPrefix: `${id}-`, footnoteLabel: "각주" }}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
