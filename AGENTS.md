# 두레인 개발 규칙

두레교회 주보 편집기, 섬김표, 봉사표 웹앱. `CLAUDE.md`는 이 파일을 불러오기만 하므로 고치지 않는다.

- 최신 베스트 프랙티스를 우선한다.
- 모바일 화면을 먼저 만들고, 데스크톱에서도 모든 기능이 되게 한다.
- UI 텍스트는 한국어로만 쓴다.
- pnpm만 쓴다.
- `main`에 바로 커밋하지 않는다. 브랜치를 만들고 PR을 올린다.
- PR 전에 `pnpm lint`, `pnpm type`, `pnpm test`, `pnpm build`를 통과시킨다.

## 비개발자와 일하기

사용자가 개발자가 아닐 수 있다.

- 설치, 실행, 로그인, 화면 확인은 사용자에게 시키지 않고 직접 한다. 필요한 프로그램이 없으면 [README 로컬 실행](README.md#로컬-실행)대로 설치한다. 관리자 비밀번호나 설치 창처럼 사용자만 할 수 있는 일은 누를 곳까지 알려 준다.
- 화면을 바꾸면 `pnpm dev`로 띄워 확인하고, 사용자가 열 주소를 알려 준다.
- 운영 DB 주소와 비밀 키를 사용자에게 묻지 않는다. 모든 개발은 로컬 DB로 한다.
- 결과는 코드 용어 대신 화면에서 달라진 점으로 설명한다.

## 작업별 문서

아래 작업을 하기 전에 해당 문서를 읽는다.

| 작업                                                      | 문서                                                 |
| --------------------------------------------------------- | ---------------------------------------------------- |
| 로컬 실행, 로그인                                         | [README 로컬 실행](README.md#로컬-실행)              |
| 새 메뉴 만들기                                            | [README 새 메뉴 만들기](README.md#새-메뉴-만들기)    |
| `modules/` 코드 작성                                      | [menu-module](.agents/skills/menu-module/SKILL.md)   |
| `apps/web`의 로더, 서버 함수, API 라우트, 폼, 로그인 상태 | [web-server](.agents/skills/web-server/SKILL.md)     |
| 주보 문서 스키마, 읽기, 화면, 인쇄면                      | [bulletin](.agents/skills/bulletin/SKILL.md)         |
| 화면 새로 만들기, UI/UX 개선                              | [ui-ux-revamp](.agents/skills/ui-ux-revamp/SKILL.md) |
| E2E 시험 실행과 작성                                      | [README E2E 시험](README.md#e2e-시험)                |
| 리뷰용 앱 띄우기                                          | [README 리뷰용 앱](README.md#리뷰용-앱)              |
| 표와 칸 확인                                              | [SCHEMA.md](supabase/SCHEMA.md)                      |

## 구조

- `apps/web`: 두레인 앱(`@durein/web`)
- `packages/ui`: 공용 화면 부품, 훅, 색(`src/theme.css`)(`@durein/ui`). 앱과 업무 데이터를 모른다.
- `packages/platform`: 로그인, 권한, DB 연결, 날짜와 폼 도구(`@durein/platform`)
- `modules/<id>`: 메뉴 하나(`@durein/module-<id>`). 새 메뉴는 여기에 만든다.

패키지에서 쓰는 라이브러리는 그 패키지의 `package.json`에 적는다(`pnpm --filter <패키지> add <이름>`). 여러 패키지가 함께 쓰는 버전은 `pnpm-workspace.yaml`의 `catalog`에 있고 `catalog:`로 적는다. 다른 패키지는 상대 경로가 아니라 패키지 이름으로 가져온다.

`apps/web/src`는 FSD(Feature-Sliced Design)를 따른다. 아래 목록은 위 계층부터 아래 계층 순서다.

- `app/`: 파일 기반 라우트(`routes/`)와 앱 설정
- `widgets/`: 큰 UI 블록
- `features/`: 사용자 행동 단위. 서버 함수(`createServerFn`)는 `api/actions.ts`
- `entities/`: 도메인 모델(`model/`)과 조회(`api/queries.ts`)
- `shared/`: 공용 도구와 설정

아래 계층은 위 계층을 import 하지 않는다. 다른 슬라이스는 `@/` 절대 경로로, 같은 슬라이스 안은 상대 경로로 가져온다.

`route-tree.gen.ts`는 `pnpm dev`와 `pnpm build`가 만든다. 직접 고치지 않는다.

## 데이터

- 실명은 DB와 `seed-private/`(gitignore)에만 둔다. 코드, 문서, 커밋 메시지, 이슈, PR에 적지 않는다.
- 쓰기 권한은 RLS와 RPC로 지킨다. 화면 검사만으로 막지 않는다.
- 섬김표와 봉사표의 칸은 `set_assignments`로만 바꾼다.
- 발행한 주보 버전과 규칙 문서(`rule_documents`)는 고치지 않고 새 버전을 만든다.
- 스키마는 README의 [DB 변경](README.md#db-변경)으로만 바꾼다. 운영 DB를 직접 고치지 않는다.

## 코드

- 필요한 코드만 쓴다. 이모지는 사용자가 요청할 때만 `eslint-disable-next-line`으로 허용한다.
- 함수는 `function`, 그 외는 `const`로 선언한다.
- 파일명은 `kebab-case`로 쓴다.

## UI

주보 인쇄면에는 표와 글자 크기 규칙을 적용하지 않는다.

- 클래스는 `cn`(`@durein/ui/lib/utils`)으로 합친다.
- 앱 안 링크는 `AppLink`(`@durein/ui/app-link`)를 쓴다.
- 표는 `@durein/ui/data-table`의 컴포넌트로 만든다.
- 글자는 16px(`text-base`), 터치 영역은 44px(`h-11`) 이상으로 만든다.

## 문서 작성 원칙

- **간결**: 빼면 결과가 달라지는 문장만 남긴다.
- **명확**: 한 가지 뜻으로만 읽히게 쓴다.
- **온디맨드**: 이 파일에는 모든 작업에 필요한 내용만 둔다. 나머지는 `.agents/skills/<이름>/SKILL.md`에 두고, `.claude/skills/<이름>`을 그 폴더로 향하는 상대 경로 symlink로 만들고, 위 [작업별 문서](#작업별-문서)에 적는다.
- **결정론**: 설정, 훅, 스크립트, 권한, CI로 강제할 수 있는 규칙은 지침으로 쓰지 않고 그 수단으로 구현한다.
