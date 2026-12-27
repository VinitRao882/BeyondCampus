import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  MicOff,
  VideoOff,
  ArrowLeft,
  ArrowRight,
  Volume2,
  Square,
  CheckCircle2,
  EyeOff,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { fetchVivaQuestions } from '../../services/api';
import StepRail from '../../components/StepRail';

const WAVE_BARS = [
  0.42, 0.72, 0.55, 0.9, 0.64, 0.85, 0.48, 0.95, 0.6, 0.78, 0.44, 0.82, 0.58,
  0.7, 0.38, 0.88, 0.52, 0.75, 0.46, 0.66, 0.34, 0.6, 0.4, 0.5,
];

export default function LiveViva() {
  const { lang } = useI18n();
  const [questions, setQuestions] = useState([]);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [recording, setRecording] = useState(false);
  const [playingPrompt, setPlayingPrompt] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [responses, setResponses] = useState({});

  useEffect(() => {
    fetchVivaQuestions().then(setQuestions);
  }, []);

  const currentQuestion = questions[activeQuestionIdx];
  const isAudioActive = recording || playingPrompt;

  const handleTogglePlay = () => {
    setRecording(false);
    setPlayingPrompt((prev) => !prev);
  };

  const handleToggleRecord = () => {
    setPlayingPrompt(false);
    setRecording((prev) => !prev);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link
          to="/candidate/workspace"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Back to Workspace</span>
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.08] bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/[0.1] dark:bg-[#111926] dark:text-[#A3B1C2]">
          <VideoOff className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>Audio-first · Video optional</span>
        </span>
      </div>

      <StepRail current="viva" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Viva Prompt + Audio Visualizer */}
        <section className="bc-enter rounded-2xl border border-slate-900/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-7 lg:col-span-8 dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-medium tracking-[-0.015em] text-slate-900 sm:text-2xl dark:text-[#EEF2F6]">
              2-Minute &ldquo;Defend Your Work&rdquo; Viva
            </h1>
            <span className="font-mono-tabular rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300">
              {questions.length
                ? `${activeQuestionIdx + 1} / ${questions.length}`
                : '0 / 0'}
            </span>
          </div>

          <p className="mt-1.5 text-sm text-slate-600 dark:text-[#A3B1C2]">
            Explain why your fix handles missing users and edge-case invoices. Personal identifiers are redacted from the stored transcript.
          </p>

          {/* Question Tabs */}
          {questions.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {questions.map((q, idx) => {
                const isSelected = idx === activeQuestionIdx;
                const answered = (responses[q.id] || '').trim().length > 0;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setActiveQuestionIdx(idx);
                      setShowSample(false);
                      setRecording(false);
                      setPlayingPrompt(false);
                    }}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#042F2E]'
                        : 'border-slate-900/[0.08] bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/[0.09] dark:bg-[#192334] dark:text-[#A3B1C2] dark:hover:bg-[#223047]'
                    }`}
                  >
                    {answered && (
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>Question {idx + 1}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Prompt Box */}
          {currentQuestion && (
            <div className="mt-5 rounded-xl border border-slate-900/[0.07] bg-slate-50 p-5 dark:border-white/[0.07] dark:bg-[#0E1520]">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[15px] font-medium leading-relaxed text-slate-900 dark:text-[#EEF2F6]">
                  {currentQuestion.prompt[lang]}
                </p>
              </div>

              {/* Audio Waveform Panel */}
              <div className="mt-5 flex flex-col gap-4 rounded-xl border border-slate-900/[0.07] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08] dark:bg-[#111926]">
                <div
                  className="flex h-12 flex-1 items-center gap-1"
                  aria-label={
                    recording
                      ? 'Recording audio waveform'
                      : playingPrompt
                      ? 'Playing prompt audio waveform'
                      : 'Audio waveform idle'
                  }
                >
                  {WAVE_BARS.map((height, idx) => (
                    <span
                      key={idx}
                      style={{
                        height: `${Math.round(height * 100)}%`,
                        animationDelay: `${(idx % 6) * 110}ms`,
                      }}
                      className={`w-1.5 flex-1 rounded-full transition-colors duration-200 ${
                        isAudioActive
                          ? 'bc-voice-bar bg-[#059669] dark:bg-[#10B981]'
                          : 'bg-slate-200 dark:bg-white/15'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/[0.1] bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-[#192334] dark:text-[#EEF2F6] dark:hover:bg-[#223047]"
                  >
                    {playingPrompt ? (
                      <>
                        <Square className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>Play prompt</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleRecord}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                      recording
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-[#064E3B] text-white hover:bg-[#052E16] dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]'
                    }`}
                  >
                    {recording ? (
                      <>
                        <MicOff className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        <span>Stop rec</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        <span>Record</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Low-bandwidth text fallback */}
              <div className="mt-4">
                <label
                  htmlFor="viva-response-input"
                  className="text-xs font-medium text-slate-600 dark:text-[#A3B1C2]"
                >
                  Written defense fallback (for low-bandwidth 3G/4G)
                </label>
                <textarea
                  id="viva-response-input"
                  rows={4}
                  value={responses[currentQuestion.id] || ''}
                  onChange={(e) =>
                    setResponses((prev) => ({
                      ...prev,
                      [currentQuestion.id]: e.target.value,
                    }))
                  }
                  placeholder="Summarize your reasoning in 2–3 sentences"
                  className="mt-2 w-full rounded-xl border border-slate-900/[0.1] bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#064E3B]/35 dark:border-white/[0.1] dark:bg-[#111926] dark:text-[#EEF2F6] dark:placeholder:text-[#64748B] dark:focus:ring-emerald-400/40"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowSample((prev) => !prev)}
                  className="text-xs font-medium text-[#064E3B] hover:underline dark:text-emerald-300"
                >
                  {showSample ? 'Hide sample rubric answer' : 'Show sample rubric answer'}
                </button>
              </div>

              {showSample && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-100">
                  {currentQuestion.sampleAnswer[lang]}
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-3">
            <Link
              to="/candidate/workspace"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/[0.1] bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#192334] dark:text-[#EEF2F6] dark:hover:bg-[#223047]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Workspace</span>
            </Link>
            <Link
              to="/candidate/proof-card"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#064E3B] px-5 text-xs font-medium text-white transition-colors hover:bg-[#052E16] dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
            >
              <span>View Skill Proof Card</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Right: Redacted Transcript Summary */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-900/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
            <div className="flex items-center gap-2 text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
              <EyeOff className="h-4 w-4 text-[#059669] dark:text-[#34D399]" strokeWidth={1.5} aria-hidden="true" />
              <span>Redacted transcript</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-[#8896AA]">
              Names, hometowns, and college mentions are scrubbed automatically before human reviewers read transcripts.
            </p>

            <div className="mt-4 space-y-3 rounded-xl border border-slate-900/[0.07] bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 dark:border-white/[0.07] dark:bg-[#0E1520] dark:text-[#A3B1C2]">
              <div>
                <span className="font-mono-tabular text-[11px] font-medium text-[#064E3B] dark:text-emerald-300">
                  00:14 · BC-101
                </span>
                <p className="mt-1">
                  &ldquo;When I joined from{' '}
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-white/10 dark:text-slate-300">
                    [COLLEGE REDACTED]
                  </span>
                  , we debugged FastAPI services that threw KeyError 500s on missing keys. Adding HTTPException(404) fixes the contract.&rdquo;
                </p>
              </div>

              <div className="border-t border-slate-900/[0.06] pt-3 dark:border-white/[0.07]">
                <span className="font-mono-tabular text-[11px] font-medium text-[#064E3B] dark:text-emerald-300">
                  00:52 · BC-101
                </span>
                <p className="mt-1">
                  &ldquo;If a user only has refunded invoices, filtering status == &apos;paid&apos; produces an empty list, so the ternary guard returns 0.0 safely.&rdquo;
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-900/[0.07] pt-3 text-xs text-slate-500 dark:border-white/[0.07] dark:text-[#8896AA]">
              <span>Audio mode</span>
              <span className="font-medium text-slate-900 dark:text-[#EEF2F6]">
                {recording
                  ? 'Recording'
                  : playingPrompt
                  ? 'Playing prompt'
                  : 'Ready'}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
