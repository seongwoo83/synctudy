import { FieldError } from "react-aria-components/FieldError";
import { Input } from "react-aria-components/Input";
import { Label } from "react-aria-components/Label";
import { TextField as RacTextField, type TextFieldProps } from "react-aria-components/TextField";
import styles from "./field.module.scss";

export function TextField({
  label,
  placeholder,
  ...props
}: Omit<TextFieldProps, "children" | "className"> & { label: string; placeholder?: string }) {
  return (
    <RacTextField {...props} className={styles.field}>
      <Label className={styles.label}>{label}</Label>
      <Input placeholder={placeholder} className={styles.input} />
      <FieldError className={styles.error} />
    </RacTextField>
  );
}
