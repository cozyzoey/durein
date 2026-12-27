# 두레인

두레교회 주보 편집기, 섬김표, 봉사표 웹앱.

- 주보: A4 가로 접지 4면(바깥면 공지|표지, 안쪽면 낮예배|오후예배)을 블록으로 편집하고, 발행하면 버전과 PDF가 남는다.
- 섬김표, 봉사표: 역할이 행, 날짜가 열인 전체 표. 칸 편집, 맞바꾸기, 칸별 이력, 공개 범위(날짜별 공개/비공개), CSV 내보내기.
- 사람, 팀, 부서: 기간이 있는 소속과 이름 변경 이력. 역할별 후보 풀.
- 배정 규칙: 역할마다 방식(순서대로, 고르게, 고정, 다른 역할 따라가기)을 정해 저장하고, 미리 본 뒤 공개되지 않은 날짜에만 적용한다.
- 변경 이력: 모든 칸 변경이 DB 트리거로 남고, 타임라인에서 되돌릴 수 있다.
- 공개 링크: 로그인 없이 발행된 주보와 공개된 표를 볼 수 있다. 모든 페이지는 검색엔진 색인 제외(noindex).

## 구조

TanStack Start(Vite, Nitro) 앱이다.

- 지금은 섬김표만 공개한다. 주보와 봉사표는 관리자에게만 보이고, `pnpm dev`로 띄운 로컬 개발에서는 모두 보인다. 기준은 `src/shared/config/release.ts`에 있다. 이 화면들은 쿠키로 권한을 확인하고 `private, no-store`로 응답한다.
- 공개 화면(`/roster/serving`, `/more`)은 쿠키를 읽지 않고 익명 Supabase 클라이언트로 그린다. 응답에 `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`을 붙여 CDN이 캐시한다. 발행이나 표 수정은 최대 1분쯤 늦게 보일 수 있다. 발행 직후에는 판 번호가 붙은 주소(`?v=N`)로 이동해 바로 확인한다.
- 로그인 상태는 화면이 뜬 뒤 브라우저에서 따로 묻는다. 편집자에게만 수정 버튼, 초안 목록이 보인다.
- 편집 화면(`/bulletins/<날짜>/edit`, `/roster/<표>/edit`, 설정, 사람·팀)은 쿠키로 권한을 확인하고 `private, no-store`로 응답한다.
- 편집 코드(주보 편집기, 칸 편집 창, Supabase 브라우저 클라이언트, 알림)는 필요할 때만 내려받는다.

## 로컬 실행

```bash
pnpm install
cp .env.example .env         # 값 채우기
pnpm dev
```

