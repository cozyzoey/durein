# 두레인

두레교회 주보 편집기, 섬김표, 봉사표 웹앱.

- 주보: A4 가로 접지 4면(바깥면 공지|표지, 안쪽면 낮예배|오후예배)을 블록으로 편집하고, 발행하면 버전과 PDF가 남는다.
- 섬김표, 봉사표: 역할이 행, 날짜가 열인 전체 표. 칸 편집, 맞바꾸기, 칸별 이력, 공개 범위(날짜별 공개/비공개), CSV 내보내기.
- 사람, 팀, 부서: 기간이 있는 소속과 이름 변경 이력. 역할별 후보 풀.
- 배정 규칙: 역할마다 방식(순서대로, 고르게, 고정, 다른 역할 따라가기)을 정해 저장하고, 미리 본 뒤 공개되지 않은 날짜에만 적용한다.
- 변경 이력: 모든 칸 변경이 DB 트리거로 남고, 타임라인에서 되돌릴 수 있다.
- 공개 링크: 로그인 없이 발행된 주보와 공개된 표를 볼 수 있다. 모든 페이지는 검색엔진 색인 제외(noindex).

## 로컬 실행

```bash
pnpm install
cp .env.example .env.local   # 값 채우기
pnpm dev
```

| 변수 | 설명 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_...`) |
| `SITE_URL` | 배포 주소. PDF 생성 시 이 주소의 `/print/*`를 연다. 비우면 요청 주소를 쓴다 |
| `CHROME_EXECUTABLE_PATH` | 로컬에서 PDF를 만들 때 쓸 Chrome 경로. Vercel에서는 비운다 |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Vercel Deployment Protection을 켠 경우 PDF 렌더러가 통과할 때 쓴다 |

## Supabase 설정

1. 마이그레이션: `supabase/migrations/`를 순서대로 적용한다(`supabase db push` 또는 SQL 편집기).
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

## 데이터 가져오기

실명은 저장소에 넣지 않는다. 원본 CSV에서 시드를 만들 때:

```bash
node scripts/build-seed.mts <섬김표-csv-폴더> <봉사표-csv-폴더> seed-private/seed.sql
```

`seed-private/`는 gitignore 대상이다. `seed.sql`은 그대로 실행할 수 있는 SQL이고, `seed.compact.json`은 `public._seed` 표에 넣은 뒤 `scripts/seed-loader.sql`로 적재하는 압축 형식이다. 가져오기는 변경 이력에 한 묶음(`import`)으로 남는다.

## Vercel 배포

1. 저장소를 Vercel 프로젝트로 가져온다(프레임워크 Next.js, 패키지 매니저 pnpm).
2. 위 환경 변수를 Production과 Preview에 넣는다. `SITE_URL`은 Production 주소.
3. Deployment Protection을 켜면 Protection Bypass for Automation 비밀값을 만들어 `VERCEL_AUTOMATION_BYPASS_SECRET`에 넣는다.
4. PDF 함수는 Chromium을 내려받아 실행하므로 메모리 1GB 이상을 권한다.

## 명령어

```bash
pnpm dev     # 개발 서버
pnpm build   # 프로덕션 빌드
pnpm lint    # 린트 + 자동 수정
pnpm type    # 라우트 타입 생성 + 타입 체크
pnpm test    # 단위 테스트(주보 문서 모델, 배정 엔진)
```

## 아직 없는 것

- AI 채팅으로 규칙 만들기(스키마의 `prompt`, `ai_summary`, 변경 출처 `ai` 자리만 있음)
- 카카오, 구글 로그인
- 성경 본문 자동 채우기(붙여넣기만)
- 엑셀 내보내기(CSV만), 이미지와 약도 블록
- 피드백과 로그인 요청의 IP 기반 제한 외 방화벽 규칙
