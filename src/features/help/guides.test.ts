import { expect, it } from 'vitest';
import { guideBySlug, guidePath, loadGuideSource } from './guides';

it.each(['../secret', '%2e%2e%2fsecret', 'dancers/extra', 'README', '', undefined])(
  'rejects unknown guide %s',
  (slug) => {
    expect(guideBySlug(slug)).toBeUndefined();
  }
);
it('loads the shared source as user-facing content with product links', async () => {
  expect(guideBySlug('schools')?.audience).toBe('School owners and managers');
  const source = await loadGuideSource('dancers');
  expect(source).toContain('[listing access](/help/listing-access)');
  expect(source).not.toMatch(/^# /m);
  expect(source).not.toContain('improvements.md');
  // The guide keeps its own verification note and "unverified" caveat: only the
  // internal implementation-status pointer is removed.
  expect(source).toContain('Last checked');
  const artists = await loadGuideSource('artists');
  expect(artists).toContain('remain unverified');
  expect(artists).not.toContain('improvements.md');
  expect(guidePath('schools', 'maintain-the-weekly-timetable')).toBe(
    '/help/schools#maintain-the-weekly-timetable'
  );
});
