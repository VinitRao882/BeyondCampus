import { useReducer, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import {
  createPracticeState,
  PRACTICE_QUESTIONS,
  practiceReducer,
} from '../../services/practiceLab';

const copy = {
  en: {
    title: 'Practice Lab',
    subtitle: 'Short Python and backend reasoning exercises with explanations.',
    notice: 'Practice only — not used for recruitment',
    sessionOnly: 'Your progress stays in this session only. Reloading or restarting clears it.',
    progress: 'Progress',
    question: 'Exercise',
    submit: 'Check answer',
    correct: 'Correct',
    incorrect: 'Not quite — try again.',
    explanation: 'Why',
    retry: 'Try again',
    next: 'Next exercise',
    finish: 'Finish practice',
    completed: 'Practice complete',
    completedText: 'You completed all three exercises. This practice is not a measure of hiring readiness.',
    review: 'Review answers',
    hideReview: 'Hide review',
    restart: 'Restart practice',
    yourAnswer: 'Your answer',
    correctAnswer: 'Correct answer',
    chooseAnswer: 'Choose an answer to continue.',
    exerciseProgress: (current, total) => `${current} of ${total}`,
    completedProgress: (count, total) => `${count} of ${total} completed`,
  },
  hi: {
    title: 'अभ्यास लैब',
    subtitle: 'व्याख्या के साथ Python और बैकएंड पर छोटे अभ्यास।',
    notice: 'केवल अभ्यास — भर्ती के लिए उपयोग नहीं',
    sessionOnly: 'आपकी प्रगति केवल इसी सत्र में रहती है। पृष्ठ फिर से खोलने या अभ्यास दोबारा शुरू करने पर यह मिट जाएगी।',
    progress: 'प्रगति',
    question: 'अभ्यास',
    submit: 'उत्तर जाँचें',
    correct: 'सही',
    incorrect: 'पूरी तरह सही नहीं — फिर कोशिश करें।',
    explanation: 'कारण',
    retry: 'फिर कोशिश करें',
    next: 'अगला अभ्यास',
    finish: 'अभ्यास पूरा करें',
    completed: 'अभ्यास पूरा',
    completedText: 'आपने तीनों अभ्यास पूरे किए। यह अभ्यास नौकरी के लिए आपकी तैयारी का माप नहीं है।',
    review: 'उत्तर देखें',
    hideReview: 'उत्तर छिपाएँ',
    restart: 'अभ्यास फिर शुरू करें',
    yourAnswer: 'आपका उत्तर',
    correctAnswer: 'सही उत्तर',
    chooseAnswer: 'आगे बढ़ने के लिए एक उत्तर चुनें।',
    exerciseProgress: (current, total) => `${total} में से ${current}`,
    completedProgress: (count, total) => `${total} में से ${count} पूरे`,
  },
};

export default function PracticeLab() {
  const { lang } = useI18n();
  const text = copy[lang === 'hi' ? 'hi' : 'en'];
  const [state, dispatch] = useReducer(practiceReducer, undefined, createPracticeState);
  const [reviewOpen, setReviewOpen] = useState(false);
  const question = PRACTICE_QUESTIONS[state.index];
  const completedCount = state.correctCount;
  const localized = (value) => value[lang === 'hi' ? 'hi' : 'en'];

  const restart = () => {
    dispatch({ type: 'reset' });
    setReviewOpen(false);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-6 sm:px-6 sm:py-10">
      <header className="mb-6 sm:mb-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#d6d0c6] px-3 py-1.5 text-xs font-semibold text-[#403d39] dark:border-[#403d39] dark:text-[#e4e4e4]">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>{text.notice}</span>
        </div>
        <h1 className="font-display text-2xl font-semibold text-[#252422] dark:text-[#fffcf2] sm:text-3xl">{text.title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#6a655e] dark:text-[#b6b2ad]">{text.subtitle}</p>
        <p className="mt-2 text-xs leading-5 text-[#6a655e] dark:text-[#928c84]">{text.sessionOnly}</p>
      </header>

      <section className="lg-card rounded-2xl p-4 sm:p-6" aria-label={text.title}>
        <div className="mb-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
            <span>{text.progress}</span>
            <span>{state.complete
              ? text.completedProgress(completedCount, PRACTICE_QUESTIONS.length)
              : text.exerciseProgress(state.index + 1, PRACTICE_QUESTIONS.length)}</span>
          </div>
          <div
            role="progressbar"
            aria-label={text.progress}
            aria-valuemin={0}
            aria-valuemax={PRACTICE_QUESTIONS.length}
            aria-valuenow={completedCount}
            className="h-2 overflow-hidden rounded-full bg-[#eae8e3] dark:bg-[#34312e]"
          >
            <div
              className="h-full rounded-full bg-[#eb5e28] transition-[width] dark:bg-[#ef7f53]"
              style={{ width: `${(completedCount / PRACTICE_QUESTIONS.length) * 100}%` }}
            />
          </div>
        </div>

        {state.complete ? (
          <div>
            <h2 className="font-display text-xl font-semibold text-[#252422] dark:text-[#fffcf2]">{text.completed}</h2>
            <p className="mt-2 text-sm leading-6 text-[#403d39] dark:text-[#ccc5b9]">{text.completedText}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setReviewOpen((open) => !open)}
                className="lg-pill inline-flex min-h-10 items-center justify-center px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28]"
              >
                {reviewOpen ? text.hideReview : text.review}
              </button>
              <button
                type="button"
                onClick={restart}
                className="lg-pill-primary inline-flex min-h-10 items-center justify-center gap-2 px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {text.restart}
              </button>
            </div>
            {reviewOpen && (
              <ol className="mt-5 space-y-4">
                {PRACTICE_QUESTIONS.map((reviewQuestion) => {
                  const result = state.results.find((answer) => answer.questionId === reviewQuestion.id);
                  const correctChoice = reviewQuestion.choices.find((choice) => choice.id === reviewQuestion.correctChoiceId);
                  return (
                    <li key={reviewQuestion.id} className="rounded-xl border border-[#e0dcd4] p-4 dark:border-[#403d39]">
                      <h3 className="text-sm font-semibold text-[#252422] dark:text-[#fffcf2]">{localized(reviewQuestion.prompt)}</h3>
                      {reviewQuestion.code && (
                        <pre className="mt-3 overflow-x-auto rounded-xl bg-[#f5f3f1] p-3 text-sm text-[#252422] dark:bg-[#252422] dark:text-[#fffcf2]">
                          <code>{reviewQuestion.code}</code>
                        </pre>
                      )}
                      <p className="mt-2 text-xs text-[#6a655e] dark:text-[#b6b2ad]">
                        {text.yourAnswer}: {localized(reviewQuestion.choices.find((choice) => choice.id === result?.choiceId)?.label || correctChoice.label)}
                      </p>
                      <p className="mt-1 text-xs text-[#6a655e] dark:text-[#b6b2ad]">
                        {text.correctAnswer}: {localized(correctChoice.label)}
                      </p>
                      <p className="mt-2 text-sm leading-5 text-[#403d39] dark:text-[#ccc5b9]">{localized(reviewQuestion.explanation)}</p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        ) : (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6a655e] dark:text-[#b6b2ad]">
              {text.question} {state.index + 1}
            </p>
            <h2 className="font-display text-lg font-semibold leading-7 text-[#252422] dark:text-[#fffcf2] sm:text-xl">{localized(question.prompt)}</h2>
            {question.code && (
              <pre className="mt-4 overflow-x-auto rounded-xl bg-[#f5f3f1] p-3 text-sm text-[#252422] dark:bg-[#252422] dark:text-[#fffcf2]">
                <code>{question.code}</code>
              </pre>
            )}
            <fieldset className="mt-5 space-y-2">
              <legend className="sr-only">{localized(question.prompt)}</legend>
              {question.choices.map((choice, index) => {
                const selected = state.selectedChoiceId === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={state.feedback !== null}
                    onClick={() => dispatch({ type: 'select', choiceId: choice.id })}
                    className={`flex min-h-11 w-full items-start gap-3 rounded-xl border px-3 py-3 text-left text-sm leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] disabled:cursor-default ${
                      selected
                        ? 'border-[#97350e] bg-[#fbdfd4] text-[#252422] dark:border-[#ef7f53] dark:bg-[#272523] dark:text-[#fffcf2]'
                        : 'border-[#e0dcd4] text-[#403d39] hover:bg-[#f5f3f1] dark:border-[#403d39] dark:text-[#ccc5b9] dark:hover:bg-[#252422]'
                    }`}
                  >
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-semibold" aria-hidden="true">
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span className="min-w-0 flex-1">{localized(choice.label)}</span>
                  </button>
                );
              })}
            </fieldset>

            {state.feedback !== null && (
              <div
                role="status"
                aria-live="polite"
                className="mt-5 rounded-xl border border-[#d6d0c6] p-4 dark:border-[#403d39]"
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-[#252422] dark:text-[#fffcf2]">
                  {state.feedback
                    ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    : <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  {state.feedback ? text.correct : text.incorrect}
                </p>
                <p className="mt-2 text-xs font-semibold text-[#403d39] dark:text-[#ccc5b9]">{text.explanation}</p>
                <p className="mt-1 text-sm leading-6 text-[#403d39] dark:text-[#ccc5b9]">{localized(question.explanation)}</p>
                {!state.feedback && (
                  <p className="mt-2 text-sm leading-6 text-[#403d39] dark:text-[#ccc5b9]">
                    {text.correctAnswer}: {localized(question.choices.find((choice) => choice.id === question.correctChoiceId).label)}
                  </p>
                )}
              </div>
            )}

            {state.feedback === null ? (
              <div className="mt-5">
                <button
                  type="button"
                  disabled={!state.selectedChoiceId}
                  onClick={() => dispatch({ type: 'submit' })}
                  className="lg-pill-primary inline-flex min-h-10 items-center justify-center px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {text.submit}
                </button>
                {!state.selectedChoiceId && <p className="mt-2 text-xs text-[#6a655e] dark:text-[#b6b2ad]">{text.chooseAnswer}</p>}
              </div>
            ) : (
              <div className="mt-5">
                {state.feedback ? (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'next' })}
                    className="lg-pill-primary inline-flex min-h-10 items-center justify-center px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]"
                  >
                    {state.index === PRACTICE_QUESTIONS.length - 1 ? text.finish : text.next}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'retry' })}
                    className="lg-pill inline-flex min-h-10 items-center justify-center px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28]"
                  >
                    {text.retry}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
