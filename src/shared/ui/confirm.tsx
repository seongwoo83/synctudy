import type { ComponentType } from "react";
import { create } from "zustand";

export type ConfirmOptions = {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel?: string;
};

export type ConfirmDialogProps = ConfirmOptions & { onAnswer: (confirmed: boolean) => void };

type Request = ConfirmDialogProps & { Dialog: ComponentType<ConfirmDialogProps> };

const useRequest = create<{ request: Request | null }>(() => ({ request: null }));

export const loadConfirmDialog = () => import("./confirm-dialog");

/** window.confirm을 대신한다. 화면은 RootLayout의 ConfirmHost가 그린다. */
export async function confirm(options: ConfirmOptions): Promise<boolean> {
  let Dialog: Request["Dialog"];
  try {
    Dialog = (await loadConfirmDialog()).ConfirmDialog;
  } catch {
    // 연결이 끊겨 대화상자를 불러오지 못해도 확인은 받는다.
    return window.confirm([options.title, options.body].filter(Boolean).join("\n"));
  }
  return new Promise((resolve) => {
    dismissConfirm();
    const onAnswer = (confirmed: boolean) => {
      useRequest.setState({ request: null });
      resolve(confirmed);
    };
    useRequest.setState({ request: { ...options, Dialog, onAnswer } });
  });
}

/** 열려 있는 확인창을 취소로 닫는다. */
export function dismissConfirm(): void {
  useRequest.getState().request?.onAnswer(false);
}

export function ConfirmHost() {
  const request = useRequest((state) => state.request);
  if (!request) return null;
  const { Dialog, ...props } = request;
  return <Dialog {...props} />;
}
