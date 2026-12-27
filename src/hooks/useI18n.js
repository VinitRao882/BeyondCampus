import { createContext, createElement, useContext, useState, useCallback, useMemo, useEffect } from 'react';

const DICTIONARY = {
  en: {
    brand: 'BeyondCampus',
    tagline: 'Judge the skill, not the college',
    teamBadge: 'Team Cryptora · Incursion 2027 · FH-4',
    nav: {
      home: 'Home',
      candidate: 'Candidate',
      reviewer: 'Reviewer',
      recruiter: 'Recruiter',
      comparison: 'Demo',
      ctaPill: 'View Demo',
    },
    status: {
      online: 'Synced',
      offline: 'Saved locally (IndexedDB)',
      saving: 'Saving…',
      savedLocal: 'Saved locally',
    },
    badges: {
      verified: 'Verified',
      flagged: 'Flagged',
      cleared: 'Cleared',
    },
    landing: {
      headline: 'Solve. Defend. Get Shortlisted.',
      subhead:
        'The blind, skill-first way to prove day-one readiness: complete a practical task, defend your work, and get ranked without college bias.',
      ctaStart: 'Start Assessment',
      ctaCompare: 'View 3-Candidate Demo',
      deck: {
        left: {
          moduleLabel: 'Reviewer',
          tag: 'Flag Cleared',
          title: 'Flag Queue',
          subtitle: 'BC-103 · 180-char paste burst',
          fromLabel: 'Flagged',
          fromValue: '180 chars',
          toLabel: 'Outcome',
          toValue: 'Live adapt',
          pills: ['Redacted Transcript', 'Live Adaptation', 'Human Cleared'],
          action: 'Open console',
        },
        center: {
          moduleLabel: 'Candidate',
          tag: '#1 Blind Match',
          title: 'BC-101 · Backend Intern',
          collegeNote: 'Unranked college — hidden until Reveal Gate',
          subtitle: '5 / 5 Hidden Unit Tests Passed',
          metaLabel: 'Rubric score',
          metaValue: '92 / 100',
          cutoffLabel: 'Cutoff 75',
          pills: [
            'Strong FastAPI Fix',
            'Verified Cadence',
            'Clear Viva Defense',
          ],
          action: 'Start assessment',
        },
        right: {
          moduleLabel: 'Recruiter',
          tag: 'Blind Mode',
          title: 'Reveal Gate',
          subtitle: '3-Candidate Blind vs. Résumé',
          fromLabel: 'Résumé #1',
          fromValue: 'BC-102',
          toLabel: 'Blind #1',
          toValue: 'BC-101',
          pills: ['Anonymized IDs', 'JWS Proof Card', 'Consent Gate'],
          action: 'Compare demo',
        },
      },
      roles: {
        candidate: {
          title: 'Candidate PWA',
          desc: 'Solve a practical FastAPI debug task, defend your work, and receive a signed Skill Proof Card.',
          action: 'Open task brief',
        },
        reviewer: {
          title: 'Reviewer Console',
          desc: 'Inspect paste and edit telemetry flags alongside redacted viva transcripts, then clear or uphold.',
          action: 'Open console',
        },
        recruiter: {
          title: 'Recruiter Portal',
          desc: 'Compare the 3-candidate Blind Shortlist against the Résumé Baseline and confirm scores at the Reveal Gate.',
          action: 'Open portal',
        },
      },
    },
    task: {
      backHome: 'Back to Home',
      roleLabel: 'Role',
      durationLabel: 'Duration',
      minutes: 'min',
      stackLabel: 'Stack',
      requirementsTitle: 'Task Requirements',
      hiddenTestsTitle: 'Hidden Unit Tests (Simulated Judge0)',
      offlineNote:
        'Your brief and code edits auto-save locally to IndexedDB every 5 seconds so network drops never lose work.',
      openWorkspace: 'Open Code Workspace',
      cachedBadge: 'Cached offline-ready',
    },
    workspace: {
      backBrief: 'Task Brief',
      editorTitle: 'solution.py (FastAPI)',
      runSubmit: 'Run Tests & Submit',
      running: 'Running hidden tests…',
      resetCode: 'Reset Starter',
      hintToggle: 'Show Hint',
      hideHint: 'Hide Hint',
      nextViva: 'Proceed to Live Viva',
      telemetryTitle: 'Process Telemetry',
      telemetryNote: 'Metadata only — no raw clipboard text or webcam recorded.',
      keystrokesLabel: 'Edits (current 30s)',
      keystrokesTotalLabel: 'Total edits',
      pasteLabel: 'Paste bursts (>40 chars flagged)',
      tabSwitchLabel: 'Tab switches',
      recentEvents: 'Recent Telemetry Events',
      noEvents: 'Start typing or editing to record process telemetry.',
      testResultsTitle: 'Simulated Judge0 Results',
      passed: 'passed',
      restoredNote: 'Restored checkpoint from IndexedDB',
    },
    stub: {
      comingNext: 'Next Build Step',
      stubDesc:
        'Navigation and route wiring are ready. Full interactive workflow will be expanded in the next pass.',
      backHome: 'Back to Home',
    },
  },
  hi: {
    brand: 'BeyondCampus',
    tagline: 'कॉलेज नहीं, कौशल परखें',
    teamBadge: 'टीम क्रिप्टोरा · इन्कर्शन 2027 · FH-4',
    nav: {
      home: 'होम',
      candidate: 'उम्मीदवार',
      reviewer: 'समीक्षक',
      recruiter: 'रिक्रूटर',
      comparison: 'डेमो',
      ctaPill: 'डेमो देखें',
    },
    status: {
      online: 'सिंक्ड',
      offline: 'लोकली सेव (IndexedDB)',
      saving: 'सेव हो रहा है…',
      savedLocal: 'लोकली सेव',
    },
    badges: {
      verified: 'सत्यापित',
      flagged: 'फ़्लैग्ड',
      cleared: 'क्लियर्ड',
    },
    landing: {
      headline: 'हल करें। समझाएँ। शॉर्टलिस्ट हों।',
      subhead:
        'डे-वन कौशल साबित करने का ब्लाइंड और निष्पक्ष तरीका: व्यावहारिक टास्क पूरा करें, अपने कोड का डिफ़ेंस करें और बिना कॉलेज पक्षपात के रैंक पाएँ।',
      ctaStart: 'असेसमेंट शुरू करें',
      ctaCompare: '3-उम्मीदवार डेमो देखें',
      deck: {
        left: {
          moduleLabel: 'समीक्षक',
          tag: 'फ़्लैग क्लियर्ड',
          title: 'फ़्लैग क्यू',
          subtitle: 'BC-103 · 180-अक्षर पेस्ट बर्स्ट',
          fromLabel: 'फ़्लैग',
          fromValue: '180 अक्षर',
          toLabel: 'निर्णय',
          toValue: 'लाइव सफल',
          pills: ['गोपनीय ट्रांसक्रिप्ट', 'लाइव अनुकूलन', 'ह्यूमन क्लियर्ड'],
          action: 'कंसोल खोलें',
        },
        center: {
          moduleLabel: 'उम्मीदवार',
          tag: '#1 ब्लाइंड मैच',
          title: 'BC-101 · बैकएंड इंटर्न',
          collegeNote: 'अनरैंक्ड कॉलेज — रिवील गेट तक छिपा',
          subtitle: '5 / 5 हिडन यूनिट टेस्ट पास',
          metaLabel: 'रुब्रिक स्कोर',
          metaValue: '92 / 100',
          cutoffLabel: 'कटऑफ़ 75',
          pills: [
            'सटीक FastAPI फ़िक्स',
            'सत्यापित एडिट गति',
            'स्पष्ट वाइवा डिफ़ेंस',
          ],
          action: 'असेसमेंट शुरू करें',
        },
        right: {
          moduleLabel: 'रिक्रूटर',
          tag: 'ब्लाइंड मोड',
          title: 'रिवील गेट',
          subtitle: '3-उम्मीदवार ब्लाइंड बनाम रिज़्यूमे',
          fromLabel: 'रिज़्यूमे #1',
          fromValue: 'BC-102',
          toLabel: 'ब्लाइंड #1',
          toValue: 'BC-101',
          pills: ['गुमनाम आईडी', 'JWS प्रूफ़ कार्ड', 'सहमति गेट'],
          action: 'डेमो तुलना करें',
        },
      },
      roles: {
        candidate: {
          title: 'उम्मीदवार PWA',
          desc: 'वास्तविक FastAPI डीबग टास्क हल करें, अपना काम डिफ़ेंड करें और हस्ताक्षरित स्किल प्रूफ़ कार्ड पाएँ।',
          action: 'टास्क ब्रीफ़ खोलें',
        },
        reviewer: {
          title: 'समीक्षक कंसोल',
          desc: 'पेस्ट और एडिट टेलीमेट्री फ़्लैग तथा गोपनीय जानकारी हटाई गई वाइवा ट्रांसक्रिप्ट जाँचें।',
          action: 'कंसोल खोलें',
        },
        recruiter: {
          title: 'रिक्रूटर पोर्टल',
          desc: '3-उम्मीदवार ब्लाइंड शॉर्टलिस्ट की तुलना रिज़्यूमे बेसलाइन से करें और रिवील गेट पर स्कोर लॉक करें।',
          action: 'पोर्टल खोलें',
        },
      },
    },
    task: {
      backHome: 'होम पर लौटें',
      roleLabel: 'भूमिका',
      durationLabel: 'अवधि',
      minutes: 'मिनट',
      stackLabel: 'स्टैक',
      requirementsTitle: 'टास्क की आवश्यकताएँ',
      hiddenTestsTitle: 'छिपे हुए यूनिट टेस्ट (सिमुलेटेड Judge0)',
      offlineNote:
        'आपका टास्क और कोड हर 5 सेकंड में लोकल IndexedDB में ऑटो-सेव होता है ताकि नेटवर्क जाने पर भी काम न खोए।',
      openWorkspace: 'कोड वर्कस्पेस खोलें',
      cachedBadge: 'ऑफ़लाइन-रेडी कैश्ड',
    },
    workspace: {
      backBrief: 'टास्क ब्रीफ़',
      editorTitle: 'solution.py (FastAPI)',
      runSubmit: 'टेस्ट चलाएँ और सबमिट करें',
      running: 'टेस्ट चल रहे हैं…',
      resetCode: 'कोड रीसेट करें',
      hintToggle: 'संकेत देखें',
      hideHint: 'संकेत छिपाएँ',
      nextViva: 'लाइव वाइवा पर जाएँ',
      telemetryTitle: 'प्रोसेस टेलीमेट्री',
      telemetryNote: 'केवल मेटाडेटा — क्लिपबोर्ड टेक्स्ट या वेबकैम रिकॉर्ड नहीं होता।',
      keystrokesLabel: 'एडिट्स (मौजूदा 30s)',
      keystrokesTotalLabel: 'कुल एडिट्स',
      pasteLabel: 'पेस्ट बर्स्ट (>40 अक्षर फ़्लैग)',
      tabSwitchLabel: 'टैब स्विच',
      recentEvents: 'हाल की टेलीमेट्री घटनाएँ',
      noEvents: 'टेलीमेट्री रिकॉर्ड करने के लिए कोड एडिट करें।',
      testResultsTitle: 'सिमुलेटेड Judge0 परिणाम',
      passed: 'पास',
      restoredNote: 'IndexedDB से पिछला चेकपॉइंट रीस्टोर किया गया',
    },
    stub: {
      comingNext: 'अगला चरण',
      stubDesc:
        'नेविगेशन और रूट तैयार हैं। पूरा इंटरैक्टिव फ़्लो अगले चरण में जोड़ा जाएगा।',
      backHome: 'होम पर लौटें',
    },
  },
};

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem('bc_lang') === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const toggleLang = useCallback(() => {
    setLang((prev) => {
      const next = prev === 'en' ? 'hi' : 'en';
      try {
        localStorage.setItem('bc_lang', next);
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
      return next;
    });
  }, []);

  const changeLang = useCallback((nextLang) => {
    const normalized = nextLang === 'hi' ? 'hi' : 'en';
    setLang(normalized);
    try {
      localStorage.setItem('bc_lang', normalized);
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang: changeLang,
      toggleLang,
      t: DICTIONARY[lang],
    }),
    [lang, changeLang, toggleLang]
  );

  return createElement(I18nContext.Provider, { value }, children);
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside <I18nProvider>');
  }
  return ctx;
}
