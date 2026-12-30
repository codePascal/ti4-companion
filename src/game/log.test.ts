import { describe, expect, it } from 'vitest';
import type { TimesTable } from './clock';
import { formatDate, logFileName, logSections, logToText, type LogEntry } from './log';

// Built from local date parts, so the tests pass in every time zone.
const at = (day: number, h: number, m: number, s = 0) => new Date(2026, 11, day, h, m, s).getTime();

const log: LogEntry[] = [
  { at: at(5, 9, 4, 2), round: 1, phase: 'strategy', text: 'Start game' },
  { at: at(5, 23, 59, 59), round: 1, phase: 'strategy', text: 'Ann picked Politics' },
  { at: at(6, 0, 0, 1), round: 1, phase: 'strategy', text: 'Ben picked Trade' },
  { at: at(6, 0, 5), round: 1, phase: 'action', text: 'Ann passed' },
];

const times: TimesTable = {
  players: [
    { id: 'a', name: 'Ann', strategy: 60, action: 3600, total: 3660 },
    { id: 'b', name: 'Ben', strategy: 5, action: 0, total: 5 },
  ],
  shared: [
    { label: 'Agenda', seconds: 30 },
    { label: 'Status', seconds: 20 },
    { label: 'Other', seconds: 10 },
  ],
  total: 3725,
};

describe('log', () => {
  it('lists sections newest first, split by day, round and phase', () => {
    expect(logSections(log).map((s) => [s.date, s.round, s.phase, s.entries.map((e) => e.text)])).toEqual([
      ['2026-12-06', 1, 'action', ['Ann passed']],
      ['2026-12-06', 1, 'strategy', ['Ben picked Trade']],
      ['2026-12-05', 1, 'strategy', ['Ann picked Politics', 'Start game']],
    ]);
    expect(logSections([])).toEqual([]);
  });

  it('exports every entry, oldest first, with date, time, round and phase, then the times', () => {
    expect(logToText(log, times).split('\n')).toEqual([
      'TI4 Companion: game log',
      '',
      '2026-12-05 09:04:02  Round 1 · Strategy  Start game',
      '2026-12-05 23:59:59  Round 1 · Strategy  Ann picked Politics',
      '2026-12-06 00:00:01  Round 1 · Strategy  Ben picked Trade',
      '2026-12-06 00:05:00  Round 1 · Action  Ann passed',
      '',
      'Times',
      '',
      'Ann: 1:01:00 (strategy 0:01:00, action 1:00:00)',
      'Ben: 0:00:05 (strategy 0:00:05, action 0:00:00)',
      'Agenda: 0:00:30',
      'Status: 0:00:20',
      'Other: 0:00:10',
      'Total playing time: 1:02:05',
      '',
    ]);
  });

  it('names the file after the day the log starts', () => {
    expect(logFileName(log)).toBe(`ti4-log-${formatDate(log[0].at)}.txt`);
    expect(logFileName([])).toBe('ti4-log.txt');
  });
});
