import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "react-aria-components/Button";
import { Disclosure, DisclosurePanel } from "react-aria-components/Disclosure";
import { Heading } from "react-aria-components/Heading";
import { useParams } from "react-router";
import { useSession } from "@/features/auth/use-session";
import { CanonicalSection } from "@/features/canonical/canonical-section";
import { ReportSection } from "@/features/reports/report-section";
import { type Submission, sessionQuery, submissionsQuery } from "@/features/sessions/api";
import { MySubmission } from "@/features/sessions/my-submission";
import { bodyLength } from "@/features/sessions/submission-body";
import { membersQuery, type TeamMember, teamQuery } from "@/features/teams/api";
import { formatDay } from "@/shared/lib/date";
import { ButtonLink } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { CheckIcon, DownIcon } from "@/shared/ui/icons";
import { Markdown } from "@/shared/ui/lazy-markdown";
import list from "@/shared/ui/list.module.scss";
import { Page, Section } from "@/shared/ui/page";
import styles from "./session.module.scss";

const nameOf = (member: TeamMember) => member.profiles.display_name ?? "이름 없음";

type StatusProps = { members: TeamMember[]; authorIds: Set<string>; myId: string };

function SubmissionStatus({ members, authorIds, myId }: StatusProps) {
  const label = (member: TeamMember) =>
    member.user_id === myId ? `${nameOf(member)} (나)` : nameOf(member);
  const done = members.filter(({ user_id }) => authorIds.has(user_id));
  const waiting = members.filter(({ user_id }) => !authorIds.has(user_id));
  return (
    <Section title={`제출 현황 ${done.length}/${members.length}`}>
      <ul className={styles.status}>
        {done.map((member) => (
          <li key={member.user_id} className={styles.done}>
            <CheckIcon />
            {label(member)} 제출
          </li>
        ))}
        {waiting.map((member) => (
          <li key={member.user_id}>{label(member)} 대기</li>
        ))}
      </ul>
    </Section>
  );
}

function OthersNote({ author, body }: { author: string; body: string }) {
  return (
    <Disclosure className={styles.note ?? ""}>
      {({ isExpanded }) => (
        <>
          <Heading level={3}>
            <Button slot="trigger" className={styles.trigger ?? ""}>
              <span>{author}</span>
              <span className={styles.length}>{bodyLength(body).toLocaleString()}자</span>
              <DownIcon />
            </Button>
          </Heading>
          {/* 펼칠 때만 변환해 팀원이 많아도 화면이 빨리 뜬다. */}
          <DisclosurePanel>
            {isExpanded && (
              <div className={styles.content}>
                <Markdown>{body}</Markdown>
              </div>
            )}
          </DisclosurePanel>
        </>
      )}
    </Disclosure>
  );
}

export function SessionPage() {
  const { teamId = "", sessionId = "" } = useParams();
  const myId = useSession()?.user.id;
  const queryClient = useQueryClient();
  const [opened, setOpened] = useState<{ sessionId: string; writesFirst: boolean }>();

  const team = useQuery(teamQuery(teamId));
  const session = useQuery(sessionQuery(teamId, sessionId));
  const members = useQuery(membersQuery(teamId));
  const submissions = useQuery(submissionsQuery(teamId, sessionId));

  const back = { to: `/teams/${teamId}`, label: team.data?.name ?? "팀으로" };

  // 이미 불러온 내용이 있으면 새로고침에 실패해도 작성 중인 화면을 유지한다.
  const failed = [session, members, submissions].find((query) => query.isLoadingError);
  if (failed) {
    return (
      <Page title="회차를 불러오지 못했어요" back={back}>
        <ErrorNotice
          error={failed.error}
          onRetry={() => queryClient.refetchQueries({ queryKey: ["teams", teamId] })}
        >
          연결 상태를 확인하고 다시 시도해 주세요.
        </ErrorNotice>
      </Page>
    );
  }

  if (session.data === null) {
    return (
      <Page title="회차를 찾을 수 없어요">
        <p>주소가 잘못되었거나 참여하지 않은 팀의 회차예요.</p>
        <div>
          <ButtonLink to="/teams" variant="primary">
            내 팀으로
          </ButtonLink>
        </div>
      </Page>
    );
  }

  if (!session.data || !members.data || !submissions.data || !myId) {
    return (
      <Page title={session.data?.title ?? "회차"} back={back}>
        <Loading />
      </Page>
    );
  }

  // 아직 내지 않은 사람에게는 쓰는 칸을, 낸 사람에게는 결과를 먼저 보여준다.
  // 제출하는 순간 화면이 뒤바뀌지 않도록 처음 열었을 때의 순서를 유지한다.
  if (opened?.sessionId !== sessionId) {
    const hasMine = submissions.data.some(({ author_id }) => author_id === myId);
    setOpened({ sessionId, writesFirst: !hasMine });
  }
  const writesFirst = opened?.writesFirst;

  const membersById = new Map(members.data.map((member) => [member.user_id, member]));
  const authorIds = new Set(submissions.data.map(({ author_id }) => author_id));
  const others = submissions.data.filter(({ author_id }) => author_id !== myId);

  function authorName({ author_id }: Submission): string {
    const member = membersById.get(author_id);
    return member ? nameOf(member) : "팀을 나간 멤버";
  }

  const mySubmission = (
    <MySubmission
      key={sessionId}
      teamId={teamId}
      sessionId={sessionId}
      userId={myId}
      submission={submissions.data.find(({ author_id }) => author_id === myId)}
    />
  );

  return (
    <Page title={session.data.title} back={back} meta={<p>{formatDay(session.data.held_on)}</p>}>
      {writesFirst && mySubmission}

      <SubmissionStatus members={members.data} authorIds={authorIds} myId={myId} />

      <ReportSection
        teamId={teamId}
        sessionId={sessionId}
        isOwner={membersById.get(myId)?.role === "owner"}
        submissions={submissions.data}
      />

      <CanonicalSection
        teamId={teamId}
        sessionId={sessionId}
        isOwner={membersById.get(myId)?.role === "owner"}
        submissions={submissions.data}
      />

      {!writesFirst && mySubmission}

      <Section title="팀원의 정리">
        {others.length === 0 && <p className={list.empty}>아직 올라온 정리가 없어요.</p>}
        <div className={styles.notes}>
          {others.map((item) => (
            <OthersNote key={item.id} author={authorName(item)} body={item.body} />
          ))}
        </div>
      </Section>
    </Page>
  );
}
