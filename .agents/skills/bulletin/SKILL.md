---
name: bulletin
description: 주보 문서 스키마 변경과 버전 변환, 문서 읽기 오류, 인쇄면 스타일 규칙. 주보 문서의 칸이나 블록, 읽는 코드, 화면, 인쇄면을 만들거나 고칠 때 쓴다.
---

# 주보 규칙

- 주보 문서 스키마(`apps/web/src/entities/bulletin/model/schema.ts`)에는 기본값이 있는 칸과 새 블록 종류만 추가한다. 이름이나 타입을 바꾸거나 지울 때는 같은 폴더의 `migrate.ts`에 변환을 넣고 버전을 올린다.
- 읽지 못한 주보 문서는 빈 문서로 바꾸지 않고 에러로 막는다.
- 인쇄면은 CSS Modules와 mm, pt 단위를 쓴다.
