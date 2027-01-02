import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { Version } from "@/features/canonical/api";
import { type Editing, readEditing } from "@/features/canonical/edit-storage";
import { applyEdits, missingConclusionNotice, NO_EDITS } from "@/features/canonical/edits";
import { downloadMarkdown, fileName, toMarkdown } from "@/features/canonical/markdown";
import { useVersionMutations } from "@/features/canonical/use-versions";
import type { SavedCanonical } from "@/features/reports/api";
import type { NameOf } from "@/features/reports/report-parts";
import { formatTime } from "@/shared/lib/date";
import { Button } from "@/shared/ui/button";
import { confirm } from "@/shared/ui/confirm";
import { ErrorNotice } from "@/shared/ui/feedback";
import { ForwardIcon } from "@/shared/ui/icons";
import list from "@/shared/ui/list.module.scss";
import { Page, Section } from "@/shared/ui/page";
import styles from "./canonical.module.scss";
import { CanonicalBody } from "./canonical-body";
import { CanonicalEditor } from "./canonical-editor";

type Props = {
  teamId: string;
  sessionId: string;
  sessionTitle: string;
  userId: string;
  isOwner: boolean;
  /** 가장 최근에 AI가 만든 정본 */
  latestRun: SavedCanonical;
  /** 최근 판부터 */
  versions: Version[];
  nameOf: NameOf;
  back: { to: string; label: string };
  /** AI로 다시 만들기 */
  remake: { isDisabled: boolean; onPress: () => void };
  /** 진행 상태나 오래됐다는 안내 */
  notice: React.ReactNode;
};

