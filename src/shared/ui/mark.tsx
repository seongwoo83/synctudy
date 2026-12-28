import type { SVGProps } from "react";

/** 앱 아이콘(public/favicon.svg)의 무늬: 여러 노트가 하나로 모인다. */
export function Mark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="100 120 330 272" aria-hidden="true" {...props}>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="36"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M118 146H174C246 146 236 256 308 256" />
        <path d="M118 256H308" />
        <path d="M118 366H174C246 366 236 256 308 256" />
      </g>
      <circle cx="364" cy="256" r="52" fill="var(--accent)" />
    </svg>
  );
}