| 변수                              | 설명                                                                                                |
| --------------------------------- | --------------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`               | Supabase 프로젝트 URL. 빌드할 때 들어간다                                                           |
| `VITE_SUPABASE_PUBLISHABLE_KEY`   | Supabase publishable key (`sb_publishable_...`). 빌드할 때 들어간다                                 |
| `SITE_URL`                        | 배포 주소. PDF 생성 시 이 주소의 `/print/*`를 연다. 비우면 요청 주소를 쓴다                         |
| `CHROME_EXECUTABLE_PATH`          | 로컬에서 PDF를 만들 때 쓸 Chrome 경로. Vercel에서는 비운다                                          |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Vercel Deployment Protection을 켠 경우 PDF 렌더러가 통과할 때 쓴다                                  |
| `ANTHROPIC_API_KEY`               | 배정 규칙 화면의 도우미가 쓰는 Claude API 키. 서버에서만 읽는다. 비우면 도우미가 키가 없다고 답한다 |

## 배정 규칙 도우미

- `/roster/<표>/rules`의 도우미는 `/api/rule-assist`로 Claude(`claude-opus-5-5`)를 부르고 답을 줄 단위 JSON으로 흘려보낸다.
- Claude는 코드를 만들지 않는다. 규칙 JSON(`RuleSpec`)만 제안하고, 서버가 zod와 역할 id, 별칭을 검사한 뒤 화면에 보낸다. 배정은 언제나 저장소의 엔진이 만든다.
- 사람과 단위 이름은 `P01`, `U01` 같은 별칭으로 바꿔 보내고, 답과 제안을 화면에 보내기 전에 되돌린다.
- 편집자 한 명이 24시간에 40번까지 쓸 수 있고, 호출마다 토큰 수가 `rule_assist_calls`에 남는다.

## Supabase 설정

1. 마이그레이션: 아래 [DB 변경](#db-변경) 절차로만 적용한다. SQL 편집기에서 직접 고치지 않는다.
2. Authentication > URL Configuration
   - Site URL: 배포 주소
   - Redirect URLs: `https://<배포 주소>/auth/callback`, `http://localhost:3000/auth/callback`
3. Authentication > Email Templates > Magic Link 본문에 6자리 코드와 링크를 함께 넣는다.
   ```html
   <p>로그인 코드: <strong>{{ .Token }}</strong></p>
   <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/me">로그인하기</a></p>
   ```
   휴대폰 메일 앱이 링크를 다른 브라우저로 여는 경우가 많아서, 코드 입력을 기본으로 안내한다.
4. 기본 메일 발송은 시간당 몇 통으로 제한된다. 여러 명이 쓰려면 Authentication > SMTP에 Resend 같은 SMTP를 연결한다.
5. 첫 로그인한 사람이 `/me`에서 "첫 관리자로 시작하기"를 누르면 관리자가 된다(관리자가 없을 때 한 번만). 이후 가입자는 `대기` 상태로 들어오고, 관리자가 설정 > 멤버에서 편집자로 올린다.

## DB 변경

표와 칸은 [`supabase/SCHEMA.md`](supabase/SCHEMA.md)에서 먼저 확인한다.

1. `pnpm exec supabase db start`로 로컬 DB를 띄운다(Docker 필요).
2. `pnpm exec supabase migration new <이름>`으로 파일을 만들고 SQL을 쓴다.
   - 내 메뉴의 표만 바꾸면 이름을 `<메뉴>__<설명>`으로 짓는다(예: `expense__requests`). 표 이름은 `expense_`로 시작한다.
   - 여러 메뉴가 쓰는 표를 바꾸면 `__` 없이 짓고, PR 설명의 `영향받는 메뉴:`를 채운다.
   - 새 표에는 RLS와 `comment on table ... is '[담당 메뉴] 설명'`을 넣는다.
   - 표를 지울 때는 `alter table ... set schema archive`로 옮긴다. 30일 뒤 다른 PR에서 지운다. 삭제가 있으면 PR 설명의 `삭제 이유:`를 채운다.
3. `pnpm exec supabase migration up`과 `pnpm db:schema`를 돌려 스키마 문서와 타입을 함께 커밋한다.
4. PR을 열면 `DB 변경 검사`가 빈 DB에서 실행해 보고, 메뉴 변경인지 공용 변경인지 나눠 실행 결과 요약에 적는다.
5. 관리자가 병합하면 `운영 DB 적용`이 백업한 뒤 적용한다.

`운영 DB 적용`은 아래 값을 GitHub 저장소 Settings > Secrets and variables > Actions에 넣어야 움직인다.

| 종류     | 이름                        | 값                                                         |
| -------- | --------------------------- | ---------------------------------------------------------- |
| Secret   | `SUPABASE_DB_URL`           | Supabase Connect 화면의 Session pooler 주소(비밀번호 포함) |
| Secret   | `SUPABASE_SERVICE_ROLE_KEY` | 백업 파일을 올릴 때 쓴다                                   |
| Variable | `SUPABASE_URL`              | 운영 Supabase 주소                                         |
| Variable | `DB_APPLY`                  | `on`이면 적용한다. 다른 값이면 건너뛴다                    |

백업은 비공개 Storage 버킷 `db-backups`에 남는다. 실명이 들어 있으므로 GitHub에 올리지 않는다.

## 데이터 가져오기

실명은 저장소에 넣지 않는다. 원본 CSV에서 시드를 만들 때:

```bash
node scripts/build-seed.mts <섬김표-csv-폴더> <봉사표-csv-폴더> seed-private/seed.sql
```

`seed-private/`는 gitignore 대상이다. `seed.sql`은 그대로 실행할 수 있는 SQL이고, `seed.compact.json`은 `public._seed` 표에 넣은 뒤 `scripts/seed-loader.sql`로 적재하는 압축 형식이다. 가져오기는 변경 이력에 한 묶음(`import`)으로 남는다.

## Vercel 배포

1. 저장소를 Vercel 프로젝트로 가져온다(프레임워크 TanStack Start, 패키지 매니저 pnpm). Nitro가 Vercel에서 빌드할 때 Vercel 출력 형식을 만든다.
2. 위 환경 변수를 Production과 Preview에 넣는다. `VITE_*` 값을 바꾸면 다시 배포해야 한다. `SITE_URL`은 Production 주소.
3. Deployment Protection을 켜면 Protection Bypass for Automation 비밀값을 만들어 `VERCEL_AUTOMATION_BYPASS_SECRET`에 넣는다.
4. PDF 함수는 Chromium을 내려받아 실행하므로 메모리 1GB 이상을 권한다.

## 명령어

```bash
pnpm dev     # 개발 서버
pnpm build   # 프로덕션 빌드(.output)
pnpm start   # 빌드 결과 실행
pnpm lint    # 린트 + 자동 수정
pnpm format  # 포맷(Prettier, 설정은 .prettierrc.json)
pnpm type    # 타입 체크(라우트 트리는 dev, build가 생성)
pnpm test    # 단위 테스트(주보 문서 모델, 배정 엔진)
```

## 아직 없는 것

- AI 채팅으로 규칙 만들기(스키마의 `prompt`, `ai_summary`, 변경 출처 `ai` 자리만 있음)
- 카카오, 구글 로그인
- 성경 본문 자동 채우기(붙여넣기만)
- 엑셀 내보내기(CSV만), 이미지와 약도 블록
- 피드백과 로그인 요청의 IP 기반 제한 외 방화벽 규칙
