# 두레인

두레교회 주보 편집기, 섬김표, 봉사표 웹앱. 코드를 고치기 전에 [AGENTS.md](AGENTS.md)를 읽는다.

- **주보**: A4 가로 접지 4면을 블록으로 편집한다. 발행하면 버전과 PDF가 남는다.
- **섬김표, 봉사표**: 역할이 행, 날짜가 열인 표. 칸 편집, 맞바꾸기, 날짜별 공개, CSV 내보내기를 한다.
- **배정**: Claude가 규칙 문서를 읽고 빈 칸을 채운다.
- **변경 이력**: 모든 칸 변경이 DB 트리거로 남고, 되돌릴 수 있다.
- **사람·팀**: 기간이 있는 소속, 이름 변경 이력, 역할별 후보를 관리한다.

## 로컬 실행

Node 22 이상, pnpm, Docker가 필요하다. 로컬 DB는 비어 있다.

```bash
pnpm install
cp -n .env.example .env
pnpm exec supabase start
pnpm dev
```

`.env`는 복사한 그대로 쓴다. 운영 DB의 주소, 키, 비밀번호는 필요 없다. `.env`가 이미 있었다면 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`를 `.env.example`과 같게 맞춘다. 운영 주소가 남아 있으면 로컬에서도 운영 DB에 연결된다.

나머지 값은 비워 두고, 아래 기능을 로컬에서 쓸 때만 채운다.

| 기능            | 변수                                       |
| --------------- | ------------------------------------------ |
| AI 배정, 도우미 | `ANTHROPIC_API_KEY`                        |
| 주보 PDF        | `CHROME_EXECUTABLE_PATH`                   |
| 주간 자동 배정  | `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` |

로컬에서 로그인하기:

1. `http://localhost:3000/login`에 아무 이메일이나 넣는다. 실제 메일은 나가지 않는다.
2. 같은 브라우저로 `http://127.0.0.1:54324`를 열어 가장 최근 메일의 링크를 누른다.
3. `/me`에 "첫 관리자로 시작하기"가 보이면 누른다.

## 새 메뉴 만들기

메뉴 id를 영어 소문자로만 정한다. 아래는 `expense`(지출결의서) 예시다.

