import { createContext, createElement, useContext, useState, useCallback, useMemo } from 'react';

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
      headline: 'Judge the skill, not the college',
      subhead:
        'Graduates solve practical debugging tasks with metadata-only telemetry and a two-minute defense. Employers shortlist on anonymous IDs on any 3G or 4G connection.',
      ctaStart: 'Open Candidate Workspace',
      ctaCompare: '3-Candidate Blind vs. Résumé Demo',
      ledger: {
        title: 'Blind shortlist ledger',
        task: 'Python Backend Intern',
        cutoff: 'Cutoff',
        maskedNote: 'Identities masked',
        colRank: '#',
        colId: 'Candidate ID',
        colTests: 'Tests',
        colScore: 'Score',
        colStatus: 'Decision',
        hiddenCollege: 'College hidden',
        shortlisted: 'Shortlisted',
        cleared: 'Cleared',
        belowCutoff: 'Not shortlisted',
        footerLock: 'Names and colleges stay behind the Reveal Gate',
        footerLink: 'Compare vs. résumé',
      },
      proofStrip: [
        '3G-Resilient PWA',
        'EN / HI MVP',
        'No Webcam Proctoring',
        'JWS Skill Proof',
      ],
      howItWorks: {
        heading: 'How blind hiring works',
        subhead: 'Swipe or step through the four-stage verification flow',
        prevAria: 'Previous step',
        nextAria: 'Next step',
        pauseLabel: 'Auto-glide paused',
        steps: [
          {
            num: '01',
            title: '3G-Resilient Task Entry',
            desc: 'Lightweight FastAPI brief caches locally in IndexedDB with EN/HI switching so dropped connections never erase work.',
            to: '/candidate/task',
            cta: 'View task brief',
            visual: {
              tag: 'IndexedDB · 5s auto-save',
              rowA: 'GET /users/{id}/invoice-summary',
              rowB: 'Synced locally · EN / हिं',
            },
          },
          {
            num: '02',
            title: 'Proof-of-Process Telemetry',
            desc: 'Tracks edit cadence, paste bursts over 40 characters, and tab switches as metadata only — no webcam or clipboard text.',
            to: '/candidate/workspace',
            cta: 'Try workspace',
            visual: {
              tag: 'Metadata only · No webcam',
              metricA: 'Edits / 30s',
              metricB: 'Paste >40 ch',
              metricC: 'Tab switches',
            },
          },
          {
            num: '03',
            title: 'AI "Defend Your Work" Viva',
            desc: 'A focused two-minute voice or text defense verifies real understanding of the fix; video remains completely optional.',
            to: '/candidate/viva',
            cta: 'Preview viva',
            visual: {
              tag: '2-min defense · Voice / text',
              prompt: 'Why HTTP 404 instead of 500?',
              answer: 'HTTPException guards missing key',
            },
          },
          {
            num: '04',
            title: 'Blind Shortlist & JWS Proof Card',
            desc: 'Recruiters review anonymous IDs and test pass rates before the Reveal Gate, backed by a SHA-256 JWS Skill Proof Card.',
            to: '/candidate/proof-card',
            cta: 'View proof card',
            visual: {
              tag: 'RFC 7515 JWS · SHA-256',
              id: 'BC-101',
              score: '5/5 tests · 92/100',
              state: 'Identity masked',
            },
          },
        ],
      },
      chooseRole: 'Choose a workspace',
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
      headline: 'कॉलेज नहीं, कौशल परखें',
      subhead:
        'उम्मीदवार वास्तविक डीबगिंग टास्क, केवल मेटाडेटा टेलीमेट्री और दो मिनट के डिफ़ेंस से मूल्यांकित होते हैं। रिक्रूटर 3G या 4G पर गुमनाम आईडी के आधार पर शॉर्टलिस्ट करते हैं।',
      ctaStart: 'उम्मीदवार वर्कस्पेस खोलें',
      ctaCompare: '3-उम्मीदवार ब्लाइंड बनाम रिज़्यूमे डेमो',
      ledger: {
        title: 'ब्लाइंड शॉर्टलिस्ट लेजर',
        task: 'पायथन बैकएंड इंटर्न',
        cutoff: 'कटऑफ़',
        maskedNote: 'पहचान गोपनीय',
        colRank: '#',
        colId: 'उम्मीदवार आईडी',
        colTests: 'टेस्ट',
        colScore: 'स्कोर',
        colStatus: 'निर्णय',
        hiddenCollege: 'कॉलेज छिपा हुआ',
        shortlisted: 'शॉर्टलिस्टेड',
        cleared: 'क्लियर्ड',
        belowCutoff: 'शॉर्टलिस्ट नहीं',
        footerLock: 'नाम और कॉलेज रिवील गेट के पीछे सुरक्षित',
        footerLink: 'रिज़्यूमे से तुलना करें',
      },
      proofStrip: [
        '3G-सक्षम PWA',
        'EN / HI MVP',
        'बिना वेबकैम प्रॉक्टरिंग',
        'JWS स्किल प्रूफ़',
      ],
      howItWorks: {
        heading: 'ब्लाइंड हायरिंग कैसे काम करती है',
        subhead: 'चार-चरणीय सत्यापन प्रवाह को स्वाइप या आगे-पीछे करें',
        prevAria: 'पिछला चरण',
        nextAria: 'अगला चरण',
        pauseLabel: 'ऑटो-ग्लाइड रुका',
        steps: [
          {
            num: '01',
            title: '3G-सक्षम टास्क एंट्री',
            desc: 'हल्का FastAPI ब्रीफ़ EN/HI टॉगल के साथ IndexedDB में लोकली सेव रहता है ताकि नेटवर्क जाने पर काम न खोए।',
            to: '/candidate/task',
            cta: 'टास्क ब्रीफ़ देखें',
            visual: {
              tag: 'IndexedDB · 5s ऑटो-सेव',
              rowA: 'GET /users/{id}/invoice-summary',
              rowB: 'लोकली सिंक्ड · EN / हिं',
            },
          },
          {
            num: '02',
            title: 'प्रूफ़-ऑफ़-प्रोसेस टेलीमेट्री',
            desc: 'केवल मेटाडेटा के रूप में एडिट गति, 40 से अधिक अक्षरों के पेस्ट और टैब स्विच रिकॉर्ड होते हैं — बिना वेबकैम।',
            to: '/candidate/workspace',
            cta: 'वर्कस्पेस आज़माएँ',
            visual: {
              tag: 'केवल मेटाडेटा · नो वेबकैम',
              metricA: 'एडिट्स / 30s',
              metricB: 'पेस्ट >40',
              metricC: 'टैब स्विच',
            },
          },
          {
            num: '03',
            title: 'AI "डिफ़ेंड योर वर्क" वाइवा',
            desc: 'दो मिनट का वॉइस या टेक्स्ट डिफ़ेंस आपके कोड की असली समझ जाँचता है; वीडियो पूरी तरह वैकल्पिक है।',
            to: '/candidate/viva',
            cta: 'वाइवा प्रीव्यू',
            visual: {
              tag: '2-मिनट डिफ़ेंस · वॉइस / टेक्स्ट',
              prompt: '500 की जगह HTTP 404 क्यों?',
              answer: 'HTTPException मिस्ड की सँभालता है',
            },
          },
          {
            num: '04',
            title: 'ब्लाइंड शॉर्टलिस्ट व JWS प्रूफ़ कार्ड',
            desc: 'रिक्रूटर रिवील गेट से पहले केवल गुमनाम आईडी व स्कोर देखते हैं, जो SHA-256 JWS प्रूफ़ कार्ड से सत्यापित होते हैं।',
            to: '/candidate/proof-card',
            cta: 'प्रूफ़ कार्ड देखें',
            visual: {
              tag: 'RFC 7515 JWS · SHA-256',
              id: 'BC-101',
              score: '5/5 टेस्ट · 92/100',
              state: 'पहचान गोपनीय',
            },
          },
        ],
      },
      chooseRole: 'वर्कस्पेस चुनें',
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
