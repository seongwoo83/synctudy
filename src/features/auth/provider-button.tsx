import { Button } from "@/shared/ui/button";
import type { LoginProvider } from "./api";
import googleLogo from "./google-logo.png";
import styles from "./provider-button.module.scss";

// 두 로고 모두 각 사가 배포하는 공식 디자인 리소스다. 모양과 색을 바꾸지 않는다.
const LOGOS: Record<LoginProvider, React.ReactNode> = {
  google: <img src={googleLogo} alt="" width={20} height={20} />,
  kakao: (
    <svg viewBox="27.02 16.52 12.96 12.7" width={20} height={20} fill="#000000" aria-hidden="true">
      <path d="m33.501 16.5225c-3.5788 0-6.4785 2.4812-6.4785 5.5416 0 1.9671 1.1994 3.6955 3.0067 4.6782l-.6111 2.469c-.0227.0737-.0049.1527.0438.2071.0356.0386.0842.0596.1312.0596.0406 0 .0811-.014.1151-.0439l2.6258-1.9197c.3777.0579.7667.0895 1.1654.0895 3.5773 0 6.4786-2.4813 6.4786-5.5416s-2.8997-5.5398-6.477-5.5398z" />
    </svg>
  ),
};

const LABELS: Record<LoginProvider, string> = {
  google: "Google로 로그인",
  kakao: "카카오 로그인",
};

type Props = {
  provider: LoginProvider;
  isPending: boolean;
  isDisabled: boolean;
  onPress: () => void;
};

export function ProviderButton({ provider, isPending, isDisabled, onPress }: Props) {
  return (
    <Button
      isDisabled={isDisabled}
      onPress={onPress}
      className={provider === "kakao" ? `${styles.button} ${styles.kakao}` : styles.button}
    >
      {LOGOS[provider]}
      {isPending ? "이동 중…" : LABELS[provider]}
    </Button>
  );
}