1. 화면은 `src/app/routes/_app.expense.index.tsx`에 만든다. 주소는 `/expense`가 된다.
2. 로직은 `src/features/expense`, `src/entities/expense`, `src/widgets/expense` 중 필요한 곳에 둔다. 다른 메뉴의 폴더는 고치지 않는다.
3. 로더는 `guardPage('/expense', 'unreleased')`, 쓰기 서버 함수는 `requireUnreleasedEditor()`로 시작한다. 공개하기 전까지 운영에서는 관리자만 볼 수 있다.
4. `src/shared/config/nav.ts`의 `NAV_ITEMS`에 `unreleased: true`, `only: 'desktop'`으로 메뉴를 추가하고, `nav.test.ts`에 주소를 추가한다.
5. 휴대폰에서 들어갈 수 있게 `src/app/routes/_app.more.tsx`의 `showUnreleased` 조건 안에 `LinkRow`를 추가한다.
6. 표가 필요하면 [DB 변경](#db-변경)을 따른다.
7. PR을 연다. 관리자가 병합하면 배포된다.

권한은 앱 전체에 `pending`, `editor`, `admin`만 있다. 메뉴별 권한은 [예정](#예정)이다.

## DB 변경

먼저 [supabase/SCHEMA.md](supabase/SCHEMA.md)에서 있는 표를 확인한다.

1. `supabase/migrations/`에 SQL 파일을 하나 만든다. 이 PR에서 다시 고칠 때는 같은 파일을 고친다.

   | 바꾸는 것           | 파일 이름                                                                |
   | ------------------- | ------------------------------------------------------------------------ |
   | 내 메뉴의 표만      | `<번호>_<메뉴>__<설명>.sql` (예: `20270105093000_expense__requests.sql`) |
   | 다른 메뉴도 쓰는 표 | `<번호>_<설명>.sql`                                                      |

   번호는 `YYYYMMDDHHMMSS` 형식이고 `main`의 마지막 번호보다 커야 한다.

2. SQL을 쓴다.
   - 새 표 이름은 `<메뉴>_`로 시작한다.
   - 새 표마다 `enable row level security`, 권한 규칙, `comment on table ... is '[메뉴 이름] 설명'`을 넣는다.
   - 표는 바로 지우지 않고 `alter table ... set schema archive`로 옮긴다. 옮긴 표는 30일이 지난 뒤 다른 PR에서 지운다.

3. 로컬 DB를 새로 만들고 스키마 문서와 타입을 갱신한다. 로컬 데이터와 계정이 지워지므로 다시 로그인해야 한다.

   ```bash
   pnpm exec supabase db reset
   pnpm db:schema
   ```

4. 모두 커밋한 뒤 검사한다. 로컬 DB를 다시 초기화한다.

   ```bash
   git fetch origin main
   pnpm db:check
   ```

5. PR을 연다. 다른 메뉴에 영향이 있으면 `영향받는 메뉴:`를, 지우거나 형식을 바꾸는 칸이 있으면 `삭제 이유:`를 채운다. `DB 변경 검사`가 결과를 실행 요약에 적는다.
6. 검사가 실패하면 병합하지 않는다. GitHub이 병합을 막아 주지 않으므로 병합하는 관리자가 확인한다.
7. 병합하면 `운영 DB 적용`이 운영 DB를 백업하고 적용한다.

다른 DB 변경이 먼저 병합됐으면 `main`을 내 브랜치에 병합하고, 내 파일의 번호를 `main`의 마지막 번호보다 크게 바꾼 뒤 3번부터 다시 한다.

로컬에서 5번의 항목까지 검사하려면 `PR_BODY='영향받는 메뉴: 섬김표' pnpm db:check`처럼 값을 넘긴다.

## 명령어

| 명령어           | 하는 일                                   |
| ---------------- | ----------------------------------------- |
| `pnpm dev`       | 개발 서버                                 |
| `pnpm build`     | 프로덕션 빌드(`.output`)                  |
| `pnpm start`     | 빌드 결과 실행                            |
| `pnpm lint`      | 린트와 자동 수정                          |
| `pnpm format`    | 포맷(Prettier)                            |
| `pnpm type`      | 타입 검사                                 |
| `pnpm test`      | 단위 테스트                               |
| `pnpm db:schema` | 로컬 DB에서 스키마 문서와 타입 생성       |
| `pnpm db:check`  | 커밋한 DB 변경 검사. 로컬 DB를 초기화한다 |
| `pnpm db:apply`  | 운영 DB 백업과 적용. CI만 실행한다        |

## 동작 방식

### 캐시

- 공개 화면(`/roster/serving`, `/more`)은 쿠키 없이 그리고 CDN이 60초 동안 캐시한다. 수정한 내용은 늦게 보일 수 있다. 주보를 발행한 직후에는 `?v=<판 번호>` 주소로 이동해 바로 보여 준다.
- 관리자 전용 화면과 편집 화면은 쿠키로 권한을 확인하고 `private, no-store`로 응답한다.
- 모든 페이지는 검색엔진 색인에서 제외한다(noindex).

### 배정

- 편집자가 규칙 문서를 저장하면 새 버전이 된다. 배정은 최신 버전을 읽는다.
- 매주 월요일 오전 3시(한국 시간)에 `/api/cron/roster`가 앞으로 3개월의 빈 칸을 채운다. 검사에서 문제가 없을 때만 공개한다.
- 규칙 도우미(`/api/rule-assist`)는 편집자 한 명이 24시간에 40번까지 쓸 수 있다. 사용량은 `rule_assist_calls`에 남는다.
- Claude에는 이름 대신 `P01`, `U01` 같은 별칭을 보내고, 화면에 보여 주기 전에 되돌린다.

## 운영 설정

관리자만 한다. 이미 설정돼 있으면 값이 같은지만 확인한다.

### Vercel

프로젝트 `durein`이 이 저장소를 배포한다. `VITE_*` 값을 바꾸면 다시 배포해야 한다.

| 변수                              | 값                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`               | Supabase 프로젝트 주소                                                        |
| `VITE_SUPABASE_PUBLISHABLE_KEY`   | Supabase 공개 키(`sb_publishable_...`)                                        |
| `SITE_URL`                        | 배포 주소. PDF를 만들 때 이 주소의 `/print/*`를 연다. 비우면 요청 주소를 쓴다 |
| `ANTHROPIC_API_KEY`               | 배정과 도우미가 쓰는 Claude API 키                                            |
| `SUPABASE_SERVICE_ROLE_KEY`       | 주간 자동 배정이 쓰는 키. 모든 데이터를 읽고 쓸 수 있다                       |
| `CRON_SECRET`                     | 주간 자동 배정 요청을 확인하는 비밀값                                         |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Deployment Protection을 켰을 때 PDF 생성이 통과하는 비밀값                    |

`CHROME_EXECUTABLE_PATH`는 로컬에서 PDF를 만들 때만 쓰는 Chrome 경로다. PDF 함수의 메모리는 1GB 이상으로 둔다.

### GitHub Actions

`운영 DB 적용`이 쓰는 값이다. 저장소 Settings > Secrets and variables > Actions에 넣는다.

| 종류     | 이름                        | 값                                                         |
| -------- | --------------------------- | ---------------------------------------------------------- |
| Secret   | `SUPABASE_DB_URL`           | Supabase Connect 화면의 Session pooler 주소(비밀번호 포함) |
| Secret   | `SUPABASE_SERVICE_ROLE_KEY` | 백업 파일을 올리는 키                                      |
| Variable | `SUPABASE_URL`              | Supabase 프로젝트 주소                                     |
| Variable | `DB_APPLY`                  | `on`이면 적용하고, 다른 값이면 건너뛴다                    |

백업은 비공개 Storage 버킷 `db-backups`에 남는다. 실명이 들어 있으므로 GitHub에 올리지 않는다.

### Supabase

1. Authentication > URL Configuration에서 Site URL을 배포 주소로, Redirect URLs를 `https://<배포 주소>/auth/callback`으로 둔다.
2. Authentication > Email Templates > Magic Link의 본문을 아래와 같게 둔다. 휴대폰 메일 앱이 링크를 다른 브라우저로 열 수 있으므로 코드를 함께 보낸다.

   ```html
   <p>로그인 코드: <strong>{{ .Token }}</strong></p>
   <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/me">로그인하기</a></p>
   ```

3. 기본 메일 발송은 시간당 횟수가 적다. 여러 명이 쓰면 Authentication > SMTP에 외부 SMTP를 연결한다.
4. 새로 가입한 사람은 `pending`이다. 관리자가 `/settings/members`에서 편집자로 바꾼다.

### 처음 데이터 넣기

`people` 표가 비어 있을 때만 한다. 다시 실행하면 데이터가 중복된다. 원본 CSV와 결과에는 실명이 있으므로 `seed-private/`(gitignore) 밖에 두지 않는다.

```bash
node scripts/build-seed.mts <섬김표-csv-폴더> <봉사표-csv-폴더> seed-private/seed.sql
```

`seed.sql`을 실행한다. 크기 때문에 실행하지 못하면 `seed.compact.json`을 `public._seed`에 넣고 `scripts/seed-loader.sql`을 실행한다.

## 예정

아직 없는 기능이다. 있다고 가정하고 코드를 쓰지 않는다.

- 메뉴를 독립 패키지로 나누는 모노레포 구조
- 메뉴별 권한과 메뉴 자동 등록
- 카카오, 구글 로그인
- 성경 본문 자동 채우기
- 엑셀 내보내기(지금은 CSV만)
- 주보의 약도 블록
