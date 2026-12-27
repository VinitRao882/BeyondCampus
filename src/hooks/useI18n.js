import { createContext, createElement, useContext, useState, useCallback, useMemo } from 'react';

const DICTIONARY = {
  en: {
    brand: 'BeyondCampus',
    tagline: 'Judge the skill, not the college.',
    teamBadge: 'Team Cryptora · Incursion 2027 · FH-4',
    nav: {
      home: 'Home',
      candidate: 'Candidate PWA',
      reviewer: 'Reviewer',
      recruiter: 'Recruiter',
      comparison: 'Demo Compare',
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
      eyebrow: 'Track 3: Final Hour · Proof Over Pedigree',
      headline: 'Blind, skill-first hiring built for real day-one work.',
      subhead:
        'Graduates are evaluated on practical debugging tasks, lightweight process telemetry, and a 2-minute defense — never college tags or résumés.',
      ctaStart: 'Start Candidate Task',
      ctaCompare: 'View Résumé vs. Blind Demo',
      chooseRole: 'Choose a workspace to explore',
      roles: {
        candidate: {
          title: 'Candidate PWA',
          desc: 'Offline-resilient FastAPI debugging task with EN/HI toggle, live telemetry, and Judge0 simulation.',
          action: 'Open Task Brief',
        },
        reviewer: {
          title: 'Reviewer Console',
          desc: 'Inspect paste/edit timelines, review redacted transcripts, and Clear or Uphold flagged submissions.',
          action: 'Open Console',
        },
        recruiter: {
          title: 'Recruiter Portal',
          desc: 'View the blind shortlist, compare Résumé Baseline vs. Blind Shortlist, and unlock the Reveal Gate.',
          action: 'Open Portal',
        },
      },
      stats: {
        bundle: 'Sub-150 KB',
        bundleLabel: 'Lean 3G/4G first load',
        webcam: 'No Webcam',
        webcamLabel: 'Metadata-only telemetry',
        blind: '100% Blind',
        blindLabel: 'Identity behind Reveal Gate',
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
    tagline: 'कॉलेज नहीं, कौशल परखें।',
    teamBadge: 'टीम क्रिप्टोरा · इन्कर्शन 2027 · FH-4',
    nav: {
      home: 'होम',
      candidate: 'उम्मीदवार PWA',
      reviewer: 'समीक्षक',
      recruiter: 'रिक्रूटर',
      comparison: 'डेमो तुलना',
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
      eyebrow: 'ट्रैक 3: फ़ाइनल आवर · डिग्री नहीं, प्रमाण',
      headline: 'असली डे-वन काम पर आधारित ब्लाइंड, स्किल-फ़र्स्ट हायरिंग।',
      subhead:
        'ग्रेजुएट्स का मूल्यांकन व्यावहारिक डीबगिंग टास्क, हल्की प्रोसेस टेलीमेट्री और 2-मिनट के डिफ़ेंस से होता है — कॉलेज टैग या रिज़्यूमे से नहीं।',
      ctaStart: 'उम्मीदवार टास्क शुरू करें',
      ctaCompare: 'रिज़्यूमे बनाम ब्लाइंड डेमो देखें',
      chooseRole: 'एक्सप्लोर करने के लिए रोल चुनें',
      roles: {
        candidate: {
          title: 'उम्मीदवार PWA',
          desc: 'EN/HI टॉगल, लाइव टेलीमेट्री और Judge0 सिमुलेशन के साथ ऑफ़लाइन-सक्षम FastAPI डीबगिंग टास्क।',
          action: 'टास्क ब्रीफ़ खोलें',
        },
        reviewer: {
          title: 'समीक्षक कंसोल',
          desc: 'पेस्ट/एडिट टाइमलाइन देखें, गोपनीय जानकारी हटाई गई ट्रांसक्रिप्ट पढ़ें और फ़्लैग क्लियर या अपहोल्ड करें।',
          action: 'कंसोल खोलें',
        },
        recruiter: {
          title: 'रिक्रूटर पोर्टल',
          desc: 'ब्लाइंड शॉर्टलिस्ट देखें, रिज़्यूमे बनाम ब्लाइंड तुलना करें और रिवील गेट अनलॉक करें।',
          action: 'पोर्टल खोलें',
        },
      },
      stats: {
        bundle: '<150 KB',
        bundleLabel: 'तेज़ 3G/4G फ़र्स्ट लोड',
        webcam: 'नो वेबकैम',
        webcamLabel: 'केवल मेटाडेटा टेलीमेट्री',
        blind: '100% ब्लाइंड',
        blindLabel: 'पहचान रिवील गेट के पीछे',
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

  const value = useMemo(
    () => ({
      lang,
      setLang,
      toggleLang,
      t: DICTIONARY[lang],
    }),
    [lang, toggleLang]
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
