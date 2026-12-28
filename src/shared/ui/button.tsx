import { type ButtonProps, Button as RacButton } from "react-aria-components/Button";
import {
  ToggleButton as RacToggleButton,
  type ToggleButtonProps,
} from "react-aria-components/ToggleButton";
import { Link, type LinkProps } from "react-router";
import styles from "./button.module.scss";

type Variant = "primary" | "secondary" | "raised" | "quiet";
type Look = { variant?: Variant; iconOnly?: boolean };

function look({ variant = "secondary", iconOnly }: Look, className?: string): string {
  return [styles.button, styles[variant], iconOnly && styles.icon, className]
    .filter(Boolean)
    .join(" ");
}

export function Button({
  variant,
  iconOnly,
  className,
  ...props
}: Omit<ButtonProps, "className"> &
  Look & { className?: string; ref?: React.Ref<HTMLButtonElement> }) {
  return <RacButton {...props} className={look({ variant, iconOnly }, className)} />;
}

/** 모양은 버튼이지만 화면을 이동하는 링크 */
export function ButtonLink({
  variant,
  iconOnly,
  className,
  ...props
}: Omit<LinkProps, "className"> & Look & { className?: string }) {
  return <Link {...props} className={look({ variant, iconOnly }, className)} />;
}

export function ToggleButton(props: Omit<ToggleButtonProps, "className">) {
  return <RacToggleButton {...props} className={`${styles.button} ${styles.toggle}`} />;
}
