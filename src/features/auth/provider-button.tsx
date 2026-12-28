import { Button } from "@/shared/ui/button";
import type { LoginProvider } from "./api";
import styles from "./provider-button.module.scss";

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
      {isPending ? "이동 중…" : LABELS[provider]}
    </Button>
  );
}
