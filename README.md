# 두레인

교회 주보를 만들고 섬김표와 봉사표를 관리하는 웹앱이다.

코드를 고치기 전에 [AGENTS.md](AGENTS.md)를 읽는다.

## 개발 요청

새 기능이 필요하거나 오류를 찾으면 [GitHub 이슈](https://github.com/cozyzoey/durein/issues/new/choose)로 올린다. GitHub에 로그인하고 `개발 요청` 양식에 무엇이 필요한지 적으면 된다.

- **공개 범위**: 이 저장소는 공개라 이슈를 누구나 볼 수 있다. 교인 실명, 연락처, 실명이 보이는 화면 캡처는 올리지 않는다.
- **앱을 쓰다가 보내는 의견**: 이슈 대신 앱의 `의견 보내기`로 보낸다. 휴대폰에서는 `전체` 메뉴 안에 있다.

## 로컬 실행

코딩 에이전트(Claude Code 등)에게 "이 저장소를 실행해 줘"라고 하면 아래를 대신 한다.

```bash
pnpm dev
```

패키지를 설치하고, 가짜 예시(`supabase/seed.sql`)가 든 로컬 DB를 켜고, `http://localhost:3000`에 앱을 띄운다. 실행에는 `package.json`의 `devEngines`에 적은 Node를 pnpm이 내려받아 쓴다. 계정, 비밀 키, 환경 변수는 필요 없다. 로컬에서 바꾼 자료는 운영에 영향을 주지 않는다.

| 필요한 프로그램         | 설치                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------- |
| Node 22 이상            | <https://nodejs.org>                                                                    |
| pnpm                    | `npm install -g pnpm`                                                                   |
| Docker(윈도우, 인텔 맥) | <https://docs.docker.com/get-started/get-docker>. 애플 실리콘 맥과 리눅스는 없어도 된다 |

- **로그인**: `http://localhost:3000/login`에서 시험 계정(관리자, 편집자, 교인, 승인 대기, 거절됨)을 누른다. 관리자 계정에는 로그인할 때마다 모든 기능의 모든 역할이 생긴다. 편집자 계정은 섬김표, 봉사표, 사람·팀, 주보의 편집자다. 기능 하나만 맡은 계정은 관리자로 `/settings/members`에서 편집자 계정의 역할을 빼서 만든다. 주소로 바로 로그인하려면 `/auth/local?role=admin&next=/me`를 연다. `role`은 `admin`, `editor`, `reader`, `pending`, `rejected`다.
- **Supabase 명령**: `pnpm supabase <명령>`으로 실행한다. Docker가 없으면 Supabase CLI의 실험 기능으로 DB를 켠다. `pnpm exec supabase`는 이 DB를 찾지 못한다.
- **DB 화면**: `http://127.0.0.1:54323`
- **DB 끄기**: `pnpm supabase stop`. 자료는 남는다.
- **주보 PDF**: 맥과 윈도우는 설치된 Chrome을 쓴다. 다른 브라우저를 쓰려면 `apps/web/.env`의 `CHROME_EXECUTABLE_PATH`에 경로를 적는다.

아래 기능을 쓸 때만 `apps/web/.env`에 값을 넣는다. 값이 없어도 나머지 기능은 된다.

| 기능            | 변수                |
| --------------- | ------------------- |
| AI 배정, 도우미 | `ANTHROPIC_API_KEY` |
| 주간 자동 배정  | `CRON_SECRET`       |

## 관리자 직접 지정

운영과 개발용 DB에 관리자가 0명이면 DB에서 직접 지정한다. 로컬은 시험 계정을 쓴다. 관리자가 있으면 `/settings/members`에서 바꾼다.

1. 관리자가 될 사람이 앱에 한 번 로그인한다.
2. Supabase SQL Editor에서 이메일을 바꿔 실행한다.

   ```sql
   update public.profiles set role = 'admin', updated_at = now()
   where id = (select id from auth.users where email = lower('me@example.com'))
   returning id, role;
   ```

3. 결과가 한 줄인지 확인하고 앱을 새로고침한다. 결과가 없으면 이메일과 로그인 여부를 확인한다.

## 새 메뉴 만들기

메뉴는 `modules/<id>` 폴더 하나다. id는 영어 소문자로만 짓고, 폴더 이름, 주소(`/<id>`), 표 이름 앞부분(`<id>_`)에 똑같이 쓴다. 등록 코드는 없다. 아래는 `expense` 예시다.

1. `modules/sample`을 `modules/expense`로 복사하고, 폴더 안의 `sample`을 모두 `expense`로 바꾼 뒤 `pnpm install`을 실행한다.
2. `module.ts`에 이름, 아이콘, 역할을 적는다. `release`는 `dev`로 둔다.
3. 표는 [DB 변경](#db-변경)대로 만든다. `supabase/migrations/20261227120100_sample__notes.sql`을 본보기로 쓴다.
4. `pnpm dev`를 다시 실행하고 관리자 시험 계정으로 다시 로그인한다. 운영에서는 `/settings/members`에서 역할을 준다. 역할이 없으면 관리자도 메뉴를 열지 못한다.
5. 운영에 보일 때 `release`를 바꾼다.

| `release` | 메뉴를 여는 사람                        |
| --------- | --------------------------------------- |
| `dev`     | 로컬에서 역할이 있는 사람               |
| `admin`   | 역할이 있는 관리자, 로컬은 `dev`와 같다 |
| `open`    | 역할이 있는 모든 사람                   |

## DB 변경

1. `supabase/migrations/`에 파일을 하나 만든다. 같은 PR에서는 이 파일을 고치고, `main`에 있는 파일은 고치지 않는다.
   - 내 메뉴의 표만 바꾸면 `<번호>_<메뉴>__<설명>.sql`, 다른 메뉴도 쓰는 표를 바꾸면 `<번호>_<설명>.sql`로 짓는다.
   - 번호는 `YYYYMMDDHHMMSS` 형식이고 `main`의 마지막 번호보다 커야 한다.
2. SQL을 쓴다.
   - 새 표는 이름을 `<메뉴>_`로 시작하고, RLS, 권한 규칙, `comment on table ... is '[메뉴 이름] 설명'`을 넣는다.
   - 표는 바로 지우지 않고 `alter table ... set schema archive`로 옮긴다. 30일이 지난 뒤 다른 PR에서 지운다.
3. 스키마 문서와 타입을 갱신한다. 로컬 데이터와 계정이 지워진다.

   ```bash
   pnpm supabase db reset
   pnpm db:schema
   ```

4. 커밋한 뒤 검사한다. Docker가 필요하다. 없으면 PR을 올려 GitHub의 검사를 본다. 공용 변경이나 삭제가 있으면 `PR_BODY`에 PR 설명을 넣어 실행한다.

   ```bash
   git fetch origin main
   pnpm db:check
   ```

5. PR 설명에 해당하는 `영향받는 메뉴:`와 `삭제 이유:`를 채운다.
6. 관리자는 `DB` 검사가 통과한 PR만 병합한다. GitHub은 `코드` 검사가 실패했을 때만 병합을 막는다. 병합하면 CI가 운영 DB를 백업하고 적용하며, 개발용 DB에도 적용한다.

다른 DB 변경이 먼저 병합되면 `main`을 병합하고, 내 파일의 번호를 더 크게 바꾼 뒤 3번부터 다시 한다.

## E2E 시험

Docker를 켜고 실행한다. Docker가 없으면 PR을 올려 GitHub의 검사를 본다. E2E 전용 로컬 DB와 개발 서버를 띄우고, 끝나면 지운다. 개발용 로컬 DB는 바뀌지 않는다.

```bash
pnpm test:e2e read.spec.ts
pnpm test:e2e read.spec.ts -g '섬김표를 읽는다'
```

- 맥에서는 바뀐 부분의 시험만 돌린다. 전체 시험은 PR을 올리면 GitHub이 기계 두 대(`E2E 1/2`, `E2E 2/2`)에 나눠 돌린다.
- 시험은 앞 시험이 남긴 데이터에 기대지 않게 쓴다. 두 기계의 DB는 따로이고, 시험이 늘면 나뉘는 자리가 바뀐다.
- 시험은 `e2e/*.spec.ts`에 쓰고, `test`와 `expect`는 `e2e/helpers.ts`에서 가져온다. 이 `test`는 앱과 E2E 전용 DB 밖으로 나가는 요청을 막고 시험을 실패시킨다.
- 한 컴퓨터에서 한 번에 하나만 실행한다. 실행 중에는 소스와 `.env*`를 고치지 않는다.
- 미공개 화면은 운영처럼 닫혀 있으므로 관리자 계정으로 시험한다.
- `release`가 `dev`인 메뉴는 관리자 계정으로도 E2E에서 열리지 않는다. 계정과 권한에서 역할을 주고 빼는 것만 된다.
- 실패하면 `pnpm exec playwright show-trace test-results/<시험>/trace.zip`으로 본다. PR에서는 실패한 `E2E` 검사의 `e2e-trace-<번호>`를 3일 안에 내려받는다.
- PR 검사는 결과만 보여 주고 병합을 막지 않는다.

## 리뷰용 앱

리뷰어가 눌러 볼 로컬 앱을 개발용 DB(`durein-dev`)에 붙여 `http://localhost:3200`에 띄운다. E2E와 DB, 포트가 달라서 켜 둔 채 `pnpm test:e2e`를 돌릴 수 있다. 다른 DB 주소로는 켜지지 않는다.

```bash
pnpm review:start
pnpm review:stop
```

- **표나 함수를 바꾸는 작업**: 이 앱을 쓰지 않는다. `durein-dev`에 병합 전 마이그레이션을 넣지 않고, 로컬에서 관련 E2E를 먼저 돌린 뒤 로컬 DB에 붙인 앱으로 리뷰받는다. `supabase/migrations`가 `origin/main`과 다르면 `review:start`가 멈춘다.
- **로그인**: `review:start`가 만들고 경로를 알려 주는 역할별 로그인 파일(`admin.json`, `editor.json`, `pending.json`)을 Playwright의 `storageState`로 쓴다. 계정은 `review-<역할>@example.com`이다. 로그인이 풀리면 `review:start`를 다시 실행한다.
- **앱 기록**: `e2e/.review/app.log`
- `release`가 `dev`인 메뉴는 운영처럼 닫혀 있다. 그 메뉴는 `pnpm dev`와 로컬 DB로 리뷰받는다.
- 한 컴퓨터에서 한 워크트리만 띄운다.

여러 작업이 `durein-dev`를 함께 쓴다.

- 자기가 만든 자료만 고친다. 사람, 팀, 역할은 이름에 작업명을 넣어 새로 만들고, 끝나면 지운다.
- 주보와 날짜는 앱에서 지울 수 없다. 아무도 쓰지 않는 먼 날짜로 만들고, 끝나면 날짜는 숨기고, 남긴 것을 리뷰 보고서에 적는다.
- 원래 있던 칸이나 설정을 바꿔야 하면 바꾸기 전 값을 적어 두고, 끝나면 그 값으로 되돌린다.
- 시험 계정 세 개의 역할과 비밀번호는 바꾸지 않는다.

처음 쓰는 컴퓨터에는 `~/.config/durein/review.env`를 권한 600으로 만든다. 비밀번호는 관리자에게 받는다.

```bash
VITE_SUPABASE_PUBLISHABLE_KEY=<durein-dev의 publishable 키>
REVIEW_PASSWORD=<시험 계정 비밀번호>
```

## 미리보기

PR의 Vercel 미리보기는 운영 DB가 아니라 개발용 DB(Supabase 프로젝트 `durein-dev`)를 쓴다.

- 병합 전의 표 변경은 개발용 DB에 없다. 표를 바꾸는 PR은 로컬에서 확인한다.
- 자료는 `supabase/seed.sql`의 가짜 예시다. 실명과 운영 자료를 넣지 않는다.
- 로그인 메일은 Supabase 조직 멤버의 이메일로만 온다.
- 일주일쯤 쓰지 않으면 멈춘다. Supabase 대시보드에서 `durein-dev`의 Resume project를 누른다.

## 패키지 업데이트

Dependabot이 매주 금요일 오전 9시에 PR을 만든다. 작은 업데이트는 PR 하나로 묶이고, 메이저 업데이트는 따로 온다. 설정은 `.github/dependabot.yml`에 있다. `@types/node`의 메이저는 PR이 오지 않는다. Node 버전을 올릴 때 `devEngines`와 함께 직접 바꾼다.

## 운영 설정

| 위치                     | 이름                              | 값                                                      |
| ------------------------ | --------------------------------- | ------------------------------------------------------- |
| Vercel                   | `VITE_SUPABASE_URL`               | Supabase 주소. 바꾸면 다시 배포한다                     |
| Vercel                   | `VITE_SUPABASE_PUBLISHABLE_KEY`   | Supabase 공개 키. 바꾸면 다시 배포한다                  |
| Vercel                   | `SITE_URL`                        | 배포 주소. PDF를 만들 때 연다                           |
| Vercel                   | `ANTHROPIC_API_KEY`               | Claude API 키                                           |
| Vercel                   | `SUPABASE_SERVICE_ROLE_KEY`       | 주간 자동 배정용                                        |
| Vercel                   | `CRON_SECRET`                     | 주간 자동 배정 요청 확인용                              |
| Vercel                   | `VERCEL_AUTOMATION_BYPASS_SECRET` | Deployment Protection을 켰을 때 PDF 생성용              |
| Supabase Vault           | `orca_notify_url`                 | 의견과 가입 알림을 받을 웹훅 주소. 없으면 보내지 않는다 |
| GitHub Actions Secrets   | `SUPABASE_DB_URL`                 | Session pooler 주소(비밀번호 포함)                      |
| GitHub Actions Secrets   | `SUPABASE_SERVICE_ROLE_KEY`       | 백업 업로드용                                           |
| GitHub Actions Secrets   | `DEV_SUPABASE_DB_URL`             | 개발용 DB의 Session pooler 주소                         |
| GitHub Actions Variables | `SUPABASE_URL`                    | Supabase 주소                                           |
| GitHub Actions Variables | `DB_APPLY`                        | `on`일 때만 운영 DB에 적용한다                          |

- Vercel의 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`는 Production에 운영 값, Preview에 `durein-dev` 값을 넣는다. `SUPABASE_SERVICE_ROLE_KEY`는 Production에만 넣는다.
- DB 백업은 비공개 Storage 버킷 `db-backups`에 있다. 실명이 있으므로 GitHub에 올리지 않는다.
- Supabase Auth의 Site URL은 배포 주소, Redirect URL은 `https://<배포 주소>/auth/callback`이다. `durein-dev`의 Redirect URL은 `https://durein-*-zoey-kims-projects.vercel.app/**`이다.
- Supabase Magic Link 메일 본문에는 `{{ .Token }}`과 `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/me` 링크를 넣는다.
- 첫 데이터는 `people` 표가 비어 있을 때만 넣는다. `node scripts/build-seed.mts <섬김표-csv-폴더> <봉사표-csv-폴더> seed-private/seed.sql`로 만든 SQL을 실행한다.
