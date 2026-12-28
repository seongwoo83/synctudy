import type { ReactNode } from "react";
import { errorCode } from "@/shared/lib/error-code";
import { Button } from "./button";
import styles from "./feedback.module.scss";
import { AlertIcon } from "./icons";

export function Loading({ children = "불러오는 중…" }: { children?: ReactNode }) {
  return (
    <p role="status" className={styles.loading}>
      {children}
    </p>
  );
}

type ErrorNoticeProps = { children: ReactNode; error?: Error | null; onRetry?: () => void };

export function ErrorNotice({ children, error, onRetry }: ErrorNoticeProps) {
  return (
    <div role="alert" className={styles.error}>
      <AlertIcon />
      <p>
        {children}
        {error && <span className={styles.code}> (오류 코드: {errorCode(error)})</span>}
      </p>
      {onRetry && (
        <Button variant="raised" onPress={onRetry}>
          다시 시도
        </Button>
      )}
    </div>
  );
}
