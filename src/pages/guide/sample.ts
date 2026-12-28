import type { Report } from "@/features/reports/report";

/** 사용 방법 화면에 보여주는 예시. 이름과 내용은 지어낸 것이다. */
export const sampleNotes = [
  {
    author: "민준",
    lines: [
      "스레드는 같은 프로세스의 힙을 공유한다.",
      "컨텍스트 스위칭은 프로세스 쪽이 더 비싸다.",
    ],
  },
  {
    author: "서연",
    lines: ["스레드마다 힙을 따로 가진다.", "컨텍스트 스위칭 비용이 왜 다른지는 모르겠다."],
  },
  {
    author: "지호",
    lines: ["스레드끼리는 힙을 함께 쓴다.", "교착 상태는 네 가지 조건이 모두 맞아야 생긴다."],
  },
];

export const sampleDifference: Report["differences"][number] = {
  concept: "힙 공유",
  relation: "conflict",
  a: { author: "민준", quote: "스레드는 같은 프로세스의 힙을 공유한다." },
  b: { author: "서연", quote: "스레드마다 힙을 따로 가진다." },
  note: "한쪽은 힙을 공유한다고, 다른 쪽은 스레드마다 따로 가진다고 썼어요.",
};

export const sampleReport: Report = {
  authors: ["민준", "서연", "지호"],
  concepts: [
    {
      name: "힙 공유",
      mentions: [
        { author: "민준", quote: "스레드는 같은 프로세스의 힙을 공유한다.", unsure: false },
        { author: "서연", quote: "스레드마다 힙을 따로 가진다.", unsure: false },
        { author: "지호", quote: "스레드끼리는 힙을 함께 쓴다.", unsure: false },
      ],
    },
    {
      name: "컨텍스트 스위칭",
      mentions: [
        { author: "민준", quote: "컨텍스트 스위칭은 프로세스 쪽이 더 비싸다.", unsure: false },
        { author: "서연", quote: "컨텍스트 스위칭 비용이 왜 다른지는 모르겠다.", unsure: true },
      ],
    },
    {
      name: "교착 상태",
      mentions: [
        { author: "지호", quote: "교착 상태는 네 가지 조건이 모두 맞아야 생긴다.", unsure: false },
      ],
    },
  ],
  differences: [sampleDifference],
  questions: [
    "스레드가 함께 쓰는 메모리와 따로 가지는 메모리는 각각 무엇인가요?",
    "컨텍스트 스위칭 비용은 어디에서 차이가 나나요?",
  ],
};
