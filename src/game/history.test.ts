import { describe, expect, it } from 'vitest';
import { emptyHistory, HISTORY_LIMIT, historyReducer, type History, type HistoryAction } from './history';
import { createGame } from './reducer';
import { currentPicker } from './selectors';
import type { StartGamePayload } from './types';

const payload: StartGamePayload = {
  edition: 'pok',
  players: ['Ann', 'Ben', 'Cid', 'Dee', 'Eve'].map((name, i) => ({ id: `p${i + 1}`, name, factionId: `f${i}`, colorId: `c${i}` })),
  speakerId: 'p1',
  custodiansRemoved: false,
};

/** Runs the actions one second apart, continuing from the last log entry. */
const run = (h: History, ...actions: HistoryAction[]) =>
  actions.reduce<History>((acc, action) => historyReducer(acc, { ...action, at: (acc.log.at(-1)?.at ?? 0) + 1000 }), h);
const started = () => run(emptyHistory(), { type: 'START_GAME', payload });

describe('undo/redo history', () => {
  it('starts a game with an empty history', () => {
    const h = started();
    expect(h.present).toEqual(createGame(payload));
    expect(h.past).toEqual([]);
    expect(h.future).toEqual([]);
  });

  it('undo restores the previous state, including trade goods taken from a card', () => {
    let h = started();
    // Round 1: nobody picks 6, so it gets a trade good.
    h = run(h, ...[1, 2, 3, 4, 5].map((cardId) => ({ type: 'PICK_CARD', cardId }) as const), { type: 'START_ACTION_PHASE' });
    expect(h.present!.tradeGoods[6]).toBe(1);
    // Fast-forward to round 2 through the reducer, then pick card 6 and undo it.
    for (const id of ['p1', 'p2', 'p3', 'p4', 'p5']) {
      const card = h.present!.picks.find((p) => p.playerId === id)!.cardId;
      h = run(h, { type: 'TOGGLE_CARD_USED', cardId: card }, { type: 'DISMISS_SPEAKER_PROMPT' }, { type: 'PASS' });
    }
    h = run(h, { type: 'END_STATUS' }, { type: 'PICK_CARD', cardId: 6 });
    expect(h.present!.tradeGoods[6]).toBe(0);
    h = run(h, { type: 'UNDO' });
    expect(h.present!.tradeGoods[6]).toBe(1);
    expect(h.present!.picks).toEqual([]);
  });

  it('labels steps and moves them between undo and redo', () => {
    let h = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'PICK_CARD', cardId: 8 });
    expect(h.past.map((e) => e.label)).toEqual(['Ann picked Politics', 'Ben picked Imperial']);
    h = run(h, { type: 'UNDO' });
    expect(currentPicker(h.present!)?.name).toBe('Ben');
    expect(h.past.at(-1)?.label).toBe('Ann picked Politics');
    expect(h.future[0].label).toBe('Ben picked Imperial');
    h = run(h, { type: 'REDO' });
    expect(h.present!.picks.map((p) => p.cardId)).toEqual([3, 8]);
    expect(h.future).toEqual([]);
    expect(h.past.at(-1)?.label).toBe('Ben picked Imperial');
  });

  it('a new action after undo clears the redo steps', () => {
    const h = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'UNDO' }, { type: 'PICK_CARD', cardId: 4 });
    expect(h.future).toEqual([]);
    expect(h.present!.picks).toEqual([{ playerId: 'p1', cardId: 4 }]);
  });

  it('ignored actions add no undo step and keep redo', () => {
    const base = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'UNDO' });
    // PASS is meaningless in the strategy phase, so the reducer returns the same state.
    const h = run(base, { type: 'PASS' });
    expect(h).toBe(base);
  });

  it('undo and redo at the ends of the history do nothing', () => {
    const h = started();
    expect(run(h, { type: 'UNDO' })).toBe(h);
    expect(run(h, { type: 'REDO' })).toBe(h);
  });

  it(`keeps at most ${HISTORY_LIMIT} undo steps`, () => {
    let h = started();
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = run(h, { type: 'TOGGLE_CUSTODIANS' });
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });

  it('new game clears everything', () => {
    const h = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'NEW_GAME' });
    expect(h).toEqual(emptyHistory());
  });
});

describe('log', () => {
  const texts = (h: History) => h.log.map((e) => e.text);

  it('starts with the start of the game', () => {
    expect(started().log).toEqual([{ at: 1000, round: 1, phase: 'strategy', text: 'Start game' }]);
  });

  it('adds an entry for every action, undo and redo, and never removes one', () => {
    const h = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'UNDO' }, { type: 'REDO' }, { type: 'UNDO' }, { type: 'PICK_CARD', cardId: 5 });
    expect(texts(h)).toEqual([
      'Start game',
      'Ann picked Politics',
      'Undo: Ann picked Politics',
      'Redo: Ann picked Politics',
      'Undo: Ann picked Politics',
      'Ann picked Trade',
    ]);
    expect(h.log.map((e) => e.at)).toEqual([1000, 2000, 3000, 4000, 5000, 6000]);
  });

  it('records the round and phase the action was made in', () => {
    const h = run(
      started(),
      ...[1, 2, 3, 4, 5].map((cardId) => ({ type: 'PICK_CARD', cardId }) as const),
      { type: 'START_ACTION_PHASE' },
      { type: 'ADVANCE' },
      { type: 'UNDO' },
      { type: 'UNDO' },
    );
    expect(h.log.slice(-4).map((e) => [e.phase, e.text])).toEqual([
      ['strategy', 'Start action phase'],
      ['action', "End of Ann's turn"],
      ['action', "Undo: End of Ann's turn"],
      ['action', 'Undo: Start action phase'],
    ]);
  });

  it('does not log actions that change nothing', () => {
    const h = started();
    // Not possible in this phase, nothing to undo or redo, and a speaker dialog closed without a change.
    const ignored: HistoryAction[] = [
      { type: 'PASS' },
      { type: 'UNDO' },
      { type: 'REDO' },
      { type: 'DISMISS_SPEAKER_PROMPT' },
      { type: 'SET_SPEAKER', playerId: 'p1' },
    ];
    expect(run(h, ...ignored)).toBe(h);
  });

  it('keeps more entries than there are undo steps', () => {
    let h = started();
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = run(h, { type: 'TOGGLE_CUSTODIANS' });
    expect(h.log).toHaveLength(HISTORY_LIMIT + 21);
  });
});
