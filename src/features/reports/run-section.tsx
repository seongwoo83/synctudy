import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Submission } from "@/features/sessions/api";
import { formatTime } from "@/shared/lib/date";
import { Button } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { ForwardIcon } from "@/shared/ui/icons";
import list from "@/shared/ui/list.module.scss";
import { Section } from "@/shared/ui/page";
import type { Saved } from "./api";
import { hasChanged, type RunState, reasonFor } from "./use-run";

type NoticeProps = { state: RunState; isOwner: boolean };

/** 만드는 중이거나 실패했을 때의 안내. 실패는 다시 만들 수 있는 운영자에게만 알린다. */
export function RunNotice({ state: { run, start, isMaking, isBlocked }, isOwner }: NoticeProps) {
  if (isMaking) {
    return (
      <p role="status" className={list.empty}>
        만들고 있어요. 보통 1~3분 걸리고, 화면을 떠나도 계속 만들어요.
      </p>
    );
  }
  if (!isOwner) return null;
  if (isBlocked) {
    return (
      <p role="status" className={list.empty}>
        같은 회차의 리포트나 정본을 만들고 있어요. 끝나면 시작할 수 있어요.
      </p>
    );
  }
  if (start.error) {
    return (
      <ErrorNotice>
        {reasonFor("code" in start.error ? String(start.error.code) : null)}
      </ErrorNotice>
    );
  }
  if (run.data && run.data.status !== "succeeded") {
    const code = run.data.status === "failed" ? run.data.error_code : "timed_out";
    return <ErrorNotice>{reasonFor(code)}</ErrorNotice>;
  }
  return null;
}

type Props = {
  title: string;
  /** 결과 화면으로 가는 링크 */
  link: { to: string; label: string };
  startLabel: string;
  saved: UseQueryResult<Saved | null>;
  state: RunState;
  isOwner: boolean;
  /** 만들 조건을 갖췄는지 */
  isReady: boolean;
  submissions: Submission[];
  /** 만든 시각 뒤에 붙는 상태 */
  note?: string;
  onStart: () => void;
  /** 아직 만들지 않았을 때의 설명 */
  children: ReactNode;
};

/** 회차 화면에 보이는 리포트나 정본의 상태와 입구 */
export function RunSection(props: Props) {
  const { title, link, saved, state, isOwner, submissions } = props;

  if (state.run.isLoadingError || saved.isLoadingError) {
    return (
      <Section title={title}>
        <ErrorNotice
          error={state.run.error ?? saved.error}
          onRetry={() => {
            void state.run.refetch();
            void saved.refetch();
          }}
        >
          상태를 불러오지 못했어요.
        </ErrorNotice>
      </Section>
    );
  }

  return (
    <Section
      title={title}
      action={
        isOwner &&
        !saved.data && (
          <Button
            variant="primary"
            isDisabled={!props.isReady || !state.canStart}
            onPress={props.onStart}
          >
            {props.startLabel}
          </Button>
        )
      }
    >
      {saved.isPending && <Loading />}
      {/* 이미 만든 결과가 있으면 다른 결과를 만드는 중이라는 안내는 필요 없다. */}
      {!(saved.data && state.isBlocked) && <RunNotice state={state} isOwner={isOwner} />}
      {saved.data && (
        <Link to={link.to} className={list.row}>
          <span className={list.main}>
            <span className={list.title}>{link.label}</span>
            <br />
            <span className={list.sub}>
              {formatTime(saved.data.finished_at)}에 만듦{props.note && ` · ${props.note}`}
              {hasChanged(saved.data, submissions) && " · 이후 바뀐 정리가 있어요"}
            </span>
          </span>
          <ForwardIcon />
        </Link>
      )}
      {saved.data === null && !state.isMaking && <p>{props.children}</p>}
    </Section>
  );
}
