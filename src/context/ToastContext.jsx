import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';

const ToastContext = createContext(null);
const MAX_TOASTS = 4;

const TONE_CONFIG = {
  success: {
    Icon: CheckCircle2,
    rail: 'bg-[#16a34a] dark:bg-[#4ade80]',
    iconWrap: 'bg-[#16a34a]/12 text-[#15803d] dark:bg-[#4ade80]/15 dark:text-[#86efac]',
    progress: 'bg-[#16a34a]/65 dark:bg-[#4ade80]/65',
    defaultDuration: 4800,
    live: 'polite',
  },
  error: {
    Icon: AlertCircle,
    rail: 'bg-[#ca4713] dark:bg-[#ef7f53]',
    iconWrap: 'bg-[#fbdfd4] text-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]',
    progress: 'bg-[#ca4713]/75 dark:bg-[#ef7f53]/75',
    defaultDuration: 0, // Persistent until dismissed so users never miss auth/credential errors
    live: 'assertive',
  },
  warning: {
    Icon: AlertTriangle,
    rail: 'bg-[#b45309] dark:bg-[#fbbf24]',
    iconWrap: 'bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03]/70 dark:text-[#fcd34d]',
    progress: 'bg-[#b45309]/65 dark:bg-[#fbbf24]/65',
    defaultDuration: 6000,
    live: 'polite',
  },
  info: {
    Icon: Info,
    rail: 'bg-[#403d39] dark:bg-[#ccc5b9]',
    iconWrap: 'bg-[#eae8e3] text-[#252422] dark:bg-[#2a2825] dark:text-[#fffcf2]',
    progress: 'bg-[#6a655e]/60 dark:bg-[#ccc5b9]/60',
    defaultDuration: 4600,
    live: 'polite',
  },
};

function ToastCard({ item, onDismiss }) {
  const tone = TONE_CONFIG[item.tone] || TONE_CONFIG.info;
  const Icon = tone.Icon;
  const duration = item.duration ?? tone.defaultDuration;
  const [paused, setPaused] = useState(false);
  const [closing, setClosing] = useState(false);
  const remainingRef = useRef(duration);
  const startedAtRef = useRef(Date.now());
  const timerRef = useRef(null);
  const closeBtnRef = useRef(null);

  const triggerClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => onDismiss(item.id), 170);
  }, [closing, item.id, onDismiss]);

  useEffect(() => {
    if (!duration || duration <= 0 || closing) return undefined;
    if (paused) {
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
      window.clearTimeout(timerRef.current);
      return undefined;
    }
    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(triggerClose, remainingRef.current);
    return () => window.clearTimeout(timerRef.current);
  }, [duration, paused, closing, triggerClose]);

  return (
    <div
      data-toast-id={item.id}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
      className={`bc-toast-card pointer-events-auto relative w-full overflow-hidden rounded-2xl border border-[#d6d0c6] bg-[#fffefc] text-[#252422] shadow-[0_18px_40px_-14px_rgba(37,36,34,0.24)] dark:border-[#403d39] dark:bg-[#1e1d1b] dark:text-[#fffcf2] dark:shadow-[inset_0_1px_0_rgba(255,252,242,0.08),0_22px_48px_-16px_rgba(0,0,0,0.9)] ${
        closing ? 'bc-toast-exit' : 'bc-toast-enter'
      }`}
    >
      <div aria-hidden="true" className={`absolute bottom-0 left-0 top-0 w-1 ${tone.rail}`} />
      <div className="flex items-start gap-3 py-3.5 pl-4 pr-3">
        <span
          className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tone.iconWrap}`}
        >
          <Icon className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="font-display text-[13px] font-semibold leading-snug text-[#252422] dark:text-[#fffcf2]">
            {item.title}
          </p>
          {item.message && (
            <p className="mt-1 text-xs leading-relaxed text-[#6a655e] dark:text-[#b6b2ad]">
              {item.message}
            </p>
          )}
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={triggerClose}
          aria-label="Dismiss notification"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6a655e] transition-colors hover:bg-[#eae8e3] hover:text-[#252422] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] dark:text-[#928c84] dark:hover:bg-[#2a2825] dark:hover:text-[#fffcf2]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
        </button>
      </div>

      {duration > 0 && (
        <div aria-hidden="true" className="h-[2px] w-full bg-[#e0dcd4]/70 dark:bg-[#34312e]/70">
          <div
            className={`bc-toast-progress h-full ${tone.progress}`}
            style={{
              animationDuration: `${duration}ms`,
              animationPlayState: paused || closing ? 'paused' : 'running',
            }}
          />
        </div>
      )}
    </div>
  );
}

let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [livePolite, setLivePolite] = useState('');
  const [liveAssertive, setLiveAssertive] = useState('');
  const regionRef = useRef(null);
  const lastFocusRef = useRef(null);

  const announce = useCallback((text, tone) => {
    const clean = text.trim();
    if (!clean) return;
    if (typeof document !== 'undefined' && typeof document.body?.ariaNotify === 'function') {
      try {
        document.body.ariaNotify(clean, {
          priority: tone === 'error' ? 'high' : 'normal',
        });
        return;
      } catch {
        // Fallback to live region below
      }
    }
    if (tone === 'error') {
      setLiveAssertive('');
      window.setTimeout(() => setLiveAssertive(clean), 20);
    } else {
      setLivePolite('');
      window.setTimeout(() => setLivePolite(clean), 20);
    }
  }, []);

  const dismiss = useCallback((id) => {
    const active = document.activeElement;
    const focusedCard = active?.closest?.('[data-toast-id]');
    const wasInsideDismissed = focusedCard?.getAttribute('data-toast-id') === id;

    setToasts((prev) => {
      const remaining = prev.filter((item) => item.id !== id);
      if (wasInsideDismissed) {
        requestAnimationFrame(() => {
          const nextBtn = regionRef.current?.querySelector('button');
          if (nextBtn) nextBtn.focus();
          else lastFocusRef.current?.focus?.();
        });
      }
      return remaining;
    });
  }, []);

  const show = useCallback(
    (tone, title, message = '', options = {}) => {
      if (typeof document !== 'undefined' && document.activeElement && !regionRef.current?.contains(document.activeElement)) {
        lastFocusRef.current = document.activeElement;
      }
      toastSeq += 1;
      const id = `bc-toast-${toastSeq}`;
      const next = {
        id,
        tone,
        title,
        message,
        duration: options.duration,
      };
      setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), next]);
      announce(message ? `${title}. ${message}` : title, tone);
      return id;
    },
    [announce]
  );

  const api = useMemo(
    () => ({
      show,
      dismiss,
      success: (title, message, options) => show('success', title, message, options),
      error: (title, message, options) => show('error', title, message, options),
      warning: (title, message, options) => show('warning', title, message, options),
      info: (title, message, options) => show('info', title, message, options),
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}

      {/* Accessible screen-reader announcement fallbacks */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {livePolite}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {liveAssertive}
      </div>

      {/* Fixed top-layer-friendly notification stack */}
      <div
        ref={regionRef}
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[calc(100vw-2rem)] max-w-[380px] flex-col gap-2.5 sm:bottom-6 sm:right-6"
      >
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside <ToastProvider>');
  }
  return ctx;
}
