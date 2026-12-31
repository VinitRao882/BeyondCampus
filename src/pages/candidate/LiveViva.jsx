import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  MicOff,
  VideoOff,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  EyeOff,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import {
  evaluateVivaAnswers,
  generateVivaQuestions,
  USE_MOCK_API,
} from '../../services/api';
import { redactPII } from '../../services/proof';
import StepRail from '../../components/StepRail';
import { speechRecognitionConstructor, createVivaVoice } from '../../services/vivaVoice';

const WAVE_BARS = [0.38, 0.72, 0.52, 0.88, 0.62, 0.84, 0.44, 0.94, 0.58, 0.76, 0.42, 0.8, 0.56, 0.68, 0.36, 0.86, 0.5, 0.74, 0.44, 0.64, 0.34, 0.58, 0.38, 0.48];

export default function LiveViva() {
  const { liveSession, submitVivaDefense } = useBeyondCampus();
  // Never retain questions/answers from a different assessment.
  return <VivaSession key={liveSession.testReport?.submissionId || 'no-assessment'} liveSession={liveSession} submitVivaDefense={submitVivaDefense} />;
}

function VivaSession({ liveSession, submitVivaDefense }) {
  const { lang, t, l } = useI18n();
  const session = liveSession;
  const [questions, setQuestions] = useState([]);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState(() => liveSession.vivaAnswers || {});
  const [questionMeta, setQuestionMeta] = useState(null);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [evaluation, setEvaluation] = useState(
    () => liveSession.vivaResult || null
  );
  const [voiceState, setVoiceState] = useState({ id: null, phase: 'idle' });
  const [voiceError, setVoiceError] = useState('');
  const voiceRef = useRef(null);
  const questionRequest = useRef(null);
  const [submitError, setSubmitError] = useState('');
  const SpeechRecognitionAPI = speechRecognitionConstructor();

  useEffect(() => {
    const controller = createVivaVoice({
      Recognition: speechRecognitionConstructor(),
      onState: (id, phase) => setVoiceState({ id, phase }),
      onError: setVoiceError,
      onTranscript: (questionId, transcript) => setAnswers(prev => ({
        ...prev,
        [questionId]: [prev[questionId], transcript].filter(Boolean).join(' '),
      })),
    });
    voiceRef.current = controller;
    return () => {
      controller.dispose();
      voiceRef.current = null;
    };
  }, []);

  const loadQuestions = useCallback(async () => {
    questionRequest.current?.abort();
    const request = new AbortController();
    questionRequest.current = request;
    setLoadingQuestions(true);
    setSubmitError('');
    voiceRef.current?.dispose();
    setVoiceState({ id: null, phase: 'idle' });
    setVoiceError('');
    try {
      if (!session.testReport?.submissionId) throw new Error('Run and submit a coding assessment first, then return to Live Viva.');
      const data = await generateVivaQuestions({
        taskId: session.testReport.taskId,
        code: session.code,
        testReport: session.testReport,
        telemetryLogs: session.telemetryLogs,
        lang,
        signal: request.signal,
      });
      if (request.signal.aborted) return;
      setQuestions(data.questions);
      setActiveQuestionIdx(idx => Math.min(idx, data.questions.length - 1));
      // The backend returns the same stored questions, so a retry must not
      // erase already typed or dictated answers.
      setQuestionMeta({ engine: data.engine, model: data.model, note: data.note });
    } catch (error) {
      if (request.signal.aborted) return;
      setQuestions([]);
      setSubmitError(error.message || 'Questions unavailable. Reload questions to retry.');
    } finally {
      if (!request.signal.aborted) setLoadingQuestions(false);
    }
  }, [lang, session.code, session.telemetryLogs, session.testReport]);

  useEffect(() => {
    loadQuestions();
    return () => {
      questionRequest.current?.abort();
      voiceRef.current?.dispose();
    };
  }, [loadQuestions]);

  const toggleMic = (questionId) => {
    if (voiceState.id === questionId) {
      voiceRef.current?.stop();
      return;
    }
    if (voiceState.id || submitting) return;
    setVoiceError('');
    voiceRef.current?.start(questionId, lang);
  };

  const handleSubmitDefense = async () => {
    if (submitting || loadingQuestions || voiceState.id || questions.length === 0) return;
    if (questions.some(q => !(answers[q.id] || '').trim())) { setSubmitError('Answer both questions before submitting.'); return; }
    if (!liveSession.testReport?.submissionId) { setSubmitError('Run the coding assessment before submitting your viva.'); return; }
    setSubmitting(true);
    setSubmitError('');
    try {
      const redactedAnswers = Object.fromEntries(
        Object.entries(answers).map(([k, v]) => [k, redactPII(v)])
      );
      setAnswers(redactedAnswers);
      const result = USE_MOCK_API ? await evaluateVivaAnswers({
        taskId: session.testReport?.taskId || 'task-fastapi-001',
        code: session.code,
        testReport: session.testReport,
        telemetryLogs: session.telemetryLogs,
        questions,
        answers: redactedAnswers,
        lang,
      }) : {};
      const canonical = await submitVivaDefense({ answers: redactedAnswers, durationUsed: 60, evaluation: result });
      setEvaluation(canonical);
    } catch (error) {
      setSubmitError(error.message || 'Viva submission failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const feedbackById = Object.fromEntries(
    (evaluation?.feedback || []).map((item) => [item.id, item])
  );
  const currentQuestion = questions[activeQuestionIdx] || questions[0] || null;
  const currentFeedback = currentQuestion ? feedbackById[currentQuestion.id] : null;
  const isListeningCurrent = currentQuestion && voiceState.id === currentQuestion.id;
  const voiceBusy = Boolean(voiceState.id);
  const voiceStatus = voiceState.phase === 'starting' ? t.viva.voiceStarting : voiceState.phase === 'stopping' ? t.viva.voiceStopping : t.viva.statusRecording;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">
            {t.viva.title}
          </h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">
            {t.viva.subtitle}<br />{lang === 'hi' ? 'लगभग 2 मिनट। आप बोलकर या टाइप करके जवाब दे सकते हैं।' : 'About 2 minutes. You can speak or type your answers.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="lg-well inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium text-[#000000] dark:text-[#e4e4e4]">
            <Sparkles className="h-3 w-3 text-[#eb5e28]" strokeWidth={1.6} aria-hidden="true" />
            {questionMeta?.engine === 'gemini'
              ? (lang === 'hi' ? 'AI कोड डिफ़ेंस' : 'AI Code Defense')
              : lang === 'hi'
              ? 'विकास प्रश्न (AI नहीं)'
              : questionMeta?.engine ? 'Development prompts (not AI)' : 'Loading prompts'}
          </span>
          <span className="lg-well inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium text-[#464646] dark:text-[#a7a7a7]">
            <VideoOff className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            {t.viva.videoOptional}
          </span>
          <button
            type="button"
            onClick={() => loadQuestions()}
            disabled={loadingQuestions || voiceBusy || submitting}
            className="lg-pill inline-flex h-7 items-center gap-1.5 px-3 text-[11px] font-medium disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${loadingQuestions ? 'animate-spin' : ''}`} strokeWidth={1.6} aria-hidden="true" />
            <span>{lang === 'hi' ? 'नए प्रश्न' : 'Reload questions'}</span>
          </button>
        </div>
      </div>

      <StepRail current="viva" />

      {questionMeta?.note && (
        <p className="mb-4 rounded-xl border border-dashed border-[#ca4713] bg-[#fbdfd4]/45 px-4 py-2.5 text-xs text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205]/45 dark:text-[#f7bfa9]">
          {l(questionMeta.note)}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="bc-enter lg-card rounded-xl p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0dcd4] pb-4 dark:border-[#34312e]">
            <div className="flex flex-wrap gap-2">
              {questions.map((q, idx) => {
                const isSelected = idx === activeQuestionIdx;
                const answered = (answers[q.id] || '').trim().length > 0;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setActiveQuestionIdx(idx)}
                    disabled={voiceBusy || submitting}
                    className={`inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold ${isSelected ? 'lg-pill-dark' : 'lg-pill'}`}
                  >
                    {answered && <CheckCircle2 className="h-3 w-3" strokeWidth={2} aria-hidden="true" />}
                    <span>{t.viva.questionLabel} {idx + 1}</span>
                  </button>
                );
              })}
            </div>
            <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">
              {questions.length ? `${activeQuestionIdx + 1} / ${questions.length}` : '0 / 0'}
            </span>
          </div>

          {loadingQuestions ? (
            <div className="mt-5 flex items-center justify-center gap-2 rounded-lg border border-[#e0dcd4] bg-[#f5f3f1] p-10 text-xs text-[#575757] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#a7a7a7]">
              <Loader2 className="h-4 w-4 animate-spin text-[#eb5e28]" aria-hidden="true" />
              <span>{lang === 'hi' ? 'आपके कोड के आधार पर वाइवा प्रश्न तैयार हो रहे हैं…' : 'Generating code-specific viva questions…'}</span>
            </div>
          ) : currentQuestion ? (
            <div className="mt-5 space-y-4">
              <div>
                {currentQuestion.focus && (
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#eb5e28]">
                    {l(currentQuestion.focus)}
                  </p>
                )}
                <p className="mt-1 text-[15px] font-medium leading-relaxed text-[#000000] dark:text-[#e4e4e4]">
                  {l(currentQuestion.prompt)}
                </p>
              </div>

              <div className="lg-well flex flex-col gap-4 rounded-lg p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex h-10 flex-1 items-center gap-1" aria-label={isListeningCurrent ? voiceStatus : t.viva.statusStandby}>
                  {WAVE_BARS.map((height, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${Math.round(height * 100)}%`, animationDelay: `${(idx % 6) * 110}ms` }}
                      className={`w-1 flex-1 rounded-full transition-colors ${isListeningCurrent ? 'bc-voice-bar bg-[#eb5e28]' : 'bg-[#d6d0c6] dark:bg-[#403d39]'}`}
                    />
                  ))}
                </div>
                {SpeechRecognitionAPI && (
                  <button
                    type="button"
                    onClick={() => toggleMic(currentQuestion.id)}
                    disabled={submitting || voiceState.phase === 'stopping' || (voiceBusy && !isListeningCurrent)}
                    className={`${isListeningCurrent ? 'lg-pill-amber' : 'lg-pill-primary'} inline-flex h-8 shrink-0 items-center gap-1.5 px-3.5 text-xs font-semibold`}
                  >
                    {isListeningCurrent ? (
                      <>
                        <MicOff className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        <span>{voiceState.phase === 'stopping' ? t.viva.voiceStopping : t.viva.stopRec}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        <span>{t.viva.record}</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <p role={voiceError ? 'alert' : 'status'} className="text-xs text-[#575757] dark:text-[#a7a7a7]">
                {!SpeechRecognitionAPI ? t.viva.voiceErrors.unsupported : voiceError
                  ? (t.viva.voiceErrors[voiceError] || t.viva.voiceErrors.unknown)
                  : isListeningCurrent ? voiceStatus : t.viva.voiceHelp}
              </p>

              <div>
                <label htmlFor="viva-response-input" className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">
                  {t.viva.writtenFallbackLabel}
                </label>
                <textarea
                  id="viva-response-input"
                  rows={4}
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))}
                  placeholder={t.viva.answerPlaceholder}
                  className="lg-input mt-2 w-full rounded-lg p-3 text-sm text-[#000000] placeholder:text-[#696969] focus:outline-none focus:ring-2 focus:ring-[#575757] dark:text-[#e4e4e4] dark:placeholder:text-[#696969]"
                />
              </div>

              {currentFeedback && (
                <div className="lg-well rounded-lg p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#000000] dark:text-[#e4e4e4]">{lang === 'hi' ? 'AI फ़ीडबैक' : 'AI Feedback'}</span>
                    <span className={`font-mono-tabular rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      currentFeedback.score >= 75
                        ? 'bg-[#16a34a]/15 text-[#15803d] dark:text-[#86efac]'
                        : 'bg-[#ca4713]/15 text-[#652309] dark:text-[#f7bfa9]'
                    }`}>
                      {currentFeedback.score}/100
                    </span>
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-[#15803d] dark:text-[#86efac]">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{l(currentFeedback.strengths)}</span>
                  </p>
                  <p className="mt-1 flex items-start gap-1.5 text-[#652309] dark:text-[#f7bfa9]">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{l(currentFeedback.gaps)}</span>
                  </p>
                  {currentFeedback.followUp && (
                    <p className="mt-1.5 text-[#575757] dark:text-[#8f8f8f]">
                      {lang === 'hi' ? 'अगला प्रश्न:' : 'Follow-up:'} {l(currentFeedback.followUp)}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : null}

          {submitError && <p role="alert" className="mt-4 text-sm text-red-600">{submitError}</p>}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd4] pt-4 dark:border-[#34312e]">
            <Link to="/candidate/workspace" className="lg-pill inline-flex h-8 items-center gap-1.5 px-4 text-xs font-medium">
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>{t.viva.workspaceBtn}</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSubmitDefense}
                disabled={submitting || loadingQuestions || voiceBusy || questions.length === 0}
                className="lg-pill-primary inline-flex h-8 items-center gap-1.5 px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>{t.viva.submitting}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                    <span>{t.viva.submitDefense}</span>
                  </>
                )}
              </button>
              <Link to="/candidate/proof-card" className="lg-pill-dark inline-flex h-8 items-center gap-1.5 px-4 text-xs font-semibold">
                <span>{t.viva.viewProofCard}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {evaluation && (
            <div className="lg-well mt-5 rounded-xl border border-[#eb5e28]/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#eb5e28]">
                    {l(evaluation.defenseRating)} ·{' '}
                    {evaluation.engine === 'gemini'
                      ? (lang === 'hi' ? 'AI रूब्रिक मूल्यांकन' : 'AI Rubric')
                      : lang === 'hi'
                      ? 'मानक रूब्रिक (AI नहीं)'
                      : 'Structured rubric (not AI)'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#252422] dark:text-[#e4e4e4]">
                    {evaluation.vivaSummary}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-center">
                  <div className="rounded-lg border border-[#e0dcd4] bg-white px-3 py-1.5 dark:border-[#34312e] dark:bg-[#1e1e1e]">
                    <span className="block text-[10px] uppercase tracking-wider text-[#575757] dark:text-[#7a7a7a]">{lang === 'hi' ? 'डिफ़ेंस' : 'Defense'}</span>
                    <span className="font-mono-tabular text-base font-semibold text-[#000000] dark:text-[#e4e4e4]">{evaluation.defenseScore}</span>
                  </div>
                  <div className="rounded-lg border border-[#e0dcd4] bg-white px-3 py-1.5 dark:border-[#34312e] dark:bg-[#1e1e1e]">
                    <span className="block text-[10px] uppercase tracking-wider text-[#575757] dark:text-[#7a7a7a]">{lang === 'hi' ? 'रूब्रिक' : 'Rubric'}</span>
                    <span className="font-mono-tabular text-base font-semibold text-[#eb5e28]">{evaluation.combinedRubricScore}</span>
                  </div>
                </div>
              </div>
              {evaluation.trustSignals && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#e0dcd4] pt-3 text-[11px] text-[#464646] dark:border-[#34312e] dark:text-[#a7a7a7]">
                  <span className="font-mono-tabular rounded-full border border-[#d6d0c6] bg-white px-2.5 py-0.5 font-semibold text-[#000000] dark:border-[#34312e] dark:bg-[#1e1e1e] dark:text-[#e4e4e4]">
                    {lang === 'hi' ? 'ट्रस्ट:' : 'Trust:'} {typeof evaluation.trustSignals.trustScore === "number" ? evaluation.trustSignals.trustScore + "/100 · " : ""}{evaluation.trustSignals.status}
                  </span>
                  {evaluation.trustSignals.cadenceProfile && <span>{lang === 'hi' ? 'कैडेंस:' : 'Cadence:'} {evaluation.trustSignals.cadenceProfile}</span>}
                  <span>· {evaluation.trustSignals.reviewRecommendation}</span>
                </div>
              )}
              {evaluation.fallbackReason && (
                <p className="mt-2 text-[11px] text-[#652309] dark:text-[#f7bfa9]">Note: {evaluation.fallbackReason}</p>
              )}
            </div>
          )}
        </section>

        <aside className="lg-card rounded-xl p-5 lg:col-span-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#000000] dark:text-[#e4e4e4]">
            <EyeOff className="h-4 w-4 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
            <span>{t.viva.transcriptHeading}</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#575757] dark:text-[#7a7a7a]">
            {t.viva.scrubNote}
          </p>
          <div className="lg-well mt-4 space-y-2.5 rounded-lg p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#575757] dark:text-[#7a7a7a]">{lang === 'hi' ? 'उत्तर दिए गए' : 'Answered'}</span>
              <span className="font-mono-tabular font-semibold text-[#000000] dark:text-[#e4e4e4]">
                {questions.filter((q) => (answers[q.id] || '').trim().length > 0).length} / {questions.length}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[#e0dcd4] pt-2.5 dark:border-[#34312e]">
              <span className="text-[#575757] dark:text-[#7a7a7a]">{t.viva.statusLabel}</span>
              <span className="font-medium text-[#000000] dark:text-[#e4e4e4]">
                {isListeningCurrent
                  ? voiceStatus
                  : submitting
                  ? t.viva.submitting
                  : evaluation
                  ? (lang === 'hi' ? 'समीक्षित' : 'Reviewed')
                  : t.viva.statusStandby}
              </span>
            </div>
            {session.testReport && (
              <div className="flex items-center justify-between gap-2 border-t border-[#e0dcd4] pt-2.5 dark:border-[#34312e]">
                <span className="text-[#575757] dark:text-[#7a7a7a]">{lang === 'hi' ? 'कोडिंग स्कोर' : 'Coding score'}</span>
                <span className="font-mono-tabular font-semibold text-[#000000] dark:text-[#e4e4e4]">
                  {session.testReport.codingScore ?? 0}/100
                </span>
              </div>
            )}
          </div>
          {evaluation && Object.keys(answers || {}).length > 0 ? (
            <div className="lg-well mt-3 space-y-2.5 rounded-lg p-3.5 text-[11px] leading-relaxed text-[#343434] dark:text-[#a7a7a7]">
              {questions.map((q, idx) => (
                <div key={q.id} className={idx > 0 ? 'border-t border-[#e0dcd4] pt-2.5 dark:border-[#34312e]' : ''}>
                  <p className="font-semibold text-[#252422] dark:text-[#fffcf2]">
                    {t.viva.questionLabel} {idx + 1}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words">
                    {redactPII(answers[q.id] || '—')}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="lg-well mt-3 rounded-lg p-3.5 text-[11px] leading-relaxed text-[#343434] dark:text-[#a7a7a7]">
              {t.viva.sampleQuote1Pre}{' '}
              <span className="font-mono-tabular rounded border border-[#9a9a9a] bg-[#ffffff] px-1.5 py-0.5 text-[10px] font-semibold text-[#000000] dark:border-[#464646] dark:bg-[#1d1d1d] dark:text-[#e4e4e4]">
                {t.viva.sampleRedactedTag}
              </span>
              {t.viva.sampleQuote1Post}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
