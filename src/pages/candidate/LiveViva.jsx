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
  0.38, 0.72, 0.52, 0.88, 0.62, 0.84, 0.44, 0.94, 0.58, 0.76, 0.42, 0.8, 0.56,
  0.68, 0.36, 0.86, 0.5, 0.74, 0.44, 0.64, 0.34, 0.58, 0.38, 0.48,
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

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
            Live Viva Defense
          </h1>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
            2-minute audio explanation of your FastAPI fix with automatic identifier redaction
          </p>
        </div>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 text-[11px] font-medium text-[#64748B] dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93]">
          <VideoOff className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
          Video optional
        </span>
      </div>

      <StepRail current="viva" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="bc-enter rounded-xl border border-[#E4E4E7] bg-white p-6 lg:col-span-8 dark:border-[#222226] dark:bg-[#141417]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-4 dark:border-[#222226]">
            <div className="flex flex-wrap gap-1.5">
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
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-[#18181B] bg-[#18181B] text-white dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#0A0A0B]'
                        : 'border-[#E4E4E7] bg-[#F6F6F7] text-[#64748B] hover:text-[#18181B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]'
                    }`}
                  >
                    {answered && (
                      <CheckCircle2 className="h-3 w-3 text-[#059669] dark:text-[#10B981]" strokeWidth={2} aria-hidden="true" />
                    )}
                    <span>Question {idx + 1}</span>
                  </button>
                );
              })}
            </div>
            <span className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#8A8A93]">
              {questions.length ? `${activeQuestionIdx + 1} / ${questions.length}` : '0 / 0'}
            </span>
          </div>

          {currentQuestion && (
            <div className="mt-5 space-y-4">
              <p className="text-[15px] font-medium leading-relaxed text-[#18181B] dark:text-[#F4F4F5]">
                {currentQuestion.prompt[lang]}
              </p>

              {/* Hairline Audio Panel */}
              <div className="flex flex-col gap-4 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#222226] dark:bg-[#111113]">
                <div
                  className="flex h-10 flex-1 items-center gap-1"
                  aria-label={
                    recording
                      ? 'Recording waveform'
                      : playingPrompt
                      ? 'Prompt playback waveform'
                      : 'Audio idle'
                  }
                >
                  {WAVE_BARS.map((height, idx) => (
                    <span
                      key={idx}
                      style={{
                        height: `${Math.round(height * 100)}%`,
                        animationDelay: `${(idx % 6) * 110}ms`,
                      }}
                      className={`w-1 flex-1 rounded-full transition-colors ${
                        isAudioActive
                          ? recording
                            ? 'bc-voice-bar bg-[#E11D48] dark:bg-[#F43F5E]'
                            : 'bc-voice-bar bg-[#059669] dark:bg-[#10B981]'
                          : 'bg-[#D4D4D8] dark:bg-[#2A2A31]'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRecording(false);
                      setPlayingPrompt((p) => !p);
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#18181B] hover:bg-[#EFEFF1] dark:border-[#222226] dark:bg-[#141417] dark:text-[#F4F4F5] dark:hover:bg-[#1A1A1F]"
                  >
                    {playingPrompt ? (
                      <>
                        <Square className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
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
                    onClick={() => {
                      setPlayingPrompt(false);
                      setRecording((r) => !r);
                    }}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                      recording
                        ? 'bg-[#E11D48] text-white dark:bg-[#F43F5E]'
                        : 'bg-[#059669] text-white hover:bg-[#047857] dark:bg-[#10B981] dark:text-[#0A0A0B] dark:hover:bg-[#34D399]'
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

              <div>
                <label
                  htmlFor="viva-response-input"
                  className="text-xs font-medium text-[#64748B] dark:text-[#8A8A93]"
                >
                  Written defense fallback (low-bandwidth 3G/4G)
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
                  placeholder="Summarize your reasoning"
                  className="mt-2 w-full rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3 text-sm text-[#18181B] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#059669]/30 dark:border-[#222226] dark:bg-[#111113] dark:text-[#F4F4F5] dark:placeholder:text-[#8A8A93]"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowSample((s) => !s)}
                className="text-xs font-medium text-[#059669] hover:underline dark:text-[#10B981]"
              >
                {showSample ? 'Hide sample rubric answer' : 'Show sample rubric answer'}
              </button>

              {showSample && (
                <div className="rounded-lg border border-[#059669]/25 bg-[#059669]/10 p-3.5 text-xs leading-relaxed text-[#064E3B] dark:border-[#10B981]/25 dark:bg-[#10B981]/10 dark:text-[#A7F3D0]">
                  {currentQuestion.sampleAnswer[lang]}
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-2 border-t border-[#E4E4E7] pt-4 dark:border-[#222226]">
            <Link
              to="/candidate/workspace"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#18181B] hover:bg-[#F6F6F7] dark:border-[#222226] dark:bg-[#141417] dark:text-[#F4F4F5] dark:hover:bg-[#1A1A1F]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Workspace</span>
            </Link>
            <Link
              to="/candidate/proof-card"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-xs font-medium text-white hover:bg-[#27272A] dark:bg-[#F4F4F5] dark:text-[#0A0A0B] dark:hover:bg-white"
            >
              <span>View Proof Card</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <aside className="rounded-xl border border-[#E4E4E7] bg-white p-5 lg:col-span-4 dark:border-[#222226] dark:bg-[#141417]">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
            <EyeOff className="h-4 w-4 text-[#64748B] dark:text-[#8A8A93]" strokeWidth={1.5} aria-hidden="true" />
            <span>Redacted transcript</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-[#8A8A93]">
            Personal names and college mentions are scrubbed before human review.
          </p>

          <div className="mt-4 space-y-3 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 text-xs leading-relaxed text-[#64748B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#8A8A93]">
            <div>
              <span className="font-mono-tabular text-[11px] font-medium text-[#059669] dark:text-[#10B981]">
                00:14 · BC-101
              </span>
              <p className="mt-1 text-[#18181B] dark:text-[#E4E4E7]">
                &ldquo;At{' '}
                <span className="font-mono-tabular rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#64748B] dark:border-[#26262C] dark:bg-[#1A1A1F] dark:text-[#A1A1AA]">
                  [COLLEGE REDACTED]
                </span>
                , we avoided KeyError 500s by raising HTTPException(404) explicitly.&rdquo;
              </p>
            </div>
            <div className="border-t border-[#E4E4E7] pt-3 dark:border-[#222226]">
              <span className="font-mono-tabular text-[11px] font-medium text-[#059669] dark:text-[#10B981]">
                00:52 · BC-101
              </span>
              <p className="mt-1 text-[#18181B] dark:text-[#E4E4E7]">
                &ldquo;Filtering status == &apos;paid&apos; before summing ensures refunded invoices never skew the average.&rdquo;
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E4E4E7] pt-3 text-xs dark:border-[#222226]">
            <span className="text-[#64748B] dark:text-[#8A8A93]">Status</span>
            <span className="font-medium text-[#18181B] dark:text-[#F4F4F5]">
              {recording ? 'Recording' : playingPrompt ? 'Playing prompt' : 'Standby'}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
