import { ButtonLink } from "@/shared/ui/button";
import { Page } from "@/shared/ui/page";

export function NotFoundPage() {
  return (
    <Page title="페이지를 찾을 수 없어요">
      <p>주소가 바뀌었거나 잘못 입력됐어요.</p>
      <div>
        <ButtonLink to="/" variant="primary">
          처음으로
        </ButtonLink>
      </div>
    </Page>
  );
}
