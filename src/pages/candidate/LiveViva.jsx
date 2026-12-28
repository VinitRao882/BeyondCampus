import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mic, MicOff, VideoOff, ArrowLeft, ArrowRight, Volume2, Square, CheckCircle2, EyeOff, Loader2, Clock } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { fetchVivaQuestions } from '../../services/api';
import { redactPII } from '../../services/proof';
import StepRail from '../../components/StepRail';

const WAVE_BARS = [0.38, 0.72, 0.52, 0.88, 0.62, 0.84, 0.44, 0.94, 0.58, 0.76, 0.42, 0.8, 0.56, 0.68, 0.36, 0.86, 0.5, 0.74, 0.44, 0.64, 0.34, 0.58, 0.38, 0.48];

export default function LiveViva() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const { liveSession, submitVivaDefense } = useBeyondCampus();
  const [questions, setQuestions] = useState([]);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [recording, setRecording] = useState(false);
  const [playingPrompt, setPlayingPrompt] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [micNote, setMicNote] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [responses, setResponses] = useState(() => liveSession.vivaAnswers || {});
  const mediaRecorderRef = useRef(null);
  const speechRef = useRef(null);

  useEffect(() => {
    fetchVivaQuestions(liveSession.testReport?.submissionId || null).then(setQuestions);
  }, [liveSession.testReport?.submissionId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const stopCapture = () => {
    try {
      mediaRecorderRef.current?.stop();
      mediaRecorderRef.current?.stream?.getTracks?.().forEach((tr) => tr.stop());
    } catch { /* ignore */ }
    mediaRecorderRef.current = null;
    try { speechRef.current?.stop(); } catch { /* ignore */ }
    speechRef.current = null;
    setRecording(false);
  };

  useEffect(() => () => stopCapture(), []);

  const toggleRecording = async () => {
    setPlayingPrompt(false);
    setMicNote('');
    if (recording) {
      stopCapture();
      return;
    }
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (typeof MediaRecorder !== 'undefined') {
          const recorder = new MediaRecorder(stream);
          recorder.start();
          mediaRecorderRef.current = recorder;
        }
      }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR && currentQuestion) {
        const recognition = new SR();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        const qid = currentQuestion.id;
        recognition.onresult = (event) => {
          const transcript = Array.from(event.results)
            .slice(event.resultIndex)
            .map((r) => r[0]?.transcript || '')
            .join(' ')
            .trim();
          if (transcript) {
            setResponses((prev) => ({
              ...prev,
              [qid]: `${prev[qid] ? `${prev[qid]} ` : ''}${transcript}`,
            }));
          }
        };
        recognition.start();
        speechRef.current = recognition;
      } else {
        setMicNote('Audio recorded. Live speech-to-text unavailable in this browser — review or type summary below.');
      }
      setRecording(true);
    } catch {
      setMicNote('Microphone unavailable or denied — use the written defense box below.');
      setRecording(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const currentQuestion = questions[activeQuestionIdx];
  const isAudioActive = recording || playingPrompt;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">Live Viva Defense</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">2-minute audio explanation of your FastAPI fix with automatic identifier redaction</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="lg-well font-mono-tabular inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium text-[#464646] dark:text-[#a7a7a7]">
            <Clock className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            {mins}:{secs}
          </span>
          <span className="lg-well inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium text-[#464646] dark:text-[#a7a7a7]">
            <VideoOff className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            Video optional
          </span>
        </div>
      </div>

      <StepRail current="viva" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="bc-enter lg-card rounded-xl p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0dcd4] pb-4 dark:border-[#34312e]">
            <div className="flex flex-wrap gap-2">
              {questions.map((q, idx) => {
                const isSelected = idx === activeQuestionIdx;
                const answered = (responses[q.id] || '').trim().length > 0;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => { setActiveQuestionIdx(idx); setShowSample(false); setRecording(false); setPlayingPrompt(false); }}
                    className={`inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold ${isSelected ? 'lg-pill-dark' : 'lg-pill'}`}
                  >
                    {answered && <CheckCircle2 className="h-3 w-3" strokeWidth={2} aria-hidden="true" />}
                    <span>Question {idx + 1}</span>
                  </button>
                );
              })}
            </div>
            <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">{questions.length ? `${activeQuestionIdx + 1} / ${questions.length}` : '0 / 0'}</span>
          </div>

          {currentQuestion && (
            <div className="mt-5 space-y-4">
              <p className="text-[15px] font-medium leading-relaxed text-[#000000] dark:text-[#e4e4e4]">{currentQuestion.prompt[lang]}</p>

              <div className="lg-well flex flex-col gap-4 rounded-lg p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex h-10 flex-1 items-center gap-1" aria-label={recording ? 'Recording waveform' : playingPrompt ? 'Prompt playback waveform' : 'Audio idle'}>
                  {WAVE_BARS.map((height, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${Math.round(height * 100)}%`, animationDelay: `${(idx % 6) * 110}ms` }}
                      className={`w-1 flex-1 rounded-full transition-colors ${isAudioActive ? 'bc-voice-bar bg-[#eb5e28]' : 'bg-[#d6d0c6] dark:bg-[#403d39]'}`}
                    />
                  ))}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" onClick={() => { setRecording(false); setPlayingPrompt((p) => !p); }} className="lg-pill inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium">
                    {playingPrompt ? <><Square className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" /><span>Stop</span></> : <><Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span>Play prompt</span></>}
                  </button>
                  <button type="button" onClick={toggleRecording} className={`${recording ? 'lg-pill-amber' : 'lg-pill-primary'} inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-semibold`}>
                    {recording ? <><MicOff className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" /><span>Stop rec</span></> : <><Mic className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" /><span>Record</span></>}
                  </button>
                </div>
              </div>
              {micNote && <p className="text-xs text-[#6a655e] dark:text-[#928c84]">{micNote}</p>}

              <div>
                <label htmlFor="viva-response-input" className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">Written defense fallback (low-bandwidth 3G/4G)</label>
                <textarea
                  id="viva-response-input"
                  rows={4}
                  value={responses[currentQuestion.id] || ''}
                  onChange={(e) => setResponses((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))}
                  placeholder="Summarize your reasoning"
                  className="lg-input mt-2 w-full rounded-lg p-3 text-sm text-[#000000] placeholder:text-[#696969] focus:outline-none focus:ring-2 focus:ring-[#575757] dark:text-[#e4e4e4] dark:placeholder:text-[#696969]"
                />
              </div>

              <button type="button" onClick={() => setShowSample((s) => !s)} className="text-xs font-semibold text-[#000000] hover:underline dark:text-[#e4e4e4]">
                {showSample ? 'Hide sample rubric answer' : 'Show sample rubric answer'}
              </button>

              {showSample && (
                <div className="lg-well rounded-lg p-3.5 text-xs leading-relaxed text-[#000000] dark:text-[#d6d6d6]">{currentQuestion.sampleAnswer[lang]}</div>
              )}
            </div>
          )}

          {submitError && <p role="alert" className="mt-4 text-sm text-red-600">{submitError}</p>}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd4] pt-4 dark:border-[#34312e]">
            <Link to="/candidate/workspace" className="lg-pill inline-flex h-8 items-center gap-1.5 px-4 text-xs font-medium">
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Workspace</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  setSubmitError('');
                  try {
                    const redactedPreview = Object.fromEntries(
                      Object.entries(responses).map(([k, v]) => [k, redactPII(v)])
                    );
                    setResponses(redactedPreview);
                    stopCapture();
                    await submitVivaDefense({ answers: redactedPreview, durationUsed: Math.max(1, 120 - secondsLeft) });
                    navigate('/candidate/proof-card');
                  } catch (error) {
                    setSubmitError(error.message || 'Viva submission failed. Please retry.');
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="lg-pill-primary inline-flex h-8 items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>Submit Defense &amp; Proof Card</span>
                {!submitting && <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </section>

        <aside className="lg-card rounded-xl p-5 lg:col-span-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#000000] dark:text-[#e4e4e4]">
            <EyeOff className="h-4 w-4 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
            <span>Redacted transcript</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#575757] dark:text-[#7a7a7a]">Personal names and college mentions are scrubbed before human review.</p>
          <div className="lg-well mt-4 space-y-3 rounded-lg p-3.5 text-xs leading-relaxed">
            {questions.map((q, idx) => {
              const raw = responses[q.id] || '';
              const scrubbed = raw ? redactPII(raw) : 'Awaiting your defense summary...';
              return (
                <div key={q.id} className={idx > 0 ? 'border-t border-[#e0dcd4] pt-3 dark:border-[#34312e]' : ''}>
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#000000] dark:text-[#e4e4e4]">
                    Q{idx + 1} · {liveSession.candidateId}
                  </span>
                  <p className="mt-1 text-[#343434] dark:text-[#a7a7a7]">{scrubbed}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[#e0dcd4] pt-3 text-xs dark:border-[#34312e]">
            <span className="text-[#575757] dark:text-[#7a7a7a]">Status</span>
            <span className="font-medium text-[#000000] dark:text-[#e4e4e4]">{recording ? 'Recording' : playingPrompt ? 'Playing prompt' : 'Standby'}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
