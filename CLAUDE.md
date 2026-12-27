# 두레인 - 개발 가이드라인

## 핵심 원칙

**최신 베스트 프랙티스를 항상 우선한다**

## 프로젝트 정보

- **앱**: 두레인 (두레교회 주보 편집기, 섬김표, 봉사표)
- **타겟**: 모바일 우선, 데스크톱 완전 지원
- **언어**: 한국어 전용
- **패키지 매니저**: pnpm (npm이나 yarn 사용 금지)

## 기술 스택

- TanStack Start (Vite, Nitro) + TanStack Router + React 19 + TypeScript
- Tailwind CSS 4 + shadcn/ui (`@/shared/ui`), 주보 인쇄면은 CSS Modules(mm, pt 단위)
- Supabase (Postgres, Auth, Storage) + `@supabase/ssr`
- dnd-kit (블록 이동), Tiptap (본문 서식), zod
- 섬김표·봉사표 배정: 규칙 문서(`rule_documents`)를 Claude가 읽고 배정, 코드 검사기(`features/rule-run/model/agent-check.ts`)가 기본 조건 확인
- PDF: puppeteer-core + @sparticuz/chromium 으로 `/print/*` 화면을 그대로 인쇄
- 테스트: vitest (`src/**/*.test.ts`)

## 아키텍처: FSD (Feature-Sliced Design)

라우트는 `src/app/routes`(파일 기반, `route-tree.gen.ts`는 자동 생성)에 두고, 화면 로직은 아래 계층에 둔다.

```
src/
├── app/       # router.tsx, start.ts, routes/. 로더용 서버 함수로 데이터 읽어 위젯에 전달
├── widgets/   # 큰 UI 블록 (주보 면, 섬김표 표, 앱 셸, 변경 이력)
├── features/  # 사용자 행동 단위 (편집, 발행, 규칙 실행). 서버 함수(createServerFn)는 api/actions.ts
├── entities/  # 도메인 모델(model/)과 조회(api/queries.ts)
└── shared/    # 공통 유틸(lib/), UI(ui/), 설정(config/)
```

아래 계층은 위 계층을 import 하지 않는다.

## 서버와 캐시

- 서버 전용 코드는 `*.server.ts` 파일에 두고 `import '@tanstack/react-start/server-only'`를 붙인다. 서버 함수 handler 안에서만 부른다.
- 공개 화면 로더는 `createPublicClient()`(쿠키 없음, `public, s-maxage` 캐시)만 쓴다. 쿠키를 읽는 `createClient()`를 공개 로더에서 부르지 않는다.
- 주보와 봉사표는 아직 관리자 전용이다(`shared/config/release.ts`, 로컬 개발은 모두 노출). 읽기 로더는 `guardUnreleased()`나 `guardBoard(board)`, 편집 로더는 `guardPage(next, 'unreleased')`, 쓰기는 `requireUnreleasedEditor()`나 `requireBoardEditor(board)`로 시작한다.
- 편집 화면 로더는 `guardPage(next, 'editor' | 'admin' | 'member')`로 시작한다. 쓰기 서버 함수는 `requireEditor()`, `requireAdmin()`으로 시작한다.
- 쓰기 뒤 화면 갱신은 `router.invalidate()`. 폼은 `ActionForm` 또는 `useFormAction`.
- 로그인 상태는 `useViewer()`로 브라우저에서 읽는다. 편집 전용 코드와 Supabase 브라우저 클라이언트는 공개 화면에서 동적 import 한다.

## 데이터 원칙

- 쓰기 권한은 RLS와 RPC(`set_assignments`, `save_bulletin_draft`, `publish_bulletin` 등)가 지킨다. 화면 검사만 믿지 않는다.
- 섬김표, 봉사표 칸 변경은 모두 `set_assignments`로 한다. 트리거가 `assignment_changes`에 이력을 남긴다.
- 발행된 주보 버전과 규칙 문서(`rule_documents`)는 고치지 않고 새 버전으로 만든다.
- 주보 문서 스키마(`entities/bulletin/model/schema.ts`)는 확장만 한다. 새 칸은 기본값을 주고, 블록 종류는 추가만 한다. 칸 이름 변경, 삭제, 타입 변경이 꼭 필요하면 `migrate.ts`에 변환을 넣어 버전을 올린다. 읽지 못한 문서는 빈 문서로 바꾸지 않고 에러로 막는다.
- 실명은 DB에만 둔다. 저장소 파일(시드 포함)에 이름을 넣지 않는다. 시드 원본은 `seed-private/`(gitignore).
- 스키마는 `supabase/SCHEMA.md`에서 먼저 확인한다. `SCHEMA.md`, `schema.sql`, `database.types.ts`는 `pnpm db:schema`가 만들므로 직접 고치지 않는다.
- 스키마 변경은 `supabase/migrations/`에 새 파일로 추가한다. 메뉴 하나만 바꾸면 파일 이름을 `<번호>_<메뉴>__<설명>.sql`, 표 이름을 `<메뉴>_`로 시작한다. 절차는 README의 "DB 변경"을 따른다.
- 운영 DB는 병합 뒤 CI만 바꾼다. 직접 `supabase db push`를 하거나 SQL 편집기로 고치지 않는다.

## 코드 작성 규칙

1. **간결성 최우선** - 불필요한 코드 작성 금지
2. **주석 금지** - 코드 자체가 설명이 되도록 작성
3. **이모지 사용 금지** - 사용자가 명시적으로 요청한 경우만 예외
4. **한국어 사용** - 모든 UI 텍스트는 한국어로 작성

### 명명 규칙

- **파일명**: `kebab-case` (예: `duty-grid.tsx`, `use-autosave.ts`)
- **컴포넌트**: `PascalCase`
- **함수/변수**: `camelCase`

### 변수 선언

함수는 `function` 키워드, 그 외는 `const`.

### 임포트 규칙

다른 슬라이스는 `@/` 절대 경로로 가져온다. 같은 슬라이스 안(예: `features/x/ui` → `features/x/api`)만 상대 경로를 허용한다.

## UI 규칙

- 클래스 합성은 `cn` (`@/shared/lib/utils`)
- 앱 안 링크는 `AppLink` (`@/shared/ui/app-link`)
- 표는 `DataTable`, `HeadCell`, `CornerCell`, `NameCell`, `BodyCell` (`@/shared/ui/data-table`). 제목 줄과 이름 열 고정, 한 방향 스크롤이 들어 있다. 주보 인쇄면은 예외
- 최소 글자 크기 16px (`text-base`). 인쇄용 주보 면은 pt 단위로 예외
- 터치 영역 최소 44px (`h-11`)
- 공개 화면은 로그인 없이 읽기 전용, 편집은 로그인한 편집자만

## 개발 명령어

```bash
pnpm dev    # 개발 서버
pnpm build  # 프로덕션 빌드
pnpm lint   # 린트 + 자동 수정
pnpm format # 포맷(Prettier)
pnpm type   # 타입 체크
pnpm test   # 단위 테스트
pnpm db:schema # 로컬 DB에서 스키마 문서와 타입 생성
pnpm db:check  # DB 변경 검사(커밋한 내용 기준, 로컬 DB를 초기화함)
```
