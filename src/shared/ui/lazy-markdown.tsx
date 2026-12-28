import { type ComponentType, lazy, Suspense } from "react";
import { Loading } from "./feedback";

type View = ComponentType<{ children: string }>;

/** 변환기를 불러오지 못하면(연결 끊김 등) 화면을 깨뜨리지 않고 원문을 보여준다. */
function PlainText({ children }: { children: string }) {
  return <p style={{ whiteSpace: "pre-wrap" }}>{children}</p>;
}

let loaded: View | null = null;

/** 변환기가 커서 첫 화면을 막지 않도록 따로 불러온다. */
export async function loadMarkdown(): Promise<View> {
  loaded = (await import("./markdown")).Markdown;
  return loaded;
}

const LazyView = lazy(async () => ({ default: await loadMarkdown().catch((): View => PlainText) }));

export function Markdown({ children }: { children: string }) {
  // 미리 받아 두었으면 바로 그린다. (Suspense를 거치면 React가 표시를 300ms 늦춘다)
  const View = loaded ?? LazyView;
  return (
    <Suspense fallback={<Loading />}>
      <View>{children}</View>
    </Suspense>
  );
}
