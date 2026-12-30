import { AGENDA_STEPS, BENEDICTION_STEPS, STATUS_STEPS } from '../data/phaseSteps';
import { cardById } from '../data/strategyCards';
import { type Clock, newClock, settle } from './clock';
import type { LogEntry } from './log';
import { createGame, reducer } from './reducer';
import { currentPicker, phaseAfterStatus } from './selectors';
import type { Action, GameState } from './types';

/** Most undo steps kept; older ones are dropped. */
export const HISTORY_LIMIT = 100;

/**
 * A state next to the present, plus the label of the action between the two:
 * in `past`, the action that led from `state` to the next state; in `future`,
 * the action that leads to `state`.
 */
export interface HistoryEntry {
  state: GameState;
  label: string;
}

export interface History {
  past: HistoryEntry[];
  present: GameState | null;
  future: HistoryEntry[];
  /** Every action of this game, oldest first. Only ever added to, also by undo and redo. */
  log: LogEntry[];
  /** Time on the clock so far. Kept outside the game state, so undo and redo never take time back. */
  clock: Clock;
}

export type HistoryAction =
  | Action
  | { type: 'NEW_GAME' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  /** Does not count the time since `from`. */
  | { type: 'LEAVE_OUT_BREAK'; from: number };

/** An action with the time it was made (milliseconds since the epoch), so the reducer never reads the clock. */
export type TimedAction = HistoryAction & { at: number };

/** History without any steps. With a game, its clock runs from `at`. */
export const emptyHistory = (present: GameState | null = null, at = 0): History => ({
  past: [],
  present,
  future: [],
  log: [],
  clock: newClock(present && at),
});

/** Whether the game is paused: nothing is timed, and the game cannot be changed. */
export const isPaused = ({ present, clock }: History) => !!present && clock.since === null;

/** Log entry for something done while the game was in `state`. */
const logEntry = ({ round, phase }: GameState, at: number, text: string): LogEntry => ({ at, round, phase, text });

const nameOf = (state: GameState, id: string | null | undefined) =>
  state.players.find((p) => p.id === id)?.name ?? 'nobody';

/** Short description of what `action` does to `state`, shown on the undo/redo buttons and in the log. */
export function describeAction(state: GameState, action: Action): string {
  switch (action.type) {
    case 'START_GAME':
      return 'Start game';
    case 'PICK_CARD':
      return `${currentPicker(state)?.name ?? '?'} picked ${cardById(state.edition, action.cardId).name}`;
    case 'SET_ZERO_TOKEN':
      return `0 token to ${nameOf(state, action.playerId)}`;
    case 'START_ACTION_PHASE':
      return 'Start action phase';
    case 'TOGGLE_CARD_USED':
      return `${cardById(state.edition, action.cardId).name} marked ${state.used.includes(action.cardId) ? 'unused' : 'used'}`;
    case 'ADVANCE':
      return `End of ${nameOf(state, state.actionTurnId)}'s turn`;
    case 'PASS':
      return `${nameOf(state, state.actionTurnId)} passed`;
    case 'SET_SPEAKER':
      return `${nameOf(state, action.playerId)} became speaker`;
    case 'DISMISS_SPEAKER_PROMPT':
      return 'Kept the speaker';
    case 'SET_TYRANT':
      return `${nameOf(state, action.playerId)} became tyrant`;
    case 'DISMISS_TYRANT_PROMPT':
      return state.tyrantId ? 'Kept the tyrant' : 'No tyrant chosen';
    case 'TOGGLE_CUSTODIANS':
      return state.custodiansRemoved ? 'Custodians put back' : 'Custodians removed';
    case 'TOGGLE_STEP': {
      const step = [...STATUS_STEPS, ...AGENDA_STEPS, ...BENEDICTION_STEPS].find((s) => s.id === action.stepId);
      return `${state.checklist.includes(action.stepId) ? 'Unchecked' : 'Checked'} "${step?.title ?? action.stepId}"`;
    }
    case 'END_STATUS': {
      const phase = phaseAfterStatus(state);
      return phase ? `Start ${phase} phase` : `Start round ${state.round + 1}`;
    }
    case 'END_AGENDA':
      return `Start round ${state.round + 1}`;
  }
}

export function historyReducer(history: History, action: TimedAction): History {
  if (isPaused(history) && !['RESUME', 'NEW_GAME', 'START_GAME'].includes(action.type)) return history;
  switch (action.type) {
    case 'NEW_GAME':
      return emptyHistory();

    // A new game starts with a clean history: there is no undo back into setup.
    case 'START_GAME': {
      const game = createGame(action.payload);
      return { ...emptyHistory(game, action.at), log: [logEntry(game, action.at, describeAction(game, action))] };
    }

    // Pausing is not an undo step, and the redo steps are kept.
    case 'PAUSE': {
      const { present, log, clock } = history;
      if (!present) return history;
      return {
        ...history,
        log: [...log, logEntry(present, action.at, 'Paused')],
        clock: { ...settle(clock, present, action.at), since: null },
      };
    }

    case 'RESUME': {
      const { present, log, clock } = history;
      if (!present || !isPaused(history)) return history;
      return { ...history, log: [...log, logEntry(present, action.at, 'Resumed')], clock: { ...clock, since: action.at } };
    }

    case 'LEAVE_OUT_BREAK': {
      const { present, clock } = history;
      if (!present) return history;
      return { ...history, clock: { ...settle(clock, present, action.from), since: action.at } };
    }

    case 'UNDO': {
      const prev = history.past.at(-1);
      if (!prev || !history.present) return history;
      return {
        past: history.past.slice(0, -1),
        present: prev.state,
        future: [{ state: history.present, label: prev.label }, ...history.future],
        log: [...history.log, logEntry(history.present, action.at, `Undo: ${prev.label}`)],
        clock: settle(history.clock, history.present, action.at),
      };
    }

    case 'REDO': {
      const [next, ...rest] = history.future;
      if (!next || !history.present) return history;
      return {
        past: [...history.past, { state: history.present, label: next.label }].slice(-HISTORY_LIMIT),
        present: next.state,
        future: rest,
        log: [...history.log, logEntry(history.present, action.at, `Redo: ${next.label}`)],
        clock: settle(history.clock, history.present, action.at),
      };
    }

    default: {
      const present = history.present;
      if (!present) return history;
      const next = reducer(present, action);
      // Actions the reducer ignored leave no undo step or log entry, and keep the redo steps.
      if (next === present) return history;
      const label = describeAction(present, action);
      return {
        past: [...history.past, { state: present, label }].slice(-HISTORY_LIMIT),
        present: next,
        future: [],
        log: [...history.log, logEntry(present, action.at, label)],
        // The time until now counts for the player or phase before the action.
        clock: settle(history.clock, present, action.at),
      };
    }
  }
}
