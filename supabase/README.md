# Supabase

| 파일           | 내용                                         | 바꾸는 방법        |
| -------------- | -------------------------------------------- | ------------------ |
| `SCHEMA.md`    | 표, 칸, 권한 규칙 설명. 먼저 읽는다          | `pnpm db:schema`   |
| `schema.sql`   | 전체 스키마 SQL                              | `pnpm db:schema`   |
| `migrations/`  | 스키마 변경 기록                             | 새 파일만 추가한다 |
| `config.jsonc` | 로컬 Supabase 설정. 운영에는 적용되지 않는다 | 직접 고친다        |

스키마를 바꾸는 절차는 [DB 변경](../README.md#db-변경)에 있다.
