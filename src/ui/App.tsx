import { useEffect, useLayoutEffect, useReducer, useState } from 'preact/hooks';
import { cardById, SPEAKER_CARD } from '../data/strategyCards';
import { type HistoryAction, historyReducer } from '../game/history';
import { loadSession, saveSession } from '../game/storage';
import { ActionPhase } from './ActionPhase';
import { Checklist } from './Checklist';
import { Footer } from './Footer';
import { Header } from './Header';
import { LogView } from './LogView';
import { PlayerDialog } from './PlayerDialog';
import { PlayerTable } from './PlayerTable';
import { SetupScreen } from './SetupScreen';
import { StrategyPhase } from './StrategyPhase';

/** Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z and Ctrl/Cmd+Y redo. */
function shortcut(e: KeyboardEvent): 'UNDO' | 'REDO' | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === 'z') return e.shiftKey ? 'REDO' : 'UNDO';
  if (key === 'y' && !e.shiftKey) return 'REDO';
  return null;
}

export function App() {
  // Resume the game (with its undo history and log) saved in this browser, and save after every change.
  const [history, send] = useReducer(historyReducer, null, () => loadSession());
  const dispatch = (action: HistoryAction) => send({ ...action, at: Date.now() });
  const [showLog, setShowLog] = useState(false);
  /** Role being changed by hand, from the header. */
  const [changing, setChanging] = useState<'speaker' | 'tyrant' | null>(null);
  // Layout effect, not useEffect: it runs right after rendering, so a reload or a
  // closed tab straight after an action cannot outrun the save.
  useLayoutEffect(() => saveSession(history), [history]);

  const state = history.present;
  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      const type = shortcut(e);
      if (!type) return;
      e.preventDefault();
      setChanging(null);
      dispatch({ type });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [!state]);

  if (!state) return <SetupScreen onStart={(payload) => dispatch({ type: 'START_GAME', payload })} />;

  const newGame = () => {
    if (!confirm('Abandon the current game and start a new one? The game log is deleted too.')) return;
    setShowLog(false);
    dispatch({ type: 'NEW_GAME' });
  };

  // After Tyrannus, the speaker is chosen before the tyrant.
  const choosing = state.speakerPrompt ? 'speaker' : state.tyrantPrompt ? 'tyrant' : changing;
  const speakerCard = cardById(state.edition, SPEAKER_CARD).name;

  return (
    <div class={showLog ? 'app showing-log' : 'app'}>
      <Header
        state={state}
        dispatch={dispatch}
        undoLabel={history.past.at(-1)?.label}
        redoLabel={history.future[0]?.label}
        onUndo={() => {
          setChanging(null);
          dispatch({ type: 'UNDO' });
        }}
        onRedo={() => {
          setChanging(null);
          dispatch({ type: 'REDO' });
        }}
        showLog={showLog}
        onToggleLog={() => setShowLog(!showLog)}
        onChangeSpeaker={() => setChanging('speaker')}
        onChangeTyrant={() => setChanging('tyrant')}
        onNewGame={newGame}
      />
      {showLog ? (
        <main class="log-layout">
          <LogView log={history.log} onClose={() => setShowLog(false)} />
        </main>
      ) : (
        <main class="layout">
          <section class="panel table-panel">
            <PlayerTable state={state} dispatch={dispatch} />
          </section>
          <section class="panel phase-panel">
            {state.phase === 'strategy' && <StrategyPhase state={state} dispatch={dispatch} />}
            {state.phase === 'action' && <ActionPhase state={state} dispatch={dispatch} />}
            {state.phase !== 'strategy' && state.phase !== 'action' && <Checklist state={state} dispatch={dispatch} />}
          </section>
        </main>
      )}
      <Footer />
      {choosing === 'speaker' && (
        <PlayerDialog
          title="New speaker"
          reason={state.speakerPrompt ? `${speakerCard} was used: choose the new speaker.` : 'Choose the new speaker.'}
          // Tyrannus: a player other than the speaker, then one other than the new speaker and the tyrant.
          players={state.players.filter((p) => !(state.tyrantPrompt && p.id === state.speakerId))}
          currentId={state.speakerId}
          cancelLabel="Keep current speaker"
          onChoose={(playerId) => {
            dispatch({ type: 'SET_SPEAKER', playerId });
            setChanging(null);
          }}
          onCancel={() => {
            dispatch({ type: 'DISMISS_SPEAKER_PROMPT' });
            setChanging(null);
          }}
        />
      )}
      {choosing === 'tyrant' && (
        <PlayerDialog
          title="New tyrant"
          reason={state.tyrantPrompt ? `${speakerCard} was used: choose the new tyrant.` : 'Choose the new tyrant.'}
          players={state.players.filter((p) => !(state.tyrantPrompt && [state.speakerId, state.tyrantId].includes(p.id)))}
          currentId={state.tyrantId}
          cancelLabel={state.tyrantId ? 'Keep current tyrant' : 'No tyrant'}
          onChoose={(playerId) => {
            dispatch({ type: 'SET_TYRANT', playerId });
            setChanging(null);
          }}
          onCancel={() => {
            dispatch({ type: 'DISMISS_TYRANT_PROMPT' });
            setChanging(null);
          }}
        />
      )}
    </div>
  );
}
