# 두레인 개발 규칙

두레교회 주보 편집기, 섬김표, 봉사표 웹앱. 실행, 새 메뉴, DB 변경 절차는 [README.md](README.md)에 있다. `CLAUDE.md`는 이 파일을 불러오기만 하므로 고치지 않는다.

- 최신 베스트 프랙티스를 우선한다.
- 모바일 화면을 먼저 만들고, 데스크톱에서도 모든 기능이 되게 한다.
- UI 텍스트는 한국어로만 쓴다.
- pnpm만 쓴다.
- PR 전에 `pnpm lint`, `pnpm type`, `pnpm test`, `pnpm build`를 통과시킨다.

## 문서 작성 원칙

- **간결**: 빼면 결과가 달라지는 문장만 남긴다.
- **명확**: 한 가지 뜻으로만 읽히게 쓴다.
- **멱등**: 여러 번 실행해도 한 번 실행한 결과와 같게 쓴다.

## 구조

pnpm 모노레포다. 배포하는 앱은 `apps/web` 하나다.

- `apps/web`: 두레인 앱(`@durein/web`)
- `packages/ui`: 공용 화면 부품, 훅, 색(`src/theme.css`)(`@durein/ui`). 앱과 업무 데이터를 모른다.
- `packages/platform`: 로그인, 권한, DB 연결, 날짜와 폼 도구(`@durein/platform`)
- `modules/<id>`: 메뉴 하나(`@durein/module-<id>`). 새 메뉴는 여기에 만든다.

패키지에서 쓰는 라이브러리는 그 패키지의 `package.json`에 적는다(`pnpm --filter <패키지> add <이름>`). 여러 패키지가 함께 쓰는 버전은 `pnpm-workspace.yaml`의 `catalog`에 있고 `catalog:`로 적는다. 다른 패키지는 상대 경로가 아니라 패키지 이름으로 가져온다.

`apps/web`은 FSD(Feature-Sliced Design)를 따른다.

```
apps/web/src/
├── app/       # routes/(파일 기반 라우트), router.tsx, start.ts
├── widgets/   # 큰 UI 블록
├── features/  # 사용자 행동 단위. 서버 함수(createServerFn)는 api/actions.ts
├── entities/  # 도메인 모델(model/)과 조회(api/queries.ts)
└── shared/    # lib/, config/
```

- 아래 계층은 위 계층을 import 하지 않는다.
- 다른 슬라이스는 `@/` 절대 경로로, 같은 슬라이스 안은 상대 경로로 가져온다.
- `route-tree.gen.ts`는 `pnpm dev`와 `pnpm build`가 만든다. 직접 고치지 않는다.

## 메뉴

`modules/<id>` 안은 이렇게 나눈다. 본보기는 `modules/sample`이다.

```
modules/<id>/
├── module.ts    # 이름, 아이콘, 역할, 공개 단계. 모든 화면에 실린다
└── src/
    ├── routes/  # 파일 기반 라우트. index.tsx가 /<id>다
    ├── api/     # 서버 함수
    ├── ui/      # 화면 부품
    └── model/   # 타입과 계산
```

- 자기 메뉴를 만들 때는 `modules/<id>`, `supabase/`, 생성 파일만 고친다. `apps/`, `packages/`, 다른 메뉴를 고쳐야 하면 PR을 나눈다.
- `@durein/ui`, `@durein/platform`과 그 메뉴의 `package.json`에 적은 라이브러리만 가져온다.
- 큰 라이브러리는 라우트의 `component`에서만 쓴다. `loader`나 `head`에서 쓰면 다른 화면에도 실려 `pnpm build`가 실패한다.
- 조회 서버 함수는 `guardModule(module, 주소, 역할?)`, 쓰기 서버 함수는 `requireModule(module, 역할?)`로 시작한다. 역할을 빼면 그 메뉴의 아무 역할이나 있으면 된다.
- RLS는 `has_module_role('<id>', '<역할>', ...)`로 같은 권한을 지킨다.

## 서버와 캐시

`modules/`에는 이 절의 표와 공개 화면 규칙 대신 [메뉴](#메뉴)의 권한 규칙을 쓴다.

- 서버 전용 코드는 `*.server.ts`에 두고 `import '@tanstack/react-start/server-only'`를 붙인다. 서버 함수나 API 라우트의 handler 안에서만 부른다.
- 공개 화면 로더는 `createPublicClient()`만 쓴다. 쿠키를 읽는 `createClient()`를 부르지 않는다.
- 그 밖의 로더와 쓰기 서버 함수는 권한 확인 함수(`@durein/platform/viewer.server`)로 시작한다.

| 대상                                                   | 읽기 로더              | 편집 화면 로더                                     | 쓰기 서버 함수                      |
| ------------------------------------------------------ | ---------------------- | -------------------------------------------------- | ----------------------------------- |
| 공개한 기능                                            | `createPublicClient()` | `guardPage(next, 'editor' \| 'admin' \| 'member')` | `requireEditor()`, `requireAdmin()` |
| 공개하지 않은 기능(`packages/platform/src/release.ts`) | `guardUnreleased()`    | `guardPage(next, 'unreleased')`                    | `requireUnreleasedEditor()`         |
| 섬김표, 봉사표                                         | `guardBoard(board)`    | `guardPage(next, ...)`                             | `requireBoardEditor(board)`         |

- 폼은 `ActionForm`이나 `useFormAction`을 쓴다. 다른 쓰기 뒤에는 `router.invalidate()`를 부른다.
- 로그인 상태는 브라우저에서 `useViewer()`로 읽는다.
- 공개 화면에서는 편집 전용 코드와 Supabase 브라우저 클라이언트를 동적 import 한다.

## 데이터

- 실명은 DB와 `seed-private/`(gitignore)에만 둔다. 코드, 문서, 커밋 메시지, PR에 적지 않는다.
- 쓰기 권한은 RLS와 RPC로 지킨다. 화면 검사만으로 막지 않는다.
- 섬김표와 봉사표의 칸은 `set_assignments`로만 바꾼다.
- 발행한 주보 버전과 규칙 문서(`rule_documents`)는 고치지 않고 새 버전을 만든다.
- 주보 문서 스키마(`entities/bulletin/model/schema.ts`)에는 기본값이 있는 칸과 새 블록 종류만 추가한다. 이름이나 타입을 바꾸거나 지울 때는 `migrate.ts`에 변환을 넣고 버전을 올린다.
- 읽지 못한 주보 문서는 빈 문서로 바꾸지 않고 에러로 막는다.
- 표와 칸은 `supabase/SCHEMA.md`에서 확인한다.
- 스키마는 README의 [DB 변경](README.md#db-변경)으로만 바꾼다. 운영 DB를 직접 고치지 않는다.

## 코드

- 필요한 코드만 쓴다. 주석과 이모지는 쓰지 않는다. 이모지는 사용자가 요청하면 쓴다.
- 함수는 `function`, 그 외는 `const`로 선언한다.
- 파일명은 `kebab-case`로 쓴다.

## UI

- 클래스는 `cn`(`@durein/ui/lib/utils`)으로 합친다.
- 앱 안 링크는 `AppLink`(`@durein/ui/app-link`)를 쓴다.
- 표는 `@durein/ui/data-table`의 컴포넌트로 만든다.
- 글자는 16px(`text-base`), 터치 영역은 44px(`h-11`) 이상으로 만든다.
- 주보 인쇄면은 CSS Modules와 mm, pt 단위를 쓰며, 위 표와 글자 크기 규칙에서 제외한다.