export function CanonicalView(props: Props) {
  const { teamId, sessionId, userId, isOwner, latestRun, versions, nameOf, back } = props;
  const [params] = useSearchParams();
  const { save, discard } = useVersionMutations(teamId, sessionId);
  const [editing, setEditing] = useState<Editing | null>(() =>
    isOwner ? readEditing(userId, sessionId) : null,
  );

  // "결론 적기"로 들어왔을 때 바로 포커스를 줄 쟁점
  const [focusKey, setFocusKey] = useState<string>();

  const latest = versions[0];
  const confirmed = versions.find(({ status }) => status === "confirmed");
  // 팀원에게는 확정한 판을, 운영자에게는 고치고 있는 초안을 먼저 보여준다.
  const current = isOwner ? latest : (confirmed ?? latest);
  const past = versions.find(
    (version) => version !== current && String(version.version) === params.get("version"),
  );
  const shown = past ?? current;
  const run = shown?.run ?? latestRun;
  const edits = shown?.edits ?? NO_EDITS;
  const isDraft = shown?.status !== "confirmed";
  const latestBase = latest?.updated_at ?? null;
  const isPending = save.isPending || discard.isPending;
  const hasNewRun = !past && run.id !== latestRun.id;

  // 편집을 마치면 누른 버튼이 사라지므로 포커스를 제목으로 옮긴다.
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) document.querySelector("h1")?.focus();
    wasEditing.current = editing !== null;
  }, [editing]);

  if (editing) {
    return (
      <Page title="정본 고치기" back={back}>
        <CanonicalEditor
          userId={userId}
          sessionId={sessionId}
          editing={editing}
          focusKey={focusKey}
          latest={latest}
          nameOf={nameOf}
          save={save}
          onChange={setEditing}
          onClose={() => setEditing(null)}
        />
      </Page>
    );
  }

  function status(): string {
    if (!shown) return `${formatTime(run.finished_at)}에 AI가 만든 초안`;
    if (!shown.confirmed_at) return `${shown.version}판 초안 (${formatTime(shown.updated_at)})`;
    const by = shown.confirmed_by ? ` ${nameOf(shown.confirmed_by)}님이` : "";
    return `${shown.version}판 (${formatTime(shown.confirmed_at)}에${by} 확정)`;
  }

  function startEditing(conclusionKey?: string) {
    setFocusKey(conclusionKey);
    save.reset();
    discard.reset();
    setEditing({ run, base: latestBase, edits });
  }

  async function handleConfirm() {
    const accepted = await confirm({
      title: "이 정본을 확정할까요?",
      body: `${missingConclusionNotice(applyEdits(run.report, edits))}문장이 원문과 같은 뜻인지 확인하셨나요? 확정한 판은 고치거나 지울 수 없어요. 나중에 고치면 새 판이 만들어져요.`,
      confirmLabel: "확정하기",
    });
    if (accepted) save.mutate({ run, edits, base: latestBase, confirm: true });
  }

  async function handleDiscard(draft: Version) {
    const accepted = await confirm({
      title: "초안을 지울까요?",
      body: "초안에서 고친 내용이 사라져요. 확정한 판과 AI가 만든 정본은 그대로 남아요.",
      confirmLabel: "지우기",
    });
    if (accepted) discard.mutate(draft.id);
  }

  async function handleUseNewRun() {
    const accepted = await confirm({
      title: "새로 만든 정본으로 초안을 시작할까요?",
      body:
        latest?.status === "draft"
          ? "지금 초안에서 고친 내용은 사라져요. 확정한 판은 그대로 남아요."
          : "지금 확정한 판은 그대로 남아요.",
      confirmLabel: "시작하기",
    });
    if (accepted) {
      save.mutate({ run: latestRun, edits: NO_EDITS, base: latestBase, confirm: false });
    }
  }

  function handleDownload() {
    const doc = applyEdits(run.report, edits);
    const content = toMarkdown({ title: props.sessionTitle, status: status(), doc, nameOf });
    downloadMarkdown(fileName(props.sessionTitle), content);
  }

  const others = versions.filter((version) => version !== shown && version.status === "confirmed");
  const failed = save.isError ? save.error : discard.error;

  return (
    <Page
      title="팀 정본"
      back={back}
      meta={
        <>
          <p>{status()}</p>
          <p>
            이름을 누르면 근거가 된 원문을 볼 수 있어요.
            {isDraft && " AI가 다듬은 문장은 원문과 뜻이 다를 수 있어요."}
            {!past && isDraft && confirmed && ` 팀원에게는 확정한 ${confirmed.version}판이 보여요.`}
          </p>
        </>
      }
    >
      <div className={styles.toolbar}>
        {isOwner && !past && (
          <>
            {isDraft && (
              <Button variant="primary" isPending={save.isPending} onPress={handleConfirm}>
                확정하기
              </Button>
            )}
            <Button isDisabled={isPending} onPress={() => startEditing()}>
              {isDraft ? "고치기" : "새 판으로 고치기"}
            </Button>
          </>
        )}
        <Button onPress={handleDownload}>.md로 내려받기</Button>
        {isOwner && !past && (
          <>
            <Button variant="quiet" {...props.remake}>
              AI로 다시 만들기
            </Button>
            {shown?.status === "draft" && (
              <Button variant="quiet" isDisabled={isPending} onPress={() => handleDiscard(shown)}>
                초안 지우기
              </Button>
            )}
          </>
        )}
      </div>

      {failed && (
        <ErrorNotice error={failed}>
          {failed.message === "conflict"
            ? "다른 탭이나 기기에서 정본이 바뀌었어요. 새로 불러온 내용을 확인하고 다시 눌러 주세요."
            : "처리하지 못했어요. 다시 시도해 주세요."}
        </ErrorNotice>
      )}
      {past ? (
        <p className={list.empty}>지난 판을 보고 있어요. 고치려면 최근 판으로 돌아가 주세요.</p>
      ) : (
        props.notice
      )}
      {hasNewRun && isOwner && (
        <div className={styles.newRun}>
          <p>{formatTime(latestRun.finished_at)}에 AI가 새로 만든 정본이 있어요.</p>
          <Button variant="raised" isDisabled={isPending} onPress={handleUseNewRun}>
            새 정본으로 초안 시작
          </Button>
        </div>
      )}

      <CanonicalBody
        key={`${run.id}:${shown?.id}:${shown?.status}`}
        doc={applyEdits(run.report, edits)}
        nameOf={nameOf}
        isConfirmed={!isDraft}
        onWriteConclusion={isOwner && !past && !isPending ? startEditing : undefined}
      />

      {(past || others.length > 0) && (
        <Section title="다른 판">
          <div className={list.list}>
            {past && (
              <Link to="." className={list.row}>
                <span className={list.main}>최근 판으로 돌아가기</span>
                <ForwardIcon />
              </Link>
            )}
            {others
              .filter((version) => version !== current)
              .map((version) => (
                <Link key={version.id} to={`?version=${version.version}`} className={list.row}>
                  <span className={list.main}>
                    {version.version}판 · {formatTime(version.confirmed_at ?? version.updated_at)}{" "}
                    확정
                  </span>
                  <ForwardIcon />
                </Link>
              ))}
          </div>
        </Section>
      )}
    </Page>
  );
}
