# DB 스키마

`pnpm db:schema`가 마이그레이션에서 만드는 파일이다. 직접 고치지 않는다.

## 테이블 목록

- [assignment_changes](#assignment_changes): [섬김표·봉사표] 배정 변경 이력. 트리거가 남긴다
- [bulletin_drafts](#bulletin_drafts): [주보] 편집 중인 주보 문서
- [bulletin_style_calls](#bulletin_style_calls): [주보] 주보 꾸미기 도우미의 사용량
- [bulletin_templates](#bulletin_templates): [주보] 주보 서식
- [bulletin_versions](#bulletin_versions): [주보] 발행한 주보. 고치지 않고 새 버전을 만든다
- [bulletins](#bulletins): [주보] 날짜별 주보와 발행 상태
- [candidate_absences](#candidate_absences): [섬김표·봉사표] 후보가 맡을 수 없는 기간
- [church_settings](#church_settings): [공용] 교회 기본 정보. 적용 시작일별로 값을 둔다
- [duty_assignments](#duty_assignments): [섬김표·봉사표] 날짜와 역할별 배정. set_assignments로만 바꾼다
- [duty_boards](#duty_boards): [섬김표·봉사표] 표 종류. serving은 섬김표, volunteer는 봉사표
- [duty_dates](#duty_dates): [섬김표·봉사표] 표의 날짜와 공개 여부
- [duty_role_candidates](#duty_role_candidates): [섬김표·봉사표] 역할을 맡을 수 있는 사람과 팀
- [duty_roles](#duty_roles): [섬김표·봉사표] 표의 역할
- [feedback](#feedback): [공용] 앱에서 받은 의견
- [generation_runs](#generation_runs): [섬김표·봉사표] 규칙으로 배정을 만든 실행 기록
- [module_members](#module_members): [공용] 기능별 역할. 권한은 이 표로 확인한다. 역할 이름은 각 메뉴의 module.ts가 정한다
- [people](#people): [공용] 교인. 이름과 직분
- [people_private](#people_private): [공용] 교인 연락처와 메모. 사람·팀 편집자만 읽는다
- [prayer_members](#prayer_members): [기도제목] 기도제목을 올리는 청년부 사람. people과 연결하지 않는다
- [prayer_requests](#prayer_requests): [기도제목] 주차별 기도제목. week_start는 일요일이고, 다음 주로 넘어온 글은 series_id가 같다
- [prayer_rollovers](#prayer_rollovers): [기도제목] 지난주 글을 이번 주로 가져온 기록. prayer_ensure_member_week만 쓴다
- [prayer_teams](#prayer_teams): [기도제목] 청년부 팀. SQL로만 바꾼다
- [profiles](#profiles): [공용] 로그인 계정과 권한. people과 연결된다
- [roster_cron_runs](#roster_cron_runs): [섬김표·봉사표] 매주 자동 배정의 실행 기록
- [rule_assist_calls](#rule_assist_calls): [섬김표·봉사표] 배정 규칙 도우미의 사용량
- [rule_documents](#rule_documents): [섬김표·봉사표] 배정 규칙 문서. 고치지 않고 새 버전을 만든다
- [rule_specs](#rule_specs): [섬김표·봉사표] 이전 방식의 배정 규칙
- [sample_notes](#sample_notes): [예제 메모] 새 메뉴의 본보기
- [unit_members](#unit_members): [공용] 부서와 팀의 기간별 소속. is_leader가 부서장이다
- [unit_names](#unit_names): [공용] 부서와 팀 이름. 기간별로 이름이 바뀐 이력을 담는다
- [units](#units): [공용] 부서, 팀, 모임. parent_id로 상위 부서를 가리킨다

## 테이블

### assignment_changes

[섬김표·봉사표] 배정 변경 이력. 트리거가 남긴다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | bigint | 필수 |  |
| changed_at | timestamp with time zone | 필수 |  |
| board_id | text | 필수 |  |
| role_id | uuid |  |  |
| role_name | text | 필수 |  |
| date | date | 필수 |  |
| op | text | 필수 |  |
| old_value | text |  |  |
| new_value | text |  |  |
| source | text | 필수 |  |
| change_set_id | uuid |  |  |
| reason | text |  |  |
| changed_by | uuid |  |  |
| changed_by_name | text |  |  |
| was_published | boolean | 필수 |  |

권한 규칙: changes readable (select)

### bulletin_drafts

[주보] 편집 중인 주보 문서

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| bulletin_id | uuid | 필수 | bulletins |
| doc | jsonb | 필수 |  |
| revision | integer | 필수 |  |
| updated_at | timestamp with time zone | 필수 |  |
| updated_by | uuid |  | auth.users |

권한 규칙: drafts editors (all)

### bulletin_style_calls

[주보] 주보 꾸미기 도우미의 사용량

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| user_id | uuid | 필수 | auth.users |
| model | text | 필수 |  |
| input_tokens | integer | 필수 |  |
| output_tokens | integer | 필수 |  |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: bulletin_style_calls editors insert (insert), bulletin_style_calls own read (select)

### bulletin_templates

[주보] 주보 서식

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| name | text | 필수 |  |
| doc | jsonb | 필수 |  |
| created_at | timestamp with time zone | 필수 |  |
| updated_at | timestamp with time zone | 필수 |  |
| updated_by | uuid |  | auth.users |

권한 규칙: templates editors (all)

### bulletin_versions

[주보] 발행한 주보. 고치지 않고 새 버전을 만든다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| bulletin_id | uuid | 필수 | bulletins |
| version_no | integer | 필수 |  |
| doc | jsonb | 필수 |  |
| pdf_path | text |  |  |
| published_at | timestamp with time zone | 필수 |  |
| published_by | uuid |  | auth.users |
| published_by_name | text |  |  |

권한 규칙: versions insert (insert), versions pdf update (update), versions readable (select)

### bulletins

[주보] 날짜별 주보와 발행 상태

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| date | date | 필수 |  |
| issue | text | 필수 |  |
| status | text | 필수 |  |
| current_version_id | uuid |  | bulletin_versions |
| created_at | timestamp with time zone | 필수 |  |
| created_by | uuid |  | auth.users |
| updated_at | timestamp with time zone | 필수 |  |

권한 규칙: bulletins delete (delete), bulletins insert (insert), bulletins readable (select), bulletins update (update)

### candidate_absences

[섬김표·봉사표] 후보가 맡을 수 없는 기간

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| candidate_id | uuid | 필수 | duty_role_candidates |
| date_from | date | 필수 |  |
| date_to | date | 필수 |  |
| note | text |  |  |

권한 규칙: absences editors (all)

### church_settings

[공용] 교회 기본 정보. 적용 시작일별로 값을 둔다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| key | text | 필수 |  |
| valid_from | date | 필수 |  |
| value | jsonb | 필수 |  |
| updated_at | timestamp with time zone | 필수 |  |

권한 규칙: settings editable (all), settings readable (select)

### duty_assignments

[섬김표·봉사표] 날짜와 역할별 배정. set_assignments로만 바꾼다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| role_id | uuid | 필수 | duty_roles |
| date | date | 필수 |  |
| value | text | 필수 |  |
| person_ids | uuid[] | 필수 |  |
| unit_id | uuid |  | units |
| original_unit_id | uuid |  | units |
| actual_date | date |  |  |
| out_of_pool | boolean | 필수 |  |
| updated_at | timestamp with time zone | 필수 |  |
| updated_by | uuid |  | auth.users |

권한 규칙: assignments delete (delete), assignments insert (insert), assignments readable when published (select), assignments update (update)

### duty_boards

[섬김표·봉사표] 표 종류. serving은 섬김표, volunteer는 봉사표

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | text | 필수 |  |
| name | text | 필수 |  |
| sort | integer | 필수 |  |

권한 규칙: duty_boards editable (all), duty_boards readable (select)

### duty_dates

[섬김표·봉사표] 표의 날짜와 공개 여부

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| board_id | text | 필수 | duty_boards |
| date | date | 필수 |  |
| status | text | 필수 |  |
| label | text |  |  |
| skip | boolean | 필수 |  |
| published_at | timestamp with time zone |  |  |

권한 규칙: duty_dates editable (all), duty_dates readable (select)

### duty_role_candidates

[섬김표·봉사표] 역할을 맡을 수 있는 사람과 팀

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| role_id | uuid | 필수 | duty_roles |
| person_id | uuid |  | people |
| unit_id | uuid |  | units |
| label | text |  |  |
| position | integer | 필수 |  |
| is_primary | boolean | 필수 |  |
| valid_from | date | 필수 |  |
| valid_to | date |  |  |

권한 규칙: candidates editors (all), candidates readable (select)

### duty_roles

[섬김표·봉사표] 표의 역할

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| board_id | text | 필수 | duty_boards |
| name | text | 필수 |  |
| group_name | text | 필수 |  |
| day_offset | integer | 필수 |  |
| bulletin_week_offset | integer | 필수 |  |
| scheduled | boolean | 필수 |  |
| sort | integer | 필수 |  |
| valid_from | date |  |  |
| valid_to | date |  |  |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: duty_roles editable (all), duty_roles readable (select)

### feedback

[공용] 앱에서 받은 의견

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| content | text | 필수 |  |
| page_url | text |  |  |
| user_agent | text |  |  |
| app_version | text |  |  |
| user_id | uuid |  | auth.users |
| ip_hash | text |  |  |
| status | text | 필수 |  |
| tags | text[] | 필수 |  |
| admin_note | text |  |  |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: feedback admin read (select), feedback admin update (update)

### generation_runs

[섬김표·봉사표] 규칙으로 배정을 만든 실행 기록

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| rule_spec_id | uuid |  | rule_specs |
| board_id | text | 필수 | duty_boards |
| range_from | date | 필수 |  |
| range_to | date | 필수 |  |
| roster | jsonb | 필수 |  |
| calendar | jsonb | 필수 |  |
| carry_in | jsonb | 필수 |  |
| seed | text | 필수 |  |
| engine_version | text | 필수 |  |
| result | jsonb | 필수 |  |
| warnings | jsonb | 필수 |  |
| applied_change_set | uuid |  |  |
| created_by | uuid |  | auth.users |
| created_at | timestamp with time zone | 필수 |  |
| rule_document_id | uuid |  | rule_documents |
| published | boolean | 필수 |  |

권한 규칙: runs editors insert (insert), runs editors read (select), runs editors update (update)

### module_members

[공용] 기능별 역할. 권한은 이 표로 확인한다. 역할 이름은 각 메뉴의 module.ts가 정한다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| module | text | 필수 |  |
| user_id | uuid | 필수 | profiles |
| role | text | 필수 |  |
| created_by | uuid |  | profiles |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: module_members admin delete (delete), module_members admin insert (insert), module_members read (select)

### people

[공용] 교인. 이름과 직분

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| name | text | 필수 |  |
| title | text |  |  |
| active | boolean | 필수 |  |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: people editable (all), people readable (select)

### people_private

[공용] 교인 연락처와 메모. 사람·팀 편집자만 읽는다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| person_id | uuid | 필수 | people |
| phone | text |  |  |
| note | text |  |  |

권한 규칙: people_private editors (all)

### prayer_members

[기도제목] 기도제목을 올리는 청년부 사람. people과 연결하지 않는다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| name | character varying(50) | 필수 |  |
| position | prayer_position |  |  |
| team_id | uuid |  | prayer_teams |
| created_at | timestamp with time zone |  |  |
| updated_at | timestamp with time zone |  |  |

권한 규칙: prayer_members insert (insert), prayer_members readable (select)

### prayer_requests

[기도제목] 주차별 기도제목. week_start는 일요일이고, 다음 주로 넘어온 글은 series_id가 같다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| member_id | uuid | 필수 | prayer_members |
| content | text | 필수 |  |
| display_order | integer | 필수 |  |
| week_start | date | 필수 |  |
| answered_at | timestamp with time zone |  |  |
| series_id | uuid | 필수 |  |
| created_at | timestamp with time zone |  |  |
| updated_at | timestamp with time zone |  |  |

권한 규칙: prayer_requests delete (delete), prayer_requests insert (insert), prayer_requests readable (select), prayer_requests update (update)

### prayer_rollovers

[기도제목] 지난주 글을 이번 주로 가져온 기록. prayer_ensure_member_week만 쓴다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| week_start | date | 필수 |  |
| member_id | uuid | 필수 | prayer_members |
| created_at | timestamp with time zone |  |  |

권한 규칙: 없음

### prayer_teams

[기도제목] 청년부 팀. SQL로만 바꾼다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| name | character varying(50) | 필수 |  |
| display_order | integer | 필수 |  |
| created_at | timestamp with time zone |  |  |

권한 규칙: prayer_teams readable (select)

### profiles

[공용] 로그인 계정과 권한. people과 연결된다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 | auth.users |
| display_name | text | 필수 |  |
| role | app_role | 필수 |  |
| person_id | uuid |  | people |
| created_at | timestamp with time zone | 필수 |  |
| updated_at | timestamp with time zone | 필수 |  |
| rejected_person_id | uuid |  | people |
| rejected_person_peers | uuid[] | 필수 |  |
| replaced_roles | text[] | 필수 |  |

권한 규칙: profiles self or admin (select)

### roster_cron_runs

[섬김표·봉사표] 매주 자동 배정의 실행 기록

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| ran_at | timestamp with time zone | 필수 |  |
| run_date | date | 필수 |  |
| board_id | text |  | duty_boards |
| status | text | 필수 |  |
| filled | integer | 필수 |  |
| published | boolean |  |  |
| issues | integer |  |  |
| message | text |  |  |

권한 규칙: cron runs editors read (select)

### rule_assist_calls

[섬김표·봉사표] 배정 규칙 도우미의 사용량

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| user_id | uuid | 필수 | auth.users |
| board_id | text | 필수 | duty_boards |
| model | text | 필수 |  |
| input_tokens | integer | 필수 |  |
| output_tokens | integer | 필수 |  |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: rule_assist_calls editors insert (insert), rule_assist_calls own read (select)

### rule_documents

[섬김표·봉사표] 배정 규칙 문서. 고치지 않고 새 버전을 만든다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| board_id | text | 필수 | duty_boards |
| version | integer | 필수 |  |
| body | text | 필수 |  |
| created_by | uuid |  | auth.users |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: rule_documents editors insert (insert), rule_documents readable (select)

### rule_specs

[섬김표·봉사표] 이전 방식의 배정 규칙

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| board_id | text | 필수 | duty_boards |
| name | text | 필수 |  |
| version | integer | 필수 |  |
| spec | jsonb | 필수 |  |
| spec_version | integer | 필수 |  |
| engine_version | text | 필수 |  |
| valid_from | date |  |  |
| prompt | text |  |  |
| ai_summary | text |  |  |
| created_by | uuid |  | auth.users |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: rule_specs editors insert (insert), rule_specs editors read (select)

### sample_notes

[예제 메모] 새 메뉴의 본보기

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| title | text | 필수 |  |
| body | text | 필수 |  |
| created_by | uuid | 필수 | profiles |
| created_at | timestamp with time zone | 필수 |  |

권한 규칙: sample_notes insert (insert), sample_notes manager delete (delete), sample_notes read (select)

### unit_members

[공용] 부서와 팀의 기간별 소속. is_leader가 부서장이다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| unit_id | uuid | 필수 | units |
| person_id | uuid | 필수 | people |
| valid_from | date | 필수 |  |
| valid_to | date |  |  |
| is_leader | boolean | 필수 |  |

권한 규칙: unit_members editors (all)

### unit_names

[공용] 부서와 팀 이름. 기간별로 이름이 바뀐 이력을 담는다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| unit_id | uuid | 필수 | units |
| name | text | 필수 |  |
| valid_from | date | 필수 |  |

권한 규칙: unit_names editable (all), unit_names readable (select)

### units

[공용] 부서, 팀, 모임. parent_id로 상위 부서를 가리킨다

| 칸 | 형식 | 필수 | 참조 |
| --- | --- | --- | --- |
| id | uuid | 필수 |  |
| kind | text | 필수 |  |
| active_from | date |  |  |
| active_to | date |  |  |
| merged_into | uuid |  | units |
| sort | integer | 필수 |  |
| created_at | timestamp with time zone | 필수 |  |
| parent_id | uuid |  | units |

권한 규칙: units editable (all), units readable (select)

## 함수

`net` 스키마를 API에 공개하거나 일반 사용자(`anon`, `authenticated`)가 부를 수 있는 동적 SQL 함수를 만들면 웹훅 주소가 드러난다.

- `admin_change_member_role(p_user_id uuid, p_from app_role, p_to app_role, p_saved_at timestamp with time zone)` → `timestamp with time zone`
- `admin_list_members()` → `TABLE(id uuid, email text, display_name text, role app_role, person_id uuid, created_at timestamp with time zone, updated_at timestamp with time zone, last_sign_in_at timestamp with time zone)`
- `admin_set_member_person(p_user_id uuid, p_person_id uuid)` → `timestamp with time zone`
- `admin_set_member_role(p_user_id uuid, p_role app_role)` → `void`
- `admin_set_member_status(p_user_id uuid, p_from text, p_to text, p_saved_at timestamp with time zone)` → `timestamp with time zone`
- `admin_set_module_role(p_user_id uuid, p_module text, p_role text, p_on boolean, p_saved_at timestamp with time zone)` → `timestamp with time zone`
- `can_edit_items(p_items jsonb)` → `boolean`
- `editable_boards()` → `text[]`
- `feature_roles(p_user_id uuid)` → `text[]`
- `has_admin()` → `boolean`
- `has_module_role(p_module text, VARIADIC p_roles text[])` → `boolean`
- `is_admin()` → `boolean`
- `is_rejected()` → `boolean`
- `legacy_role(p_roles text[])` → `app_role`
- `notify_webhook(p_kind text, p_id uuid)` → `void`
- `prayer_ensure_member_week(p_week_start date, p_member_id uuid)` → `void`
- `publish_bulletin(p_bulletin_id uuid)` → `uuid`
- `publish_filled_dates(p_board_id text, p_dates date[], p_from date, p_to date)` → `timestamp with time zone`
- `revert_assignment_change(p_change_id bigint)` → `uuid`
- `save_assignments(p_items jsonb, p_source text, p_undo uuid, p_expected jsonb)` → `jsonb`
- `save_bulletin_draft(p_bulletin_id uuid, p_doc jsonb, p_base_revision integer)` → `integer`
- `set_assignments(p_items jsonb, p_source text, p_reason text)` → `uuid`
- `set_duty_dates_status(p_board_id text, p_dates date[], p_status text)` → `void`
- `set_my_name(p_name text)` → `void`
- `submit_feedback(p_content text, p_page_url text, p_user_agent text, p_app_version text)` → `void`
- `unit_memberships_for_name(p_name text)` → `TABLE(unit_id uuid, valid_from date, valid_to date)`
- `unit_name_at(p_unit_id uuid, p_date date)` → `text`
