// 한 줄에서 인용(>)이나 목록(-, 1.) 기호가 50번 이상 이어지는 경우
const DEEP_NESTING = /^(?:[ \t]*(?:>|(?:[-*+]|\d{1,9}[.)])(?=[ \t]))){50}/m;

/** 깊은 중첩은 분석하는 데만 몇 초 이상 걸려, 분석하기 전에 원문에서 확인한다. */
export function isDeeplyNested(source: string): boolean {
  return DEEP_NESTING.test(source);
}

const MAX_DEPTH = 100;
const MAX_TABLE_CELLS = 5_000;

type Node = { type: string; align?: unknown[] | null; children?: Node[] };

/**
 * 짧은 글로도 화면을 멈추게 할 수 있는 구조(깊은 중첩, 아주 큰 표)면 오류를 던진다.
 * 깊은 글에서도 안전하도록 재귀 대신 반복문으로 확인한다.
 */
export function remarkLimitComplexity() {
  return (tree: Node) => {
    let tableCells = 0;
    const stack = [{ node: tree, depth: 0 }];
    for (let item = stack.pop(); item; item = stack.pop()) {
      const { node, depth } = item;
      const children = node.children ?? [];
      // 셀이 적은 행도 머리글의 열 수만큼 채워서 그려진다.
      if (node.type === "table") tableCells += children.length * (node.align?.length ?? 0);
      if (depth > MAX_DEPTH || tableCells > MAX_TABLE_CELLS) {
        throw new Error("마크다운 구조가 너무 복잡합니다.");
      }
      for (const child of children) stack.push({ node: child, depth: depth + 1 });
    }
  };
}
