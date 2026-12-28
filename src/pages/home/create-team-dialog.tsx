import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Form } from "react-aria-components/Form";
import { useNavigate } from "react-router";
import { createTeam } from "@/features/teams/api";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogActions } from "@/shared/ui/dialog";
import form from "@/shared/ui/dialog.module.scss";
import { ErrorNotice } from "@/shared/ui/feedback";
import { TextField } from "@/shared/ui/text-field";

export default function CreateTeamDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: createTeam,
    onSuccess: (teamId) => {
      void queryClient.invalidateQueries({ queryKey: ["teams"] });
      navigate(`/teams/${teamId}`);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending) return;
    create.mutate(String(new FormData(event.currentTarget).get("name")).trim());
  }

  return (
    <Dialog title="팀 만들기" isBusy={create.isPending} onClose={onClose}>
      <Form onSubmit={handleSubmit} className={form.dialog ?? ""}>
        <TextField
          label="팀 이름"
          name="name"
          placeholder="예: CS 스터디"
          autoFocus
          isRequired
          maxLength={50}
          autoComplete="off"
          validate={(value) => (value.trim() ? null : "팀 이름을 입력해 주세요.")}
        />
        {create.isError && (
          <ErrorNotice error={create.error}>팀을 만들지 못했어요. 다시 시도해 주세요.</ErrorNotice>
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
