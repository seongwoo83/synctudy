# Synctudy

각자 정리한 스터디 노트를 한곳에 모아,
**누가 무엇을 다르게 이해했는지** 비교하고 **문장마다 출처가 남는 팀 정본**을 만들어 주는 서비스입니다.

## 스택

- Vite + React 19 + TypeScript, React Router
- Supabase (Postgres, Auth: Google·카카오)
- TanStack Query, Zustand, Zod, Tailwind CSS
- Biome, Vitest
- 배포: Vercel

## 시작하기

```bash
pnpm install
cp .env.example .env.local   # 값 채우기 (Supabase URL, publishable key)
pnpm dev
```

> `.env.local`은 git에 올라가지 않습니다. secret / service_role 키는 `VITE_` 변수에 넣지 마세요.

## 스크립트

| 명령         | 설명                 |
| ------------ | -------------------- |
| `pnpm dev`   | 개발 서버            |
| `pnpm build` | 타입 검사 + 빌드     |
| `pnpm check` | Biome 린트·포맷 검사 |
| `pnpm test`  | Vitest               |

## 구조

```
src/
├─ app/      # 앱 진입, 라우터, Provider
├─ pages/    # 화면 단위
├─ features/ # 기능 단위 로직 (auth 등)
└─ shared/   # api 클라이언트, config, ui
supabase/migrations/  # DB 스키마 (SQL)
```
