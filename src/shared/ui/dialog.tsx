import type { ReactNode } from "react";
import { Dialog as RacDialog } from "react-aria-components/Dialog";
import { Heading } from "react-aria-components/Heading";
import { Modal, ModalOverlay } from "react-aria-components/Modal";
import styles from "./dialog.module.scss";

type Props = {
  title: string;
  /** 바깥을 눌러도 닫는다. 입력하던 내용이 사라지지 않게 폼에서는 쓰지 않는다. */
  isDismissable?: boolean;
  /** 처리하는 동안에는 Esc로 닫히지 않는다. */
  isBusy?: boolean;
  role?: "dialog" | "alertdialog";
  onClose: () => void;
  children: ReactNode;
};

export function Dialog({ title, isDismissable, isBusy, role, onClose, children }: Props) {
  return (
    <ModalOverlay
      isOpen
      isDismissable={isDismissable}
      isKeyboardDismissDisabled={isBusy}
      onOpenChange={(open) => !open && onClose()}
      className={styles.overlay ?? ""}
    >
      <Modal className={styles.modal ?? ""}>
        <RacDialog role={role} className={styles.dialog ?? ""}>
          <Heading slot="title" className={styles.title}>
            {title}
          </Heading>
          {children}
        </RacDialog>
      </Modal>
    </ModalOverlay>
  );
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}
