import { describe, expect, it } from 'vitest';
import { BREAK_LIMIT, breakSince, type Clock, formatDuration, newClock, settle, timesTable } from './clock';
import { createGame, reducer } from './reducer';
import type { Action, GameState } from './types';

const game = (edition: GameState['edition'] = 'pok') =>
  createGame({
    edition,
    players: ['Ann', 'Ben', 'Cid', 'Dee', 'Eve'].map((name) => ({ id: name, name, factionId: name, colorId: name })),
    speakerId: 'Ben',
    custodiansRemoved: true,
  });
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);
const pick = (cardId: number): Action => ({ type: 'PICK_CARD', cardId });
const picked = () => run(game(), ...[8, 7, 6, 5, 4].map(pick));

/** What five seconds in `state` are added to. */
const counted = (state: GameState) => settle(newClock(1000), state, 6000).times;
const none = newClock(null).times;

describe('settle', () => {
  it('counts the strategy phase for the player who is picking', () => {
    expect(counted(game())).toEqual({ ...none, players: { Ben: { strategy: 5000, action: 0 } } });
    expect(counted(run(game(), pick(8)))).toEqual({ ...none, players: { Cid: { strategy: 5000, action: 0 } } });
  });

  it('counts the time after the last pick as other', () => {
    expect(counted(picked())).toEqual({ ...none, other: 5000 });
  });

  it('counts the action phase for the player on the clock', () => {
    const state = run(picked(), { type: 'START_ACTION_PHASE' });
    // Ann has the lowest card.
    expect(counted(state)).toEqual({ ...none, players: { Ann: { strategy: 0, action: 5000 } } });
    expect(counted(run(state, { type: 'ADVANCE' }))).toEqual({ ...none, players: { Eve: { strategy: 0, action: 5000 } } });
  });

  it.each(['status', 'agenda', 'benediction'] as const)('counts the %s phase for no player', (phase) => {
    expect(counted({ ...game(), phase })).toEqual({ ...none, [phase]: 5000 });
  });

  it('adds up, and continues from the given time', () => {
    const clock = settle(settle(newClock(0), game(), 1500), game(), 4000);
    expect(clock).toEqual({ times: { ...none, players: { Ben: { strategy: 4000, action: 0 } } }, since: 4000 });
  });

  it('counts nothing when the device clock was set back, and goes on from the new time', () => {
    const clock = settle(settle(newClock(9000), game(), 2000), game(), 3000);
    expect(clock).toEqual({ times: { ...none, players: { Ben: { strategy: 1000, action: 0 } } }, since: 3000 });
  });

  it('leaves a stopped clock alone', () => {
    const clock = newClock(null);
    expect(settle(clock, game(), 5000)).toBe(clock);
  });
});

describe('breakSince', () => {
  it('finds only breaks longer than the limit', () => {
    expect(breakSince(newClock(0), 5000, 5000 + BREAK_LIMIT)).toBeNull();
    expect(breakSince(newClock(0), 5000, 5001 + BREAK_LIMIT)).toBe(5000);
  });

  it('starts from the last change when that is later or nothing else is known', () => {
    expect(breakSince(newClock(7000), 5000, 7001 + BREAK_LIMIT)).toBe(7000);
    expect(breakSince(newClock(7000), null, 7001 + BREAK_LIMIT)).toBe(7000);
  });

  it('finds none while the clock is stopped or the device clock was set back', () => {
    expect(breakSince(newClock(null), 0, 10 * BREAK_LIMIT)).toBeNull();
    expect(breakSince(newClock(0), 5 * BREAK_LIMIT, BREAK_LIMIT)).toBeNull();
  });
});

describe('timesTable', () => {
  const clock: Clock = {
    times: { players: { Ann: { strategy: 1900, action: 2900 }, Cid: { strategy: 0, action: 60_999 } }, status: 3999, agenda: 4999, benediction: 0, other: 999 },
    since: 0,
  };

  it('lists every player in seating order and includes the time still running', () => {
    const table = timesTable(clock, game(), 10_000);
    expect(table.players).toEqual([
      { id: 'Ann', name: 'Ann', strategy: 1, action: 2, total: 3 },
      { id: 'Ben', name: 'Ben', strategy: 10, action: 0, total: 10 },
      { id: 'Cid', name: 'Cid', strategy: 0, action: 60, total: 60 },
      { id: 'Dee', name: 'Dee', strategy: 0, action: 0, total: 0 },
      { id: 'Eve', name: 'Eve', strategy: 0, action: 0, total: 0 },
    ]);
    expect(table.shared).toEqual([
      { label: 'Agenda', seconds: 4 },
      { label: 'Status', seconds: 3 },
      { label: 'Other', seconds: 0 },
    ]);
  });

  it('shows times that add up to the total', () => {
    const { players, shared, total } = timesTable(clock, game(), 1234);
    const all = [...players.flatMap((p) => [p.strategy, p.action]), ...shared.map((s) => s.seconds)];
    expect(all.reduce((a, b) => a + b, 0)).toBe(total);
  });

  it("shows the benediction phase instead of the agenda phase in Twilight's Fall", () => {
    const tf: Clock = { ...clock, times: { ...clock.times, agenda: 0, benediction: 7000 } };
    expect(timesTable(tf, game('tf'), 0).shared[0]).toEqual({ label: 'Benediction', seconds: 7 });
  });
});

it('formats durations', () => {
  expect([0, 59, 60, 3599, 3600, 45_296].map(formatDuration)).toEqual(['0:00:00', '0:00:59', '0:01:00', '0:59:59', '1:00:00', '12:34:56']);
});
