import { getLocalTimeZone, parseDate, today } from "@internationalized/date";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Form } from "react-aria-components/Form";
import { useNavigate } from "react-router";
import { Button } from "@/shared/ui/button";
import { DateField } from "@/shared/ui/date-field";
import { Dialog, DialogActions } from "@/shared/ui/dialog";
import form from "@/shared/ui/dialog.module.scss";
import { ErrorNotice } from "@/shared/ui/feedback";
import { TextField } from "@/shared/ui/text-field";
import { createSession, sessionsQuery } from "./api";

// DB의 study_sessions.held_on 제한과 같은 범위
const MIN_DATE = parseDate("2000-01-01");
const MAX_DATE = parseDate("2100-12-31");

type Props = { teamId: string; onClose: () => void };

export default function CreateSessionDialog({ teamId, onClose }: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: (input: { title: string; heldOn: string }) => createSession(teamId, input),
    onSuccess: (sessionId) => {
      void queryClient.invalidateQueries({ queryKey: sessionsQuery(teamId).queryKey });
      navigate(`/teams/${teamId}/sessions/${sessionId}`);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending) return;
    const data = new FormData(event.currentTarget);
    create.mutate({
      title: String(data.get("title")).trim(),
      heldOn: String(data.get("heldOn")),
    });
  }

  return (
    <Dialog title="회차 만들기" isBusy={create.isPending} onClose={onClose}>
      <Form onSubmit={handleSubmit} className={form.dialog ?? ""}>
        <TextField
          label="제목"
          name="title"
          placeholder="예: 1회차 프로세스와 스레드"
          autoFocus
          isRequired
          maxLength={100}
          autoComplete="off"
          validate={(value) => (value.trim() ? null : "제목을 입력해 주세요.")}
        />
        <DateField
          label="스터디 날짜"
          name="heldOn"
          isRequired
          defaultValue={today(getLocalTimeZone())}
          minValue={MIN_DATE}
          maxValue={MAX_DATE}
        />
        {create.isError && (
          <ErrorNotice error={create.error}>
            회차를 만들지 못했어요. 다시 시도해 주세요.
          </ErrorNotice>
        )}
        <DialogActions>
          <Button variant="raised" isDisabled={create.isPending} onPress={onClose}>
            취소
          </Button>
          <Button type="submit" variant="primary" isPending={create.isPending}>
            {create.isPending ? "만드는 중…" : "만들기"}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  );
}
