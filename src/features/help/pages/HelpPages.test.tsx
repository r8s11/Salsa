import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { Providers } from '../../../app/providers';
import App from '../../../app/App';

vi.mock('../../../lib/supabase', () => ({
  supabase: {auth:{getSession:vi.fn().mockResolvedValue({data:{session:null}}),onAuthStateChange:vi.fn(()=>({data:{subscription:{unsubscribe:vi.fn()}}}))}},
  supabaseAuthStorageKey:'sb-salsa-test-auth-token',
}));
const scroll = vi.fn();
beforeEach(()=>{ scroll.mockClear(); Element.prototype.scrollIntoView = scroll; });
function open(path:string) {
  window.history.replaceState({},'',path);
  render(<Providers><App /></Providers>);
}
it('offers all audience guides publicly', async()=>{
  open('/help');
  const roles = within(await screen.findByRole('navigation',{name:'Guides by role'}));
  expect(screen.getByRole('main')).toContainElement(roles.getByRole('heading',{name:'Guides by role'}));
  expect(roles.getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual([
    '/help/dancers', '/help/djs', '/help/venues', '/help/organizers',
    '/help/artists', '/help/schools', '/help/listing-access', '/help/primera-noche',
    '/help/affordable-dance', '/help/dancing-alone', '/help/on1-on2',
    '/help/salsa-social-etiquette', '/help/dance-shoes', '/help/dance-vocabulary',
    '/help/listing-methodology', '/help/metro-scene-snapshot', '/help/recurring-nights',
    '/help/venue-floor-guide', '/help/dance-calendar-formats', '/help/salsa-music-listening-guide',
    '/help/congress-planning-guide',
  ]);
});
it('marks the Spanish quickstart content as Spanish', async()=>{
  open('/help/primera-noche');
  const heading = await screen.findByRole('heading',{level:2,name:'Elige tu ciudad'});
  expect(heading.closest('[lang]')).toHaveAttribute('lang','es');
  expect(screen.getByRole('heading',{level:1})).toHaveAttribute('lang','es');
  expect(screen.getByRole('link',{name:'Your first night'})).toHaveAttribute('href','/help/dancers#your-first-night');
});
it('answers first-night beginner questions without an account', async()=>{
  open('/help/dancers#your-first-night');
  await screen.findByRole('heading',{level:2,name:'Your first night'});
  expect(screen.getByText(/Choose what to wear/i)).toBeInTheDocument();
  expect(screen.getByText(/Come alone or with a partner/i)).toBeInTheDocument();
  expect(screen.getByText(/Ask someone to dance/i)).toBeInTheDocument();
  expect(screen.getByText(/Leave politely/i)).toBeInTheDocument();
});
it('loads a guide, metadata, contents and a deep heading anchor', async()=>{
  open('/help/schools#maintain-the-weekly-timetable');
  await screen.findByRole('heading',{level:2,name:'Maintain the weekly timetable'});
  const title = screen.getByRole('heading',{level:1,name:'School owners and managers'});
  expect(screen.getByRole('main')).toContainElement(title);
  expect(document.title).toContain('School owners and managers');
  expect(within(screen.getByRole('navigation',{name:'On this page'})).getByRole('link',{name:'Maintain the weekly timetable'})).toHaveAttribute('href','#maintain-the-weekly-timetable');
  expect(scroll).toHaveBeenCalledTimes(1);
  // Keyboard users continue from the linked section, not the top of the page.
  expect(screen.getByRole('heading',{level:2,name:'Maintain the weekly timetable'})).toHaveFocus();
});
it('leads the help index with tasks that point at guide sections, before the role guides', async()=>{
  open('/help');
  const tasks = await screen.findByRole('heading',{level:2,name:'Start with a task'});
  const roles = screen.getByRole('heading',{level:2,name:'Guides by role'});
  expect(tasks.compareDocumentPosition(roles) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole('link',{name:'guide for your role'})).toHaveAttribute('href',`#${roles.id}`);
  for (const [name,href] of [['Submit a claim','/help/listing-access#submit-a-claim'],['post a single event','/help/dancers#suggest-an-event'],['import several flyers at once','/help/organizers#import-flyers'],['your first job as a school manager','/help/schools#your-first-job']]) {
    expect(screen.getByRole('link',{name})).toHaveAttribute('href',href);
  }
});
it.each(['/help/nope','/help/%2e%2e%2fsecret','/help/dancers/extra'])('rejects malformed guide route %s',async path=>{
  open(path);
  expect(await screen.findByRole('heading',{name:'Page Not Found'})).toBeInTheDocument();
});

it('offers Help recovery for unknown guide slugs', async()=>{
  open('/help/nope');
  expect(await screen.findByRole('link',{name:'All guides'})).toHaveAttribute('href','/help');
});

it('labels listing permission results by task and role', async()=>{
  open('/help/listing-access');
  const matrix = within(await screen.findByRole('region',{name:'Understand listing permissions table'}));
  expect(matrix.getByRole('rowheader',{name:'View the listing workspace and its overview'})).toHaveAttribute('scope','row');
  expect(matrix.getByRole('columnheader',{name:'Manager'})).toHaveAttribute('scope','col');
});
