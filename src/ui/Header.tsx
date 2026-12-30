import { PHASE_NAMES } from '../game/log';
import { isTwilightsFall, phaseAfterStatus } from '../game/selectors';
import type { Phase } from '../game/types';
import { type PhaseProps, playerById } from './util';

interface Props extends PhaseProps {
  /** Label of the step undo would revert, if any. */
  undoLabel?: string;
  /** Label of the step redo would re-apply, if any. */
  redoLabel?: string;
  onUndo: () => void;
  onRedo: () => void;
  /** Whether the log is shown instead of the game. */
  showLog: boolean;
  onToggleLog: () => void;
  onPause: () => void;
  onChangeSpeaker: () => void;
  onChangeTyrant: () => void;
  onNewGame: () => void;
}

export function Header({
  state,
  dispatch,
  undoLabel,
  redoLabel,
  onUndo,
  onRedo,
  showLog,
  onToggleLog,
  onPause,
  onChangeSpeaker,
  onChangeTyrant,
  onNewGame,
}: Props) {
  const speaker = playerById(state, state.speakerId);
  const twilightsFall = isTwilightsFall(state);
  const lastPhase = twilightsFall ? 'benediction' : 'agenda';
  const phases: Phase[] = ['strategy', 'action', 'status', lastPhase];
  const lastSkipped = phaseAfterStatus(state) === null;
  const skippedTitle = twilightsFall ? 'Skipped until there is a tyrant' : 'Skipped until custodians are removed from Mecatol Rex';
  return (
    <header class="header">
      <div class="round">
        <span class="label">Round</span>
        <span class="round-number">{state.round}</span>
      </div>
      <ol class="phases" aria-label="Phases">
        {phases.map((p) => (
          <li
            key={p}
            class={[
              'phase',
              state.phase === p && 'current',
              p === lastPhase && lastSkipped && 'skipped',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-current={state.phase === p ? 'step' : undefined}
            title={p === lastPhase && lastSkipped ? skippedTitle : undefined}
          >
            {PHASE_NAMES[p]}
          </li>
        ))}
      </ol>
      <div class="history" role="group" aria-label="Undo and redo">
        <button class="history-button" disabled={!undoLabel} onClick={onUndo} title={undoLabel ? `Undo: ${undoLabel} (Ctrl+Z)` : 'Nothing to undo'}>
          <span class="label">↶ Undo</span>
          <span class="history-label">{undoLabel ?? 'Nothing to undo'}</span>
        </button>
        <button class="history-button" disabled={!redoLabel} onClick={onRedo} title={redoLabel ? `Redo: ${redoLabel} (Ctrl+Shift+Z)` : 'Nothing to redo'}>
          <span class="label">↷ Redo</span>
          <span class="history-label">{redoLabel ?? 'Nothing to redo'}</span>
        </button>
      </div>
      <div class="header-tools">
        <button class="pause-button" onClick={onPause} aria-label="Pause" title="Pause the game">
          <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true">
            <path d="M4 3h4v14H4zM12 3h4v14h-4z" />
          </svg>
        </button>
        <button class="log-button" aria-pressed={showLog} onClick={onToggleLog} title={showLog ? 'Back to the game' : 'Show all actions and times of this game'}>
          Log
        </button>
        <button class="chip-button" onClick={onChangeSpeaker} title="Change speaker">
          <span class="label">Speaker</span> {speaker?.name}
        </button>
        {twilightsFall ? (
          <button class="chip-button" onClick={onChangeTyrant} title="Change tyrant">
            <span class="label">Tyrant</span> {playerById(state, state.tyrantId)?.name ?? 'None'}
          </button>
        ) : (
          <label class="toggle" title="Once the custodians token is removed from Mecatol Rex, every round has an agenda phase">
            <input type="checkbox" checked={state.custodiansRemoved} onChange={() => dispatch({ type: 'TOGGLE_CUSTODIANS' })} />
            Custodians gone
          </label>
        )}
        <button class="ghost" onClick={onNewGame}>
          New game
        </button>
      </div>
    </header>
  );
}
