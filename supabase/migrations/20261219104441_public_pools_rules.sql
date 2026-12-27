create policy "candidates readable" on public.duty_role_candidates for select to anon, authenticated using (true);
create policy "rule_documents readable" on public.rule_documents for select to anon, authenticated using (true);
drop policy "rule_documents editors read" on public.rule_documents;
