import { Link } from "react-router";
import { PageShell } from "@/shared/ui/page-shell";

export function NotFoundPage() {
  return (
    <PageShell title="페이지를 찾을 수 없어요">
      <Link to="/" className="text-sm underline">
        처음으로
      </Link>
    </PageShell>
  );
}
