import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { cardById, SPEAKER_CARD } from '../data/strategyCards';
import { breakSince } from '../game/clock';
import { type HistoryAction, historyReducer, isPaused } from '../game/history';
import { loadLastActive, loadSession, saveLastActive, saveSession } from '../game/storage';
import { ActionPhase } from './ActionPhase';
import { Checklist } from './Checklist';
import { BreakQuestion, PausedScreen } from './ClockDialogs';
import { Footer } from './Footer';
import { Header } from './Header';
import { LogView } from './LogView';
import { PlayerDialog } from './PlayerDialog';
import { PlayerTable } from './PlayerTable';
import { SetupScreen } from './SetupScreen';
import { StrategyPhase } from './StrategyPhase';

/** How often the app notes that it is active, to notice when it was closed or the device asleep. */
const ACTIVE_INTERVAL = 30_000;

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
  // Refs, since timers and event listeners outlive the render they were created in.
  const latest = useRef(history);
  latest.current = history;
  const lastActive = useRef<number | null>(null);
  /** Break the players must decide on: when it began, and when it was noticed. */
  const openBreak = useRef<{ from: number; to: number } | null>(null);
  const [question, setQuestion] = useState(openBreak.current);

  /**
   * Notes that the app is active, or asks about the time since it last was, if that is long ago.
   * While the question is open nothing is noted, so that a reload asks again.
   */
  const touch = () => {
    if (openBreak.current || !latest.current.present) return;
    const now = Date.now();
    const from = breakSince(latest.current.clock, lastActive.current ?? loadLastActive(), now);
    if (from !== null) {
      openBreak.current = { from, to: now };
      setQuestion(openBreak.current);
      return;
    }
    lastActive.current = now;
    saveLastActive(now);
  };

  const dispatch = (action: HistoryAction) => {
    // A tap can come before the app noticed that the device was asleep: ask about the break first.
    touch();
    if (!openBreak.current) send({ ...action, at: Date.now() });
  };

  const answerBreak = (count: boolean) => {
    if (!openBreak.current) return;
    const { from } = openBreak.current;
    openBreak.current = null;
    setQuestion(null);
    lastActive.current = Date.now();
    saveLastActive(lastActive.current);
    // Time that counts needs no action: the clock is still running.
    if (!count) send({ type: 'LEAVE_OUT_BREAK', from, at: lastActive.current });
  };

  // Layout effect, so that a break before a reload is noticed before anything can be tapped.
  useLayoutEffect(() => {
    touch();
    const timer = setInterval(touch, ACTIVE_INTERVAL);
    document.addEventListener('visibilitychange', touch);
    window.addEventListener('pagehide', touch);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', touch);
      window.removeEventListener('pagehide', touch);
    };
  }, []);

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
        onPause={() => dispatch({ type: 'PAUSE' })}
        onChangeSpeaker={() => setChanging('speaker')}
        onChangeTyrant={() => setChanging('tyrant')}
        onNewGame={newGame}
      />
      {showLog ? (
        <main class="log-layout">
          <LogView log={history.log} clock={history.clock} state={state} onClose={() => setShowLog(false)} />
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
      {isPaused(history) && <PausedScreen onResume={() => dispatch({ type: 'RESUME' })} />}
      {question && <BreakQuestion length={question.to - question.from} onAnswer={answerBreak} />}
    </div>
  );
}
