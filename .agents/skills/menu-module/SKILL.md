---
name: menu-module
description: modules/<id> 메뉴의 폴더 구조, 고칠 수 있는 범위, 서버 함수 권한, RLS 규칙. modules/ 아래 코드나 메뉴 표의 RLS를 만들거나 고칠 때 쓴다.
---

# 메뉴 코드 규칙

새 메뉴를 만드는 순서는 [README](../../../README.md#새-메뉴-만들기)를 따른다. 본보기는 `modules/sample`이다.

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
- 서버 전용 코드는 `*.server.ts`에 두고 `import '@tanstack/react-start/server-only'`를 붙인다. 서버 함수나 API 라우트의 handler 안에서만 부른다.
- 조회 서버 함수는 `guardModule(module, 주소, [역할]?)`, 쓰기 서버 함수는 `requireModule(module, [역할]?)`로 시작한다. 역할을 빼면 그 메뉴의 아무 역할이나 있으면 된다.
- RLS는 `has_module_role('<id>', '<역할>', ...)`로 같은 권한을 지킨다.
- 폼은 `ActionForm`이나 `useFormAction`을 쓴다. 다른 쓰기 뒤에는 `router.invalidate()`를 부른다.
- 로그인 상태는 브라우저에서 `useViewer()`로 읽는다.
