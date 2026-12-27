import { createContext, createElement, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { ENV } from '../services/env.js';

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
      headlinePhrases: [
        'Solve. Defend. Get Shortlisted.',
        'Judge the Skill, Not the College.',
        'Blind Review. Real Proof.',
        'Day-One Signal. Zero Bias.',
      ],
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
      chips: {
        pii: 'PII Redacted',
        sync: '3G IndexedDB Sync',
        jws: 'JWS Proof Card',
        viva: 'Voice/Text AI Viva',
        sandbox: 'Judge0 Sandbox',
      },
      howItWorks: {
        eyebrow: 'Process',
        title: 'How BeyondCampus works',
        subhead: 'Four auditable stages replace résumé keyword screening with verifiable day-one execution.',
        steps: [
          {
            num: '01',
            title: 'Accessible task entry',
            desc: 'Offline-first PWA caches tasks in IndexedDB with EN / HI support.',
          },
          {
            num: '02',
            title: 'Real-task simulator',
            desc: '15–30 min FastAPI debugging with lightweight keystroke and paste telemetry (no continuous webcam).',
          },
          {
            num: '03',
            title: '"Defend Your Work" viva',
            desc: '2-minute voice or text AI defense tied directly to the candidate’s own fix.',
          },
          {
            num: '04',
            title: 'Blind shortlist & proof card',
            desc: 'Anonymous IDs stay locked until Reveal Gate, issuing a tamper-evident JWS credential.',
          },
        ],
      },
      demoPreview: {
        eyebrow: 'Simulation',
        title: 'Blind vs. Résumé teaser',
        role: 'Backend Developer Intern · 3 synthetic candidates',
        cta: 'Open full 3-candidate comparison',
        hiddenCollege: 'College hidden',
        testsLabel: 'tests',
        rows: [
          {
            id: 'BC-101',
            college: 'Unranked college, hidden',
            meta: '5/5 tests',
            badge: '#1 Blind Shortlist',
            tone: 'emerald',
          },
          {
            id: 'BC-102',
            college: 'Tier-1 college, hidden',
            meta: '2/5 tests',
            badge: 'Not Shortlisted',
            tone: 'rose',
          },
          {
            id: 'BC-103',
            college: 'Regional college, hidden',
            meta: '3/5 tests · Paste flagged',
            badge: 'Cleared by human',
            tone: 'sky',
          },
        ],
      },
      constraints: {
        eyebrow: 'Engineering standards',
        title: 'Built for real constraints',
        items: [
          {
            title: 'Zero webcam surveillance',
            desc: 'Edit-cadence telemetry and a live defense check verify authenticity without invasive video tracking.',
            stat: 'Metadata only',
          },
          {
            title: 'Sub-150 KB target first load',
            desc: 'Offline-resilient 3G/4G PWA with IndexedDB checkpointing so flaky networks never drop progress.',
            stat: '5s auto-save',
          },
          {
            title: 'Tamper-evident credentials',
            desc: 'SHA-256 / JWS-signed Skill Proof Cards carry blind scores only—zero college or identity leakage.',
            stat: 'RFC 7515 JWS',
          },
        ],
      },
    },
    footer: {
      pwaStatus: '3G-Resilient PWA',
      platformHeading: 'Platform',
      evaluationHeading: 'Evaluation',
      controlsHeading: 'Preferences',
      links: {
        task: 'Task Workspace',
        viva: 'Live Viva',
        proofCard: 'Proof Card',
        reviewer: 'Reviewer Console',
        shortlist: 'Blind Shortlist',
        demo: '3-Candidate Demo',
        reveal: 'Reveal Gate',
      },
      langLabel: 'Language',
      themeDark: 'Dark mode active (synced locally)',
      themeLight: 'Light mode active (synced locally)',
      github: 'View source on GitHub',
      microBar: '© 2026 BeyondCampus · Simulated demo data · MIT / Hackathon Prototype',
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
    viva: {
      backWorkspace: 'Back to Workspace',
      badge: '2-Minute Live Defense',
      videoOptional: 'Audio / Text only · Video optional',
      title: '2-Minute “Defend Your Work” Viva',
      subtitle:
        'Explain your debugging choices concisely. Personal identifiers (college, email, phone) are auto-redacted before reviewers inspect your transcript.',
      timerLabel: 'Time remaining',
      startTimer: 'Start 2:00 Timer',
      pauseTimer: 'Pause',
      questionLabel: 'Question',
      answerPlaceholder: 'Write your explanation (or key debugging points) here…',
      redactionNote: 'Auto-redaction active for college names, emails, and phones.',
      submitDefense: 'Submit Defense & Mint Proof Card',
      submitting: 'Signing Proof Card…',
      viewProofCard: 'View Skill Proof Card',
    },
    proof: {
      backViva: 'Back to Live Viva',
      headerBadge: 'JWS (SHA-256) Skill Proof Card',
      anonymousId: 'Anonymous ID',
      roleSubtitle: 'Python Backend Developer Intern — FastAPI Debugging',
      hiddenTests: 'Hidden Tests',
      rubricScore: 'Rubric Score',
      defenseLabel: 'Defense Verdict',
      issuedLabel: 'Issued',
      tokenTitle: 'Signed Proof Token (Compact JWS)',
      copyToken: 'Copy Token',
      copied: 'Copied',
      verifyToken: 'Verify Signature',
      publishReview: 'Publish to Blind Review Queue',
      publishedNote: 'Published as Candidate D (Live) — visible in Reviewer & Recruiter portals.',
      verifySuccess: 'SHA-256 signature valid — payload intact.',
      verifyFail: 'Signature mismatch — token tampered.',
      goReviewer: 'Open Reviewer Console',
      backHome: 'Back to Home',
    },
    reviewer: {
      title: 'Reviewer Console',
      subtitle:
        'Audit process telemetry, inspect redacted viva transcripts, and Clear or Uphold integrity flags while identities stay strictly blind.',
      filterAll: 'All',
      filterFlagged: 'Flagged / Cleared',
      filterVerified: 'Verified',
      cadenceTitle: '30s Edit Cadence Timeline',
      pasteBursts: 'Paste Bursts',
      tabSwitches: 'Tab Switches',
      totalEdits: 'Total Edits',
      transcriptTitle: 'Redacted Defense Transcript',
      decisionNoteLabel: 'Reviewer Justification Note',
      clearFlag: 'Clear Flag',
      upholdFlag: 'Uphold Flag',
      markVerified: 'Mark Verified',
      lockedWarning: 'Scores are locked for Reveal Gate — reviewer edits disabled.',
      resetDemo: 'Reset Demo Data',
    },
    recruiter: {
      blindActive: 'Blind Mode Active',
      dashboardTitle: 'Recruiter Blind Shortlist',
      dashboardSubtitle:
        'Evaluate candidates purely on verified tests, rubric score, and live defense — colleges and names remain locked.',
      cutoffLabel: 'Shortlist Cutoff',
      demoComparison: 'Demo Comparison',
      revealGate: 'Reveal Gate',
      colId: 'Anonymous ID',
      colTests: 'Tests Passed',
      colScore: 'Rubric Score',
      colDefense: 'Defense',
      colStatus: 'Status',
      colDecision: 'Blind Decision',
      comparisonBadge: 'Must-Show Demo · Résumé vs. Blind',
      comparisonTitle: 'Résumé Baseline vs. Blind Shortlist',
      comparisonSubtitle:
        'See how blind skill proof surfaces unranked talent and filters out résumé-only false positives.',
      proceedReveal: 'Proceed to Reveal Gate',
      revealTitle: 'Reveal Gate',
      revealSubtitle:
        'Two-step integrity lock: freeze all blind scores and rankings before revealing real names and colleges.',
      step1: 'Step 1: Lock Blind Scores',
      step1Done: 'Scores Locked',
      step2: 'Step 2: Confirm & Reveal Identities',
      step2Done: 'Identities Revealed',
      reasonLabel: 'Audit Reason',
      auditTitle: 'Immutable Audit Log',
      identityLocked: 'Identity Locked',
      collegeHidden: 'College & CGPA hidden until Step 1 + Step 2 confirmation',
    },
    auth: {
      title: 'Sign in to BeyondCampus',
      supabaseModeBadge: 'Supabase Auth (JWT + RLS)',
      demoModeBadge: 'Demo Role Auth (Configure VITE_SUPABASE_URL for live Auth)',
      signInTab: 'Sign In',
      signUpTab: 'Create Account',
      emailLabel: 'Work or Student Email',
      passwordLabel: 'Password (min 6 chars)',
      signInBtn: 'Sign In',
      signUpBtn: 'Create Account',
      signOutBtn: 'Sign Out',
      signInNav: 'Sign In',
      confirmEmailSent: 'Check your email inbox to confirm your account before signing in.',
      demoNotice: 'Supabase URL/publishable key are blank in .env.local. Choose a role below to test protected routes in Demo Mode.',
      continueAs: 'Continue as',
      checkingSession: 'Verifying session…',
      accessDeniedTitle: 'Role Access Required',
      accessDeniedDesc: 'This workspace is restricted to role:',
      switchDemoRole: 'Switch Demo Role to',
      switchAccount: 'Sign In / Switch Account',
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
      headlinePhrases: [
        'हल करें। समझाएँ। शॉर्टलिस्ट हों।',
        'कॉलेज नहीं, कौशल परखें।',
        'ब्लाइंड समीक्षा। असली प्रमाण।',
        'शून्य पक्षपात। सटीक मूल्यांकन।',
      ],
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
      chips: {
        pii: 'PII रेडैक्टेड',
        sync: '3G IndexedDB सिंक',
        jws: 'JWS प्रूफ़ कार्ड',
        viva: 'वॉइस/टेक्स्ट AI वाइवा',
        sandbox: 'Judge0 सैंडबॉक्स',
      },
      howItWorks: {
        eyebrow: 'प्रक्रिया',
        title: 'BeyondCampus कैसे काम करता है',
        subhead: 'चार पारदर्शी चरण रिज़्यूमे कीवर्ड छँटाई की जगह सत्यापित कार्य-कौशल पर आधारित रैंकिंग देते हैं।',
        steps: [
          {
            num: '01',
            title: 'सुलभ टास्क प्रवेश',
            desc: 'ऑफ़लाइन-फ़र्स्ट PWA हिंदी/अंग्रेज़ी समर्थन के साथ टास्क IndexedDB में कैश करता है।',
          },
          {
            num: '02',
            title: 'रियल-टास्क सिम्युलेटर',
            desc: '15–30 मिनट की FastAPI डीबगिंग और हल्की कीस्ट्रोक/पेस्ट टेलीमेट्री (बिना लगातार वेबकैम के)।',
          },
          {
            num: '03',
            title: '“अपना काम समझाएँ” वाइवा',
            desc: 'उम्मीदवार के अपने कोड सुधार से जुड़ा 2-मिनट का वॉइस या टेक्स्ट AI डिफ़ेंस।',
          },
          {
            num: '04',
            title: 'ब्लाइंड शॉर्टलिस्ट और प्रूफ़ कार्ड',
            desc: 'रिवील गेट तक गुमनाम आईडी लॉक रहती हैं और टैंपर-एविडेंट JWS प्रमाणपत्र जारी होता है।',
          },
        ],
      },
      demoPreview: {
        eyebrow: 'सिम्युलेशन',
        title: 'ब्लाइंड बनाम रिज़्यूमे झलक',
        role: 'बैकएंड डेवलपर इंटर्न · 3 सिंथेटिक उम्मीदवार',
        cta: 'पूरी 3-उम्मीदवार तुलना खोलें',
        hiddenCollege: 'कॉलेज छिपा',
        testsLabel: 'टेस्ट',
        rows: [
          {
            id: 'BC-101',
            college: 'अनरैंक्ड कॉलेज, छिपा',
            meta: '5/5 टेस्ट',
            badge: '#1 ब्लाइंड शॉर्टलिस्ट',
            tone: 'emerald',
          },
          {
            id: 'BC-102',
            college: 'टियर-1 कॉलेज, छिपा',
            meta: '2/5 टेस्ट',
            badge: 'शॉर्टलिस्ट नहीं',
            tone: 'rose',
          },
          {
            id: 'BC-103',
            college: 'रीजनल कॉलेज, छिपा',
            meta: '3/5 टेस्ट · पेस्ट फ़्लैग',
            badge: 'समीक्षक द्वारा क्लियर्ड',
            tone: 'sky',
          },
        ],
      },
      constraints: {
        eyebrow: 'इंजीनियरिंग मानक',
        title: 'वास्तविक परिस्थितियों के लिए निर्मित',
        items: [
          {
            title: 'शून्य वेबकैम निगरानी',
            desc: 'बिना आक्रामक वीडियो रिकॉर्डिंग के एडिट गति और लाइव डिफ़ेंस से प्रामाणिकता की जांच।',
            stat: 'केवल मेटाडेटा',
          },
          {
            title: 'सब-150 KB लक्षित लोड',
            desc: 'धीमे 3G/4G नेटवर्क के लिए IndexedDB ऑटो-सेव और ऑफ़लाइन-सक्षम PWA।',
            stat: '5s ऑटो-सेव',
          },
          {
            title: 'टैंपर-एविडेंट प्रमाणपत्र',
            desc: 'SHA-256 / JWS हस्ताक्षरित स्किल प्रूफ़ कार्ड केवल ब्लाइंड स्कोर रखते हैं।',
            stat: 'RFC 7515 JWS',
          },
        ],
      },
    },
    footer: {
      pwaStatus: '3G-रेज़िलिएंट PWA',
      platformHeading: 'प्लेटफ़ॉर्म',
      evaluationHeading: 'मूल्यांकन',
      controlsHeading: 'सेटिंग्स',
      links: {
        task: 'टास्क वर्कस्पेस',
        viva: 'लाइव वाइवा',
        proofCard: 'प्रूफ़ कार्ड',
        reviewer: 'समीक्षक कंसोल',
        shortlist: 'ब्लाइंड शॉर्टलिस्ट',
        demo: '3-उम्मीदवार डेमो',
        reveal: 'रिवील गेट',
      },
      langLabel: 'भाषा',
      themeDark: 'डार्क मोड सक्रिय (लोकली सेव)',
      themeLight: 'लाइट मोड सक्रिय (लोकली सेव)',
      github: 'GitHub पर सोर्स देखें',
      microBar: '© 2026 BeyondCampus · सिमुलेटेड डेमो डेटा · MIT / हैकाथॉन प्रोटोटाइप',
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
    viva: {
      backWorkspace: 'वर्कस्पेस पर लौटें',
      badge: '2-मिनट लाइव डिफ़ेंस',
      videoOptional: 'ऑडियो / टेक्स्ट केवल · वीडियो वैकल्पिक',
      title: '2-मिनट “डिफ़ेंड योर वर्क” वाइवा',
      subtitle:
        'अपने डीबगिंग निर्णय संक्षेप में समझाएँ। समीक्षक के देखने से पहले कॉलेज, ईमेल या फ़ोन जैसी पहचान स्वतः हटा दी जाती है।',
      timerLabel: 'शेष समय',
      startTimer: '2:00 टाइमर शुरू करें',
      pauseTimer: 'रोकें',
      questionLabel: 'प्रश्न',
      answerPlaceholder: 'अपना स्पष्टीकरण या मुख्य डीबगिंग बिंदु यहाँ लिखें…',
      redactionNote: 'कॉलेज के नाम, ईमेल और फ़ोन के लिए ऑटो-रिडैक्शन सक्रिय है।',
      submitDefense: 'डिफ़ेंस सबमिट करें और प्रूफ़ कार्ड बनाएँ',
      submitting: 'प्रूफ़ कार्ड साइन हो रहा है…',
      viewProofCard: 'स्किल प्रूफ़ कार्ड देखें',
    },
    proof: {
      backViva: 'लाइव वाइवा पर लौटें',
      headerBadge: 'JWS (SHA-256) स्किल प्रूफ़ कार्ड',
      anonymousId: 'गुमनाम आईडी',
      roleSubtitle: 'पायथन बैकएंड डेवलपर इंटर्न — FastAPI डीबगिंग',
      hiddenTests: 'छिपे हुए टेस्ट',
      rubricScore: 'रूब्रिक स्कोर',
      defenseLabel: 'डिफ़ेंस निर्णय',
      issuedLabel: 'जारी समय',
      tokenTitle: 'साइन किया हुआ प्रूफ़ टोकन (Compact JWS)',
      copyToken: 'टोकन कॉपी करें',
      copied: 'कॉपी हो गया',
      verifyToken: 'हस्ताक्षर सत्यापित करें',
      publishReview: 'ब्लाइंड रिव्यू कतार में प्रकाशित करें',
      publishedNote: 'Candidate D (Live) के रूप में प्रकाशित — समीक्षक और रिक्रूटर पोर्टल में उपलब्ध।',
      verifySuccess: 'SHA-256 हस्ताक्षर मान्य है — डेटा सुरक्षित है।',
      verifyFail: 'हस्ताक्षर मेल नहीं खाता — टोकन बदला गया है।',
      goReviewer: 'समीक्षक कंसोल खोलें',
      backHome: 'होम पर लौटें',
    },
    reviewer: {
      title: 'समीक्षक कंसोल',
      subtitle:
        'प्रोसेस टेलीमेट्री की जाँच करें, गोपनीय-मुक्त वाइवा ट्रांसक्रिप्ट पढ़ें और फ़्लैग को क्लियर या अपहोल्ड करें।',
      filterAll: 'सभी',
      filterFlagged: 'फ़्लैग्ड / क्लियर्ड',
      filterVerified: 'सत्यापित',
      cadenceTitle: '30 सेकंड एडिट कैडेंस टाइमलाइन',
      pasteBursts: 'पेस्ट बर्स्ट',
      tabSwitches: 'टैब स्विच',
      totalEdits: 'कुल एडिट्स',
      transcriptTitle: 'रिडैक्टेड डिफ़ेंस ट्रांसक्रिप्ट',
      decisionNoteLabel: 'समीक्षक टिप्पणी',
      clearFlag: 'फ़्लैग क्लियर करें',
      upholdFlag: 'फ़्लैग अपहोल्ड करें',
      markVerified: 'सत्यापित चिह्नित करें',
      lockedWarning: 'रिवील गेट के लिए स्कोर लॉक हैं — बदलाव अक्षम हैं।',
      resetDemo: 'डेमो डेटा रीसेट करें',
    },
    recruiter: {
      blindActive: 'ब्लाइंड मोड सक्रिय',
      dashboardTitle: 'रिक्रूटर ब्लाइंड शॉर्टलिस्ट',
      dashboardSubtitle:
        'केवल सत्यापित टेस्ट, रूब्रिक स्कोर और लाइव डिफ़ेंस के आधार पर चयन करें — कॉलेज और नाम छिपे रहते हैं।',
      cutoffLabel: 'शॉर्टलिस्ट कटऑफ़',
      demoComparison: 'डेमो तुलना',
      revealGate: 'रिवील गेट',
      colId: 'गुमनाम आईडी',
      colTests: 'पास टेस्ट',
      colScore: 'रूब्रिक स्कोर',
      colDefense: 'डिफ़ेंस',
      colStatus: 'स्थिति',
      colDecision: 'ब्लाइंड निर्णय',
      comparisonBadge: 'मुख्य डेमो · रिज़्यूमे बनाम ब्लाइंड',
      comparisonTitle: 'रिज़्यूमे बेसलाइन बनाम ब्लाइंड शॉर्टलिस्ट',
      comparisonSubtitle:
        'देखें कैसे ब्लाइंड कौशल प्रमाण अनरैंक्ड प्रतिभा को आगे लाता है और केवल रिज़्यूमे आधारित त्रुटियों को रोकता है।',
      proceedReveal: 'रिवील गेट पर जाएँ',
      revealTitle: 'रिवील गेट',
      revealSubtitle:
        'दो-चरणीय सुरक्षा लॉक: असली नाम और कॉलेज देखने से पहले सभी ब्लाइंड स्कोर फ़्रीज़ करें।',
      step1: 'चरण 1: ब्लाइंड स्कोर लॉक करें',
      step1Done: 'स्कोर लॉक किए गए',
      step2: 'चरण 2: पुष्टि करें और पहचान देखें',
      step2Done: 'पहचान प्रकट की गई',
      reasonLabel: 'ऑडिट कारण',
      auditTitle: 'ऑडिट लॉग',
      identityLocked: 'पहचान लॉक है',
      collegeHidden: 'चरण 1 + चरण 2 पुष्टि तक कॉलेज और CGPA छिपे हैं',
    },
    auth: {
      title: 'BeyondCampus में साइन इन करें',
      supabaseModeBadge: 'Supabase Auth (JWT + RLS)',
      demoModeBadge: 'डेमो रोल ऑथ (लाइव Auth के लिए VITE_SUPABASE_URL जोड़ें)',
      signInTab: 'साइन इन',
      signUpTab: 'खाता बनाएँ',
      emailLabel: 'ईमेल पता',
      passwordLabel: 'पासवर्ड (कम से कम 6 अक्षर)',
      signInBtn: 'साइन इन करें',
      signUpBtn: 'खाता बनाएँ',
      signOutBtn: 'साइन आउट',
      signInNav: 'साइन इन',
      confirmEmailSent: 'साइन इन करने से पहले अपना ईमेल इनबॉक्स जाँचें और खाता सत्यापित करें।',
      demoNotice: '.env.local में Supabase कुंजी खाली है। डेमो मोड में सुरक्षित रूट टेस्ट करने के लिए नीचे भूमिका चुनें।',
      continueAs: 'जारी रखें:',
      checkingSession: 'सत्र सत्यापित हो रहा है…',
      accessDeniedTitle: 'अनुमति आवश्यक है',
      accessDeniedDesc: 'यह कार्यक्षेत्र केवल इस भूमिका के लिए है:',
      switchDemoRole: 'डेमो भूमिका बदलें:',
      switchAccount: 'खाता बदलें / साइन इन करें',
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
      const saved = localStorage.getItem('bc_lang');
      if (saved === 'hi' || saved === 'en') return saved;
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
    return ENV.defaultLang;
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
