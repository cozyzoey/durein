---
name: web-server
description: apps/web의 권한 확인, 캐시, 서버 전용 코드, 폼 규칙. apps/web의 로더, 서버 함수, API 라우트, 폼, 로그인 상태나 공개 화면의 import를 만들거나 고칠 때 쓴다. modules/ 코드에는 menu-module을 쓴다.
---

# apps/web 서버와 캐시 규칙

- 서버 전용 코드는 `*.server.ts`에 두고 `import '@tanstack/react-start/server-only'`를 붙인다. 서버 함수나 API 라우트의 handler 안에서만 부른다.
- 공개 화면 로더는 `createPublicClient()`만 쓴다. 쿠키를 읽는 `createClient()`를 부르지 않는다.
- 그 밖의 로더와 쓰기 서버 함수는 권한 확인 함수(`@durein/platform/viewer.server`)로 시작한다.

| 대상                                                   | 읽기 로더              | 편집 화면 로더                                    | 쓰기 서버 함수                          |
| ------------------------------------------------------ | ---------------------- | ------------------------------------------------- | --------------------------------------- |
| 공개한 기능                                            | `createPublicClient()` | `guardPage(next, 기능 \| 'accounts' \| 'member')` | `requireEditor(기능)`, `requireAdmin()` |
| 공개하지 않은 기능(`packages/platform/src/release.ts`) | `guardUnreleased()`    | `guardPage(next, 'unreleased')`                   | `requireUnreleasedEditor()`             |

- 기능은 `serving`, `volunteer`, `people`, `bulletin`이다. 섬김표와 봉사표는 고치는 행의 `board_id`를 넘긴다. 권한이 없는 행의 수정과 삭제는 RLS가 오류 없이 0행으로 끝내므로 서버 함수에서 먼저 확인한다.
- 편집 메뉴와 버튼은 `canEdit(viewer, 기능)`일 때만 보인다.
- 폼은 `ActionForm`이나 `useFormAction`을 쓴다. 다른 쓰기 뒤에는 `router.invalidate()`를 부른다.
- 로그인 상태는 브라우저에서 `useViewer()`로 읽는다.
- 공개 화면에서는 편집 전용 코드와 Supabase 브라우저 클라이언트를 동적 import 한다.
