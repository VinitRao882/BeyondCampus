import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mic,
  VideoOff,
  ArrowLeft,
  ArrowRight,
  Clock,
  Play,
  Pause,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { fetchVivaQuestions } from '../../services/api';
import { redactPII } from '../../services/proof';

const TOTAL_VIVA_SECONDS = 120;

export default function LiveViva() {
  const { lang, t } = useI18n();
  const navigate = useNavigate();
  const { liveSession, submitVivaDefense } = useBeyondCampus();

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState(() => liveSession.vivaAnswers || {});
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_VIVA_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(Boolean(liveSession.vivaCompletedAt));

  useEffect(() => {
    fetchVivaQuestions().then(setQuestions);
  }, []);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const handleAnswerChange = (qid, value) => {
    if (!timerRunning && secondsLeft === TOTAL_VIVA_SECONDS) {
      setTimerRunning(true);
    }
    setAnswers((prev) => ({ ...prev, [qid]: value }));
  };

  const handleFillSample = () => {
    if (questions.length === 0) return;
    const sample = {};
    questions.forEach((q) => {
      sample[q.id] = q.sampleAnswer[lang];
    });
    setAnswers(sample);
    if (!timerRunning && secondsLeft === TOTAL_VIVA_SECONDS) {
      setTimerRunning(true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setTimerRunning(false);
    try {
      await submitVivaDefense({
        answers,
        durationUsed: TOTAL_VIVA_SECONDS - secondsLeft,
      });
      setSubmitted(true);
      navigate('/candidate/proof-card');
    } finally {
      setSubmitting(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const hasAnyAnswer = Object.values(answers).some((v) => (v || '').trim().length > 0);
  const piiDetected = Object.values(answers).some((v) => redactPII(v) !== (v || ''));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link
        to="/candidate/workspace"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.viva.backWorkspace}</span>
      </Link>

      <form
        onSubmit={handleSubmit}
        className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#065f46] ring-1 ring-emerald-200">
              {t.viva.badge}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              <VideoOff className="h-3.5 w-3.5" /> {t.viva.videoOptional}
            </span>
          </div>

          {/* Countdown Timer Pill */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <Clock
              className={`h-4 w-4 ${
                secondsLeft <= 20 ? 'text-amber-600' : 'text-[#059669]'
              }`}
            />
            <span className="font-mono text-sm font-bold text-slate-900">
              {mins}:{secs}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {timerRunning ? (
                <>
                  <Pause className="h-3 w-3" />
                  <span>{t.viva.pauseTimer}</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  <span>{t.viva.startTimer}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <h1 className="mt-4 flex items-center gap-2.5 text-2xl font-bold text-slate-900">
          <Mic className="h-6 w-6 text-[#059669]" />
          <span>{t.viva.title}</span>
        </h1>
        <p className="mt-2 text-sm text-slate-600">{t.viva.subtitle}</p>

        {/* Workspace Test Carry-over Summary */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
          <span className="font-medium text-slate-700">
            {liveSession.testReport
              ? `Workspace Run: ${liveSession.testReport.passedCount}/${liveSession.testReport.totalCount} hidden tests passed (${liveSession.testReport.submissionId})`
              : 'Tip: Run hidden tests in Workspace first, or submit a demo defense below.'}
          </span>
          <button
            type="button"
            onClick={handleFillSample}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-[#065f46] hover:bg-emerald-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Fill Sample Defense</span>
          </button>
        </div>

        <div className="mt-6 space-y-5">
          {questions.map((q, idx) => (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <label
                htmlFor={`viva-${q.id}`}
                className="block text-xs font-semibold uppercase tracking-wider text-[#065f46]"
              >
                {t.viva.questionLabel} {idx + 1}
              </label>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {q.prompt[lang]}
              </p>
              <textarea
                id={`viva-${q.id}`}
                rows={3}
                value={answers[q.id] || ''}
                onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                placeholder={t.viva.answerPlaceholder}
                className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#059669]" />
            <span>{t.viva.redactionNote}</span>
          </span>
          {piiDetected && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-200">
              PII / College detected → will auto-redact on submit
            </span>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          {submitted ? (
            <Link
              to="/candidate/proof-card"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#065f46] hover:underline"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.viva.viewProofCard}</span>
            </Link>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={!hasAnyAnswer || submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#065f46] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#059669] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.viva.submitting}</span>
              </>
            ) : (
              <>
                <span>{t.viva.submitDefense}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
