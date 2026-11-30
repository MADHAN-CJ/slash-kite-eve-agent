'use client';

import type { AskedQuestion } from '@/lib/v2/answer-model';

/**
 * The analyst's question to the user (eve ask_question parked on the turn). Tapping an
 * option sends its label as the user's reply — eve resolves the parked request by label,
 * the reply shows as the user's own bubble, and it is stored like any message, so the card
 * reads as answered on reload. Free text typed in the box answers it the same way.
 */
export function QuestionCard({
  question,
  answered,
  disabled,
  onAnswer,
}: {
  readonly question: AskedQuestion;
  readonly answered: boolean;
  readonly disabled?: boolean;
  readonly onAnswer: (label: string) => void;
}) {
  return (
    <div aria-live="polite" className={answered ? 'qa5 is-done' : 'qa5'} role="group">
      <div className="qa5h">
        <i className="dot" />
        {answered ? 'You answered' : 'Your call'}
      </div>
      <p>{question.prompt}</p>
      {!answered && question.options.length > 0 ? (
        <div className="qa5c">
          {question.options.map((o) => (
            <button className={o.primary ? 'pr5' : undefined} disabled={disabled} key={o.id} onClick={() => onAnswer(o.label)} type="button">
              {o.label}
            </button>
          ))}
        </div>
      ) : null}
      {!answered && question.allowFreeform ? <small>{question.options.length ? 'Or type your answer in the box below.' : 'Type your answer in the box below.'}</small> : null}
    </div>
  );
}
