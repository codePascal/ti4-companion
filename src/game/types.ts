import type { EditionId } from '../data/editions';

export type Phase = 'strategy' | 'action' | 'status' | 'agenda' | 'benediction';

export interface Player {
  id: string;
  name: string;
  factionId: string;
  colorId: string;
}

export interface Pick {
  playerId: string;
  cardId: number;
}

export interface GameState {
  edition: EditionId;
  round: number;
  phase: Phase;
  /** Players in clockwise seating order. */
  players: Player[];
  speakerId: string;
  custodiansRemoved: boolean;
  /** Holder of the "0" initiative token this round, if any. */
  zeroTokenHolderId: string | null;
  /** Trade goods lying on each unpicked strategy card, by card id. */
  tradeGoods: Record<number, number>;
  /** Strategy card picks of the current round, in pick order. */
  picks: Pick[];
  /** Player whose turn it is during the action phase. */
  actionTurnId: string | null;
  /** Strategy cards whose strategic action was used this round. */
  used: number[];
  /** Players who passed this action phase. */
  passed: string[];
  /** Completed checklist step ids of the current status, agenda or benediction phase. */
  checklist: string[];
  /** Politics or Tyrannus was just used: the new speaker should be chosen. */
  speakerPrompt: boolean;
  /** Twilight's Fall: player who leads the benediction phase. Missing in saves before version 4. */
  tyrantId?: string | null;
  /** Tyrannus was just used: the new tyrant should be chosen, after the speaker. Missing in saves before version 4. */
  tyrantPrompt?: boolean;
}

export interface StartGamePayload {
  edition: EditionId;
  players: Player[];
  speakerId: string;
  custodiansRemoved: boolean;
}

export type Action =
  | { type: 'START_GAME'; payload: StartGamePayload }
  | { type: 'PICK_CARD'; cardId: number }
  | { type: 'SET_ZERO_TOKEN'; playerId: string | null }
  | { type: 'START_ACTION_PHASE' }
  | { type: 'TOGGLE_CARD_USED'; cardId: number }
  | { type: 'ADVANCE' }
  | { type: 'PASS' }
  | { type: 'SET_SPEAKER'; playerId: string }
  | { type: 'DISMISS_SPEAKER_PROMPT' }
  | { type: 'SET_TYRANT'; playerId: string }
  | { type: 'DISMISS_TYRANT_PROMPT' }
  | { type: 'TOGGLE_CUSTODIANS' }
  | { type: 'TOGGLE_STEP'; stepId: string }
  | { type: 'END_STATUS' }
  /** Ends the agenda or benediction phase. */
  | { type: 'END_AGENDA' };
