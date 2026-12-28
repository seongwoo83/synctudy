import { type ReactNode, useEffect } from "react";
import { Link } from "react-router";
import { BackIcon } from "./icons";
import styles from "./page.module.scss";

type PageProps = {
  title: string;
  /** 제목 아래에 붙는 짧은 정보 */
  meta?: ReactNode;
  back?: { to: string; label: string };
  action?: ReactNode;
  wide?: boolean;
  children?: ReactNode;
};

export function Page({ title, meta, back, action, wide, children }: PageProps) {
  useEffect(() => {
    document.title = title === "Synctudy" ? title : `${title} · Synctudy`;
  }, [title]);

  return (
    <main className={wide ? `${styles.page} ${styles.wide}` : styles.page}>
      <div className={styles.top}>
        {back && (
          <Link to={back.to} className={styles.back}>
            <BackIcon />
            <span>{back.label}</span>
          </Link>
        )}
        <div className={styles.heading}>
          <h1 tabIndex={-1}>{title}</h1>
          {action}
        </div>
        {meta}
      </div>
      {children}
    </main>
  );
}

type SectionProps = { title: string; action?: ReactNode; children: ReactNode };

export function Section({ title, action, children }: SectionProps) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
