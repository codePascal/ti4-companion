import { AGENDA_STEPS, BENEDICTION_STEPS, STATUS_STEPS } from '../data/phaseSteps';
import { PHASE_NAMES } from '../game/log';
import { initiativeOrder, isTwilightsFall, phaseAfterStatus, seatsFromSpeaker } from '../game/selectors';
import { type PhaseProps, playerById } from './util';

export function Checklist({ state, dispatch }: PhaseProps) {
  const isStatus = state.phase === 'status';
  const isBenediction = state.phase === 'benediction';
  const steps = isStatus ? STATUS_STEPS : isBenediction ? BENEDICTION_STEPS : AGENDA_STEPS;
  const done = steps.filter((s) => state.checklist.includes(s.id)).length;
  const speaker = playerById(state, state.speakerId);
  const seats = seatsFromSpeaker(state);
  // Voting starts with the player left of the speaker; the speaker votes last.
  const votingOrder = [...seats.slice(1), seats[0]];

  const nextPhase = isStatus ? phaseAfterStatus(state) : null;

  return (
    <div class="checklist">
      <div class="phase-head">
        <h2>{PHASE_NAMES[state.phase]} phase: next steps</h2>
        <span class="muted">
          {done}/{steps.length} done
        </span>
      </div>
      {isStatus ? (
        <p class="muted">Scoring order: {initiativeOrder(state).map((p) => p.name).join(' → ')}</p>
      ) : isBenediction ? (
        <p class="muted">Tyrant: {playerById(state, state.tyrantId)?.name}</p>
      ) : (
        <p class="muted">
          Speaker: {speaker?.name}. Voting order: {votingOrder.map((p) => p.name).join(' → ')}
        </p>
      )}
      <ol class="steps">
        {steps.map((step) => {
          const checked = state.checklist.includes(step.id);
          return (
            <li key={step.id}>
              <label class={['step', checked && 'done'].filter(Boolean).join(' ')}>
                <input type="checkbox" checked={checked} onChange={() => dispatch({ type: 'TOGGLE_STEP', stepId: step.id })} />
                <span>
                  <strong>{step.title}</strong>
                  {step.detail && <small>{step.detail}</small>}
                </span>
              </label>
            </li>
          );
        })}
      </ol>
      {isStatus && !nextPhase && (
        <p class="muted">
          {isTwilightsFall(state)
            ? 'No benediction phase: there is no tyrant.'
            : 'No agenda phase: the custodians token is still on Mecatol Rex.'}
        </p>
      )}
      <button class="primary big" onClick={() => dispatch({ type: isStatus ? 'END_STATUS' : 'END_AGENDA' })}>
        {nextPhase ? `Continue to ${nextPhase} phase` : `Start round ${state.round + 1}`}
      </button>
    </div>
  );
}
