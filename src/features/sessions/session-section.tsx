import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useState, useTransition } from "react";
import { Link } from "react-router";
import { formatDay } from "@/shared/lib/date";
import { Button } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { ForwardIcon } from "@/shared/ui/icons";
import list from "@/shared/ui/list.module.scss";
import { Section } from "@/shared/ui/page";
import { sessionQuery, sessionsQuery, submissionsQuery, submittersQuery } from "./api";

const CreateSessionDialog = lazy(() => import("./create-session-dialog"));

type Props = { teamId: string; isOwner: boolean; memberIds: string[] };

export function SessionSection({ teamId, isOwner, memberIds }: Props) {
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [opening, startOpening] = useTransition();
  const sessions = useQuery(sessionsQuery(teamId));
  const submitters = useQuery(submittersQuery(teamId));

  /** 불러오지 못했으면 표시하지 않는다. 회차 목록은 그대로 쓸 수 있다. */
  function progress(sessionId: string): string {
    if (!submitters.data || memberIds.length === 0) return "";
    const authors = submitters.data[sessionId] ?? [];
    const done = memberIds.filter((id) => authors.includes(id)).length;
    return done === memberIds.length ? " · 모두 제출" : ` · ${done}/${memberIds.length} 제출`;
  }

  /** 누르기 직전에 미리 받아 두면 화면이 바로 뜬다. */
  function prefetch(sessionId: string) {
    void queryClient.prefetchQuery(sessionQuery(teamId, sessionId));
    void queryClient.prefetchQuery(submissionsQuery(teamId, sessionId));
  }

  return (
    <Section
      title="회차"
      action={
        isOwner && (
          <Button
            variant="primary"
            isPending={opening}
            onPress={() => startOpening(() => setCreating(true))}
          >
            회차 만들기
          </Button>
        )
      }
    >
      {sessions.isPending && <Loading />}
      {sessions.isLoadingError && (
        <ErrorNotice error={sessions.error} onRetry={() => sessions.refetch()}>
          회차를 불러오지 못했어요.
        </ErrorNotice>
      )}
      {sessions.data?.length === 0 && (
        <div className={list.empty}>
          {isOwner ? (
            <p>
              먼저 <a href="#team-invite">초대 링크를 만들어</a> 팀원에게 보내 주세요. 첫 회차를
              만들면 각자 정리를 올릴 수 있어요.
            </p>
          ) : (
            <p>아직 회차가 없어요. 운영자가 만들면 여기에 보여요.</p>
          )}
        </div>
      )}
      {sessions.data && sessions.data.length > 0 && (
        <ul className={list.list}>
          {sessions.data.map(({ id, title, held_on }) => (
            <li key={id}>
              <Link
                to={`/teams/${teamId}/sessions/${id}`}
                onPointerEnter={() => prefetch(id)}
                onFocus={() => prefetch(id)}
                className={list.row}
              >
                <span className={list.main}>
                  <span className={list.title}>{title}</span>
                  <br />
                  <span className={list.sub}>
                    {formatDay(held_on)}
                    {progress(id)}
                  </span>
                </span>
                <ForwardIcon />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* 대화상자를 받는 동안 화면을 그대로 두려면 Suspense가 바깥에 있어야 한다. */}
      <Suspense fallback={null}>
        {creating && <CreateSessionDialog teamId={teamId} onClose={() => setCreating(false)} />}
      </Suspense>
    </Section>
  );
}
