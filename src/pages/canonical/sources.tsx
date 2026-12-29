import { Button } from "react-aria-components/Button";
import { Disclosure, DisclosurePanel } from "react-aria-components/Disclosure";
import { authorsOf, type Statement } from "@/features/canonical/canonical";
import { type NameOf, Quote } from "@/features/reports/report-parts";
import { DownIcon } from "@/shared/ui/icons";
import styles from "./canonical.module.scss";

type Props = {
  statement: Statement;
  nameOf: NameOf;
  /** 이 출처가 붙은 문장의 id */
  describedBy: string;
  /** 원문을 처음부터 펼쳐 둔다. */
  isExpanded?: boolean;
};

/** 문장의 출처. 이름을 누르면 원문이 펼쳐진다. */
export function Sources({ statement, nameOf, describedBy, isExpanded = false }: Props) {
  const names = authorsOf(statement).map(nameOf).join(", ");
  return (
    <Disclosure defaultExpanded={isExpanded}>
      <Button
        slot="trigger"
        aria-describedby={describedBy}
        aria-label={`출처: ${names}`}
        className={styles.source ?? ""}
      >
        {names}
        <DownIcon />
      </Button>
      <DisclosurePanel>
        <div className={styles.quotes}>
          {statement.sources.map(({ author, quote }) => (
            <Quote key={`${author}:${quote}`} name={nameOf(author)} quote={quote} />
          ))}
        </div>
      </DisclosurePanel>
    </Disclosure>
  );
}
