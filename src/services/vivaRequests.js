// AbortSignal.timeout is absent on older mobile browsers. A normal
// AbortController + timer has wider support and is cleaned up on every path.
export async function withRequestDeadline(request, milliseconds, externalSignal) {
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort();
  if (externalSignal?.aborted) cancel();
  else externalSignal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => { timedOut = true; cancel(); }, milliseconds);
  try {
    return await request(controller.signal);
  } catch (error) {
    if (timedOut) throw Object.assign(new Error('Request timed out'), { name: 'TimeoutError' });
    throw error;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', cancel);
  }
}

export async function withVivaDeadline(request, milliseconds, externalSignal) {
  try {
    return await withRequestDeadline(request, milliseconds, externalSignal);
  } catch (error) {
    if (externalSignal?.aborted) throw error;
    if (error?.name === 'TimeoutError') throw new Error('Viva request timed out. Please retry.');
    if (error instanceof TypeError) throw new Error('Could not connect to the viva service. Check your internet connection and retry.');
    throw error;
  }
}

export function normalizeVivaQuestions(data) {
  if (!Array.isArray(data?.questions) || !data.questions.length) {
    throw new Error('No viva questions were returned. Reload questions to retry.');
  }
  const seen = new Set();
  const questions = data.questions.map(question => {
    const prompt = question?.prompt;
    const valid = typeof prompt === 'string' ? prompt.trim() : ['en', 'hi'].some(lang => typeof prompt?.[lang] === 'string' && prompt[lang].trim());
    if (!valid || typeof question.id !== 'string' || !question.id || seen.has(question.id)) {
      throw new Error('Invalid viva questions received. Reload questions to retry.');
    }
    seen.add(question.id);
    return question;
  });
  return { ...data, questions };
}
