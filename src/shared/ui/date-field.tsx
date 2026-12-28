import type { CalendarDate } from "@internationalized/date";
import {
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
} from "react-aria-components/Calendar";
import { DateInput, DateSegment } from "react-aria-components/DateField";
import { DatePicker, type DatePickerProps } from "react-aria-components/DatePicker";
import { Dialog } from "react-aria-components/Dialog";
import { FieldError } from "react-aria-components/FieldError";
import { Group } from "react-aria-components/Group";
import { Heading } from "react-aria-components/Heading";
import { Label } from "react-aria-components/Label";
import { Popover } from "react-aria-components/Popover";
import { Button } from "./button";
import styles from "./date-field.module.scss";
import field from "./field.module.scss";
import { BackIcon, CalendarIcon, ForwardIcon } from "./icons";

export function DateField({
  label,
  ...props
}: Omit<DatePickerProps<CalendarDate>, "children" | "className"> & { label: string }) {
  return (
    <DatePicker {...props} className={field.field}>
      <Label className={field.label}>{label}</Label>
      <Group className={`${field.input} ${styles.group}`}>
        <DateInput className={styles.input ?? ""}>
          {(segment) => <DateSegment segment={segment} className={styles.segment ?? ""} />}
        </DateInput>
        <Button variant="quiet" iconOnly>
          <CalendarIcon />
        </Button>
      </Group>
      <FieldError className={field.error ?? ""} />
      <Popover className={styles.popover ?? ""} offset={12}>
        <Dialog>
          <Calendar>
            <div className={styles.header}>
              <Button slot="previous" variant="raised" iconOnly>
                <BackIcon />
              </Button>
              <Heading className={styles.heading} />
              <Button slot="next" variant="raised" iconOnly>
                <ForwardIcon />
              </Button>
            </div>
            <CalendarGrid>
              <CalendarGridHeader>
                {(day) => (
                  <CalendarHeaderCell className={styles.weekday ?? ""}>{day}</CalendarHeaderCell>
                )}
              </CalendarGridHeader>
              <CalendarGridBody>
                {(date) => <CalendarCell date={date} className={styles.cell ?? ""} />}
              </CalendarGridBody>
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
    </DatePicker>
  );
}
