-- 20270102140000_feature_roles.sql을 적용하기 전과 후에 계정마다 할 수 있는 일을 비교한다.
-- 적용 전의 by_account와 적용 후의 by_roles가 같아야 하고, 적용 후에는 changed가 모두 false여야 한다.
-- 적용 전에는 기능별 역할이 없어 편집자와 관리자의 changed가 true다.
begin transaction read only;

with accounts as (
  select
    left(md5(p.id::text), 8) as account,
    p.role::text as role,
    case p.role::text
      when 'admin' then array['accounts:admin', 'bulletin:editor', 'people:editor', 'serving:editor', 'volunteer:editor']
      when 'editor' then array['bulletin:editor', 'people:editor', 'serving:editor', 'volunteer:editor']
      else '{}'
    end as by_account,
    case
      when p.role::text in ('pending', 'rejected') then '{}'
      else array(
        select m.module || ':' || m.role from public.module_members m
        where m.user_id = p.id
          and (m.module, m.role) in (
            ('serving', 'editor'), ('volunteer', 'editor'), ('people', 'editor'), ('bulletin', 'editor'), ('accounts', 'admin')
          )
        order by 1
      )
    end as by_roles
  from public.profiles p
)
select account, role, by_account, by_roles, by_account <> by_roles as changed from accounts
union all
select
  '합계 ' || count(*),
  null,
  array['관리자 ' || count(*) filter (where 'accounts:admin' = any (by_account)), '편집자 이상 ' || count(*) filter (where cardinality(by_account) > 0)],
  array['관리자 ' || count(*) filter (where 'accounts:admin' = any (by_roles)), '편집자 이상 ' || count(*) filter (where cardinality(by_roles) > 0)],
  coalesce(bool_or(by_account <> by_roles), false)
from accounts
order by 1;

rollback;
