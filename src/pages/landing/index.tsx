import { useEffect } from "react";
import { StartLink } from "@/features/auth/start-link";
import { ButtonLink } from "@/shared/ui/button";
import { Mark } from "@/shared/ui/mark";
import { Flow } from "./flow";
import styles from "./landing.module.scss";

/** 설명은 사용 방법 화면(/guide)에 두고, 여기에는 문구만 보여준다. */
const LINES = [
  ["같은 책을 펴고", "같은 시간을 보냈는데"],
  ["내가 지나친 한 줄이", "누군가에겐 오래 남았어요"],
  ["다르게 이해한 만큼", "나눌 이야기가 생겨요"],
];

export function LandingPage() {
  useEffect(() => {
    document.title = "Synctudy";
  }, []);

  return (
    <main className={styles.main}>
      <Flow />
      <div className={styles.hero}>
        <h1 tabIndex={-1}>
          같이 공부해도 <br />
          이해한 건 서로 달라요
        </h1>
        <Mark className={styles.mark} />
      </div>

      {LINES.map(([first, second]) => (
        <p key={first} className={styles.line}>
          {first} <br />
          {second}
        </p>
      ))}

      <div className={styles.closing}>
        <h2>
          혼자 쓴 정리가 <br />
          함께 읽는 기록이 되도록
        </h2>
        <div className={styles.actions}>
          <StartLink />
          <ButtonLink to="/guide">사용 방법</ButtonLink>
        </div>
      </div>
    </main>
  );
}
