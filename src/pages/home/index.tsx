import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useState, useTransition } from "react";
import { Link } from "react-router";
import { sessionsQuery, submittersQuery } from "@/features/sessions/api";
import { membersQuery, teamQuery, teamsQuery } from "@/features/teams/api";
import { Button, ButtonLink } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { ForwardIcon } from "@/shared/ui/icons";
import list from "@/shared/ui/list.module.scss";
import { Page } from "@/shared/ui/page";

const CreateTeamDialog = lazy(() => import("./create-team-dialog"));

export function HomePage() {
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [opening, startOpening] = useTransition();
  const teams = useQuery(teamsQuery);

  /** 누르기 직전에 미리 받아 두면 화면이 바로 뜬다. */
  function prefetch(teamId: string) {
    void queryClient.prefetchQuery(teamQuery(teamId));
    void queryClient.prefetchQuery(membersQuery(teamId));
    void queryClient.prefetchQuery(sessionsQuery(teamId));
    void queryClient.prefetchQuery(submittersQuery(teamId));
  }

  return (
    <Page
      title="내 팀"
      action={
        <Button
          variant="primary"
          isPending={opening}
          onPress={() => startOpening(() => setCreating(true))}
        >
          팀 만들기
        </Button>
      }
    >
      {teams.isPending && <Loading />}
      {teams.isLoadingError && (
        <ErrorNotice error={teams.error} onRetry={() => teams.refetch()}>
          팀을 불러오지 못했어요.
        </ErrorNotice>
      )}
      {teams.data?.length === 0 && (
        <>
          <p className={list.empty}>
            아직 참여한 팀이 없어요. 팀을 만들거나, 팀원에게 받은 초대 링크를 열어 주세요.
          </p>
          <div>
            <ButtonLink to="/guide">사용 방법 보기</ButtonLink>
          </div>
        </>
      )}
      {teams.data && teams.data.length > 0 && (
        <ul className={list.list}>
          {teams.data.map(({ id, name }) => (
            <li key={id}>
              <Link
                to={`/teams/${id}`}
                onPointerEnter={() => prefetch(id)}
                onFocus={() => prefetch(id)}
                className={list.row}
              >
                <span className={`${list.main} ${list.title}`}>{name}</span>
                <ForwardIcon />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* 대화상자를 받는 동안 화면을 그대로 두려면 Suspense가 바깥에 있어야 한다. */}
      <Suspense fallback={null}>
        {creating && <CreateTeamDialog onClose={() => setCreating(false)} />}
      </Suspense>
    </Page>
  );
}
