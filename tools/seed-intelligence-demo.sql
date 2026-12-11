-- ClassCircle v1.29 demo seed: a few well-known official college
-- homepages as approved moderated links, so the link-out flow is
-- visible end to end. Deliberately NO fake student reviews and
-- NO fake campus-life/accommodation info: reviews must come
-- from verified enrolled students, and campus info from real
-- contributors through moderation. Every other college gets
-- labeled link-outs (College Scorecard + official-site/tour
-- searches) until a moderated link is approved.
insert into public.college_links
  (submitted_by, college_slug, college_name, kind, label, url,
   status, is_sample)
values
  (null, 'georgia-tech', 'Georgia Institute of Technology',
   'official', 'Official college site', 'https://www.gatech.edu',
   'approved', true),
  (null, 'uga', 'University of Georgia',
   'official', 'Official college site', 'https://www.uga.edu',
   'approved', true),
  (null, 'gsu', 'Georgia State University',
   'official', 'Official college site', 'https://www.gsu.edu',
   'approved', true),
  (null, 'emory', 'Emory University',
   'official', 'Official college site', 'https://www.emory.edu',
   'approved', true),
  (null, 'kennesaw-state', 'Kennesaw State University',
   'official', 'Official college site',
   'https://www.kennesaw.edu', 'approved', true),
  (null, 'georgia-southern', 'Georgia Southern University',
   'official', 'Official college site',
   'https://www.georgiasouthern.edu', 'approved', true)
on conflict (college_slug, kind, url) do nothing;
