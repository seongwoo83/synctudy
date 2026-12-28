import { Button } from "./button";
import type { ConfirmDialogProps } from "./confirm";
import { Dialog, DialogActions } from "./dialog";

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel = "취소",
  onAnswer,
}: ConfirmDialogProps) {
  return (
    <Dialog title={title} role="alertdialog" isDismissable onClose={() => onAnswer(false)}>
      {body && <p>{body}</p>}
      <DialogActions>
        <Button autoFocus variant="raised" onPress={() => onAnswer(false)}>
          {cancelLabel}
        </Button>
        <Button variant="primary" onPress={() => onAnswer(true)}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
