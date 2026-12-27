# 두레인 개발 규칙

두레교회 주보 편집기, 섬김표, 봉사표 웹앱. 사람과 에이전트가 함께 따르는 규칙이다. 실행 방법과 작업 절차는 [README.md](README.md)에 있다.

이 파일이 원본이다. `CLAUDE.md`는 이 파일을 불러오기만 하므로 고치지 않는다.

## 핵심 원칙

- 최신 베스트 프랙티스를 우선한다.
- 모바일 화면을 먼저 만들고, 데스크톱에서도 모든 기능이 되게 한다.
- UI 텍스트는 한국어로만 쓴다.
- 패키지 매니저는 pnpm만 쓴다.

## 문서 작성 원칙

저장소 안의 모든 문서에 적용한다.

- **간결**: 빼면 결과가 달라지는 문장만 남긴다.
- **명확**: 한 가지 뜻으로만 읽히게 쓴다.
- **멱등**: 여러 번 실행해도 한 번 실행한 결과와 같게 쓴다.

## 기술 스택

- TanStack Start(Vite, Nitro), TanStack Router, React 19, TypeScript
- Tailwind CSS 4, shadcn/ui(`@/shared/ui`). 주보 인쇄면은 CSS Modules(mm, pt 단위)
- Supabase(Postgres, Auth, Storage), `@supabase/ssr`
- dnd-kit(블록 이동), Tiptap(본문 서식), zod
- 섬김표·봉사표 배정: Claude가 규칙 문서(`rule_documents`)를 읽고 배정하고, `features/rule-run/model/agent-check.ts`가 기본 조건을 검사한다.
- PDF: puppeteer-core와 @sparticuz/chromium으로 `/print/*` 화면을 인쇄한다.
- 테스트: vitest(`src/**/*.test.ts`)

## 폴더 구조: FSD (Feature-Sliced Design)

```
src/
├── app/       # router.tsx, start.ts, routes/. 로더가 데이터를 읽어 위젯에 전달
├── widgets/   # 큰 UI 블록(주보 면, 섬김표 표, 앱 셸, 변경 이력)
├── features/  # 사용자 행동 단위(편집, 발행, 배정). 서버 함수(createServerFn)는 api/actions.ts
├── entities/  # 도메인 모델(model/)과 조회(api/queries.ts)
└── shared/    # 공통 유틸(lib/), UI(ui/), 설정(config/)
```

- 위에서 아래로만 import 한다. 아래 계층은 위 계층을 import 하지 않는다.
- 라우트는 `src/app/routes`에 파일로 둔다. `route-tree.gen.ts`는 `pnpm dev`와 `pnpm build`가 만들므로 직접 고치지 않는다.
- 새 메뉴는 README의 [새 메뉴 만들기](README.md#새-메뉴-만들기)를 따른다.

## 서버와 캐시

- 서버 전용 코드는 `*.server.ts`에 두고 `import '@tanstack/react-start/server-only'`를 붙인다. 서버 함수 handler나 API 라우트 handler 안에서만 부른다.
- 공개 화면 로더는 `createPublicClient()`(쿠키 없음, `public, s-maxage` 캐시)만 쓴다. 쿠키를 읽는 `createClient()`를 부르지 않는다.
- 주보와 봉사표는 관리자에게만 공개한다. `pnpm dev`에서는 모두 보인다. 기준은 `shared/config/release.ts`다.
- 권한 확인 함수(`@/entities/viewer/api/viewer.server`)를 로더와 쓰기 서버 함수의 첫 줄에서 부른다.

| 대상               | 읽기 로더              | 편집 화면 로더                                     | 쓰기 서버 함수                      |
| ------------------ | ---------------------- | -------------------------------------------------- | ----------------------------------- |
| 공개한 기능        | `createPublicClient()` | `guardPage(next, 'editor' \| 'admin' \| 'member')` | `requireEditor()`, `requireAdmin()` |
| 공개하지 않은 기능 | `guardUnreleased()`    | `guardPage(next, 'unreleased')`                    | `requireUnreleasedEditor()`         |
| 섬김표, 봉사표     | `guardBoard(board)`    | `guardPage(next, ...)`                             | `requireBoardEditor(board)`         |

- 쓰기 뒤 화면은 `router.invalidate()`로 갱신한다. 폼은 이를 대신 해 주는 `ActionForm`이나 `useFormAction`을 쓴다.
- 로그인 상태는 브라우저에서 `useViewer()`로 읽는다.
- 공개 화면에서는 편집 전용 코드와 Supabase 브라우저 클라이언트를 동적 import 한다.

## 데이터

- 쓰기 권한은 RLS와 RPC(`set_assignments`, `save_bulletin_draft`, `publish_bulletin` 등)로 지킨다. 화면 검사만으로 막지 않는다.
- 섬김표와 봉사표의 칸은 `set_assignments`로만 바꾼다. 트리거가 `assignment_changes`에 이력을 남긴다.
- 발행한 주보 버전과 규칙 문서(`rule_documents`)는 고치지 않고 새 버전을 만든다.
- 주보 문서 스키마(`entities/bulletin/model/schema.ts`)에는 기본값이 있는 칸과 새 블록 종류만 추가한다. 칸의 이름이나 타입을 바꾸거나 칸을 지울 때는 `migrate.ts`에 변환을 넣고 버전을 올린다.
- 읽지 못한 주보 문서는 빈 문서로 바꾸지 않고 에러로 막는다.
- 실명은 DB에만 둔다. 코드, 문서, 시드, 커밋 메시지, PR에 적지 않는다. 시드 원본은 `seed-private/`(gitignore)에 둔다.

## DB 스키마

- 표와 칸은 `supabase/SCHEMA.md`에서 확인한다.
- `SCHEMA.md`, `schema.sql`, `database.types.ts`는 `pnpm db:schema`로만 바꾼다.
- 스키마는 README의 [DB 변경](README.md#db-변경) 절차로만 바꾼다. 운영 DB에 `supabase db push`를 하거나 SQL 편집기로 고치지 않는다.
- `main`에 있는 마이그레이션 파일은 고치거나 지우지 않고 새 파일을 추가한다.

## 코드

- 필요한 코드만 쓴다.
- 주석을 쓰지 않는다. 이름과 구조로 설명한다.
- 이모지는 사용자가 요청했을 때만 쓴다.
- 함수는 `function`, 그 외는 `const`로 선언한다.
- 파일명은 `kebab-case`, 컴포넌트는 `PascalCase`, 함수와 변수는 `camelCase`로 쓴다.
- 다른 슬라이스는 `@/` 절대 경로로 가져온다. 상대 경로는 같은 슬라이스 안(예: `features/x/ui`에서 `features/x/api`)에서만 쓴다.

## UI

- 클래스는 `cn`(`@/shared/lib/utils`)으로 합친다.
- 앱 안 링크는 `AppLink`(`@/shared/ui/app-link`)를 쓴다.
- 표는 `@/shared/ui/data-table`의 `DataTable`, `HeadCell`, `CornerCell`, `NameCell`, `BodyCell`로 만든다. 주보 인쇄면은 예외다.
- 글자는 16px(`text-base`) 이상으로 쓴다. 주보 인쇄면은 pt 단위를 쓰므로 예외다.
- 터치 영역은 44px(`h-11`) 이상으로 만든다.
- 공개 화면은 로그인 없이 읽기만 되고, 편집은 로그인한 편집자만 할 수 있게 한다.

## PR 전에 확인

```bash
pnpm lint
pnpm type
pnpm test
pnpm build
```

DB를 바꿨으면 README의 [DB 변경](README.md#db-변경)에 있는 검사도 돌린다.
