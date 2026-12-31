import { useEffect, useState } from 'react';

/**
 * Accessible typewriter headline that smoothly cycles through phrases.
 * Resets cleanly when language/phrases change and honors prefers-reduced-motion.
 */
export default function TypewriterHeadline({ phrases = [], fallback = '' }) {
  const safePhrases = phrases.length > 0 ? phrases : [fallback];
  const phraseKey = safePhrases.join('||');

  const [prefersReduced, setPrefersReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setPrefersReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Reset to start when phrases change (e.g. EN <-> HI switch)
  useEffect(() => {
    setPhraseIdx(0);
    setCharCount(0);
    setDeleting(false);
  }, [phraseKey]);

  useEffect(() => {
    if (prefersReduced) return undefined;

    const current = safePhrases[phraseIdx % safePhrases.length] || '';
    let delay = 52;

    if (!deleting && charCount < current.length) {
      delay = 48;
    } else if (!deleting && charCount === current.length) {
      delay = 1900;
    } else if (deleting && charCount > 0) {
      delay = 28;
    } else if (deleting && charCount === 0) {
      delay = 260;
    }

    const timer = window.setTimeout(() => {
      if (!deleting && charCount < current.length) {
        setCharCount((c) => c + 1);
      } else if (!deleting && charCount === current.length) {
        setDeleting(true);
      } else if (deleting && charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setDeleting(false);
        setPhraseIdx((i) => (i + 1) % safePhrases.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [charCount, deleting, phraseIdx, prefersReduced, safePhrases]);

  const activeText = prefersReduced
    ? safePhrases[0]
    : (safePhrases[phraseIdx % safePhrases.length] || '').slice(0, charCount);

  return (
    <h1 aria-label={safePhrases[0] || fallback} className="bc-enter font-display flex min-h-[2.3em] items-center justify-center text-[38px] font-semibold leading-[1.08] tracking-[-0.03em] sm:min-h-[1.35em] sm:text-[52px] lg:text-[60px]">
      <span className="sr-only">{safePhrases[0]}</span>
      <span aria-hidden="true" className="inline-flex flex-wrap items-center justify-center">
        <span className="bg-gradient-to-r from-[#252422] via-[#b83c0c] to-[#eb5e28] bg-clip-text text-transparent dark:from-[#fffcf2] dark:via-[#f7bfa9] dark:to-[#eb5e28]">
          {activeText || '\u00A0'}
        </span>
        {!prefersReduced && (
          <span className="bc-caret ml-1 inline-block h-[0.86em] w-[3px] shrink-0 rounded-full bg-[#eb5e28] align-middle sm:w-[4px] dark:bg-[#ef7f53]" />
        )}
      </span>
    </h1>
  );
}
