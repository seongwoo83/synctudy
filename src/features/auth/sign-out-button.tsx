import { useState } from "react";
import { signOut } from "./api";

/** 로그아웃 후 이동은 RootLayout이 접근 권한을 다시 확인하면서 처리한다. */
export function SignOutButton() {
  const [failed, setFailed] = useState(false);

  async function handleClick() {
    setFailed(false);
    try {
      await signOut();
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <button type="button" onClick={handleClick} className="cursor-pointer text-sm underline">
        로그아웃
      </button>
      {failed && (
        <span role="alert" className="text-sm text-red-600 dark:text-red-400">
          로그아웃하지 못했어요. 다시 시도해 주세요.
        </span>
      )}
    </>
  );
}
