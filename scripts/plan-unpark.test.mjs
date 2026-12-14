import { describe, expect, it } from 'vitest';
import {
  appendBacklogRecord,
  backlogRecordText,
  needsIds,
  parkedIds,
  trackerRowToTodo,
  trackerRows,
  unparkPlan,
} from './plan-unpark.mjs';

const BACKLOG = [
  'version: 1',
  'tasks:',
  '  - id: 1',
  '    title: "One"',
  '    stage: "S"',
  '    status: "todo"',
  '    source: "phases.md"',
  '    playbook: "sessions/001-one.md"',
  '    needs: []',
  '',
].join('\n');

const TRACKER = [
  '| 1 | Stage A | [One](sessions/001-one.md) | — | todo |  |  |',
  '| 7 | Parked (current plan) | [Seven](sessions/007-seven.md) | — | parked |  |  |',
  '| 8 | Group | [Eight](sessions/008-eight.md) | — | parked |  |  |',
  '| 9 | Group | no link here | — | parked |  |  |',
].join('\n');

describe('tracker rows', () => {
  it('reads the status from the last status cell, not from the group', () => {
    const rows = trackerRows(TRACKER);
    expect(rows.get(7)).toMatchObject({
      status: 'parked',
      title: 'Seven',
      playbook: 'sessions/007-seven.md',
    });
    expect(rows.get(1)).toMatchObject({ status: 'todo', title: 'One' });
    expect(rows.get(9)).toMatchObject({ status: 'parked', playbook: '' });
  });

  it('lists every parked id in order', () => {
    expect(parkedIds(TRACKER)).toEqual([7, 8, 9]);
  });

  it('changes the status cell and nothing else', () => {
    const result = trackerRowToTodo(TRACKER, 7);
    expect(result.ok).toBe(true);
    const lines = result.text.split('\n');
    expect(lines[1]).toBe('| 7 | Parked (current plan) | [Seven](sessions/007-seven.md) | — | todo |  |  |');
    expect(lines[0]).toBe('| 1 | Stage A | [One](sessions/001-one.md) | — | todo |  |  |');
    expect(trackerRowToTodo(TRACKER, 1)).toMatchObject({ ok: true, changed: false });
    expect(trackerRowToTodo(TRACKER, 404)).toMatchObject({ ok: false });
  });
});

describe('needs and the group cell', () => {
  it('reads needs ids from text, a range or a dash', () => {
    expect(needsIds('—')).toEqual([]);
    expect(needsIds('176, 182, 177, 185')).toEqual([176, 177, 182, 185]);
    expect(needsIds('175–193')).toEqual([175, 193]);
    expect(needsIds('see file')).toEqual([]);
  });

  it('renames a group cell that is itself a status word', () => {
    const text = '| 5 | Parked | [Five](sessions/005-five.md) | — | parked |  |  |';
    expect(trackerRowToTodo(text, 5).text)
      .toBe('| 5 | Unparked | [Five](sessions/005-five.md) | — | todo |  |  |');
    const grouped = '| 7 | Parked (current plan) | [Seven](sessions/007-seven.md) | — | parked |  |  |';
    expect(trackerRowToTodo(grouped, 7).text)
      .toBe('| 7 | Parked (current plan) | [Seven](sessions/007-seven.md) | — | todo |  |  |');
  });
});

describe('backlog records', () => {
  it('writes the needs ids into the record', () => {
    const record = backlogRecordText({ id: 7, title: 'Seven', playbook: 'x', needs: [8, 3] });
    expect(record).toContain('    needs: [3, 8]');
  });
  it('writes a record that the backlog parser reads back', () => {
    const record = backlogRecordText({ id: 7, title: 'Seven "quoted"', playbook: 'sessions/007-seven.md' });
    expect(record).toContain('  - id: 7');
    expect(record).toContain('    title: "Seven \\"quoted\\""');
    expect(record).toContain('    status: "todo"');
    expect(record).toContain('    needs: []');
    const text = appendBacklogRecord(BACKLOG, record);
    expect(text.trimEnd().endsWith('needs: []')).toBe(true);
  });
});

describe('unpark plan', () => {
  const needsInPlaybook = () => '**Needs:** —\n\nbody';

  it('adds the missing record and flips the tracker row', () => {
    const planned = unparkPlan({
      backlogText: BACKLOG,
      trackerText: TRACKER,
      ids: [7],
      readPlaybook: needsInPlaybook,
    });
    expect(planned.ok).toBe(true);
    expect(planned.changed).toBe(true);
    expect(planned.details[0]).toMatchObject({ id: 7, before: 'parked', addedRecord: true });
    expect(planned.backlog).toContain('  - id: 7');
    expect(planned.backlog).toContain('sessions/007-seven.md');
    expect(planned.tracker.split('\n')[1]).toContain('| todo |');
  });

  it('reuses an existing record instead of adding a second one', () => {
    const planned = unparkPlan({ backlogText: BACKLOG, trackerText: TRACKER, ids: [1] });
    expect(planned.ok).toBe(true);
    expect(planned.details[0]).toMatchObject({ id: 1, addedRecord: false, statusChanged: false });
    expect(planned.changed).toBe(false);
  });

  it('refuses a row with no playbook link, or skips it when asked', () => {
    expect(unparkPlan({ backlogText: BACKLOG, trackerText: TRACKER, ids: [9] }))
      .toMatchObject({ ok: false });
    const skipped = unparkPlan({
      backlogText: BACKLOG,
      trackerText: TRACKER,
      ids: [9, 7],
      allowSkip: true,
      readPlaybook: needsInPlaybook,
    });
    expect(skipped.ok).toBe(true);
    expect(skipped.skipped).toEqual([{ id: 9, reason: 'no playbook link in phases.md' }]);
    expect(skipped.details.map((detail) => detail.id)).toEqual([7]);
  });

  it('skips a row whose playbook has no Needs line', () => {
    const tracker = '| 7 | Group | [Seven](sessions/007-seven.md) | see file | parked |  |  |';
    expect(unparkPlan({
      backlogText: BACKLOG, trackerText: tracker, ids: [7], readPlaybook: () => 'body only',
    })).toMatchObject({ ok: false });
    const skipped = unparkPlan({
      backlogText: BACKLOG,
      trackerText: tracker,
      ids: [7],
      allowSkip: true,
      readPlaybook: () => 'body only',
    });
    expect(skipped.skipped).toEqual([{ id: 7, reason: 'playbook has no **Needs:** line' }]);
    expect(skipped.details).toEqual([]);
  });

  it('takes the needs from the playbook and mirrors them in the tracker cell', () => {
    const tracker = '| 7 | Group | [Seven](sessions/007-seven.md) | 6 | parked |  |  |';
    const planned = unparkPlan({
      backlogText: BACKLOG,
      trackerText: tracker,
      ids: [7],
      readPlaybook: () => '**Needs:** 3, 5\n',
    });
    expect(planned.ok).toBe(true);
    expect(planned.backlog).toContain('    needs: [3, 5]');
    expect(planned.tracker).toBe('| 7 | Group | [Seven](sessions/007-seven.md) | 3, 5 | todo |  |  |');
  });

  it('refuses an unknown id', () => {
    expect(unparkPlan({ backlogText: BACKLOG, trackerText: TRACKER, ids: [404] }))
      .toMatchObject({ ok: false });
  });
});
