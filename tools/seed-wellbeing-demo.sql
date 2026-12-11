-- ClassCircle v1.28 demo seed: ONE labeled sample peer-support
-- circle with one sample pseudonym post, so the flow is visible
-- end to end. Deliberately NO fake mood/journal/sleep data and
-- NO fake campus counseling listing: private health logs are
-- never seeded, and a counseling directory must only carry
-- real, moderated services. National crisis resources are
-- curated constants in logic.js (988, Crisis Text Line, SAMHSA).
insert into public.wellbeing_circles
  (slug, name, college, description, is_sample)
values
  ('sample-exam-season-support', 'Exam-season support (sample)',
   null,
   'Sample circle — real peer circles appear here as students ' ||
   'create them. Kind rules, pseudonyms, moderation built in.',
   true)
on conflict (slug) do nothing;

insert into public.wellbeing_posts
  (circle_id, author_id, pseudonym, body, is_sample)
select c.id, null, 'Sample student',
  'Sample post: exam week felt heavy, so I planned two short ' ||
  'study blocks, a real break, and an early night. Small plan, ' ||
  'kinder day. Real students post here under a pseudonym.',
  true
from public.wellbeing_circles c
where c.slug = 'sample-exam-season-support'
  and not exists (
    select 1 from public.wellbeing_posts p
    where p.circle_id = c.id and p.is_sample);
