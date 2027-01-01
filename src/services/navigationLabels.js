// All navigation surfaces use the same names. Route URLs are deliberately unchanged.
const labels = {
  en: {
    home: 'Home', verify: 'Verify Credential', candidateDashboard: 'My Dashboard',
    profile: 'My Profile', task: 'Read Task', workspace: 'Write Code',
    viva: 'Explain Your Code', proof: 'Scorecard', submit: 'Submit for Review',
    teachback: 'TeachBack AI', practice: 'Practice Lab', reviewer: 'Reviewer Console', admin: 'Admin Console',
    dashboard: 'Anonymous Shortlist', comparison: 'Résumé vs Skills', reveal: 'Reveal Identities',
  },
  hi: {
    home: 'होम', verify: 'प्रमाण सत्यापन', candidateDashboard: 'मेरा डैशबोर्ड',
    profile: 'मेरी प्रोफ़ाइल', task: 'टास्क पढ़ें', workspace: 'कोड लिखें',
    viva: 'कोड समझाएँ', proof: 'स्कोरकार्ड', submit: 'समीक्षा के लिए भेजें',
    teachback: 'TeachBack AI', practice: 'अभ्यास लैब', reviewer: 'समीक्षक कंसोल', admin: 'एडमिन कंसोल',
    dashboard: 'अनाम चयन सूची', comparison: 'रिज़्यूमे बनाम कौशल', reveal: 'पहचान दिखाएँ',
  },
};
export const ASSESSMENT_STEPS = [
  { key: 'task', to: '/candidate/task' },
  { key: 'workspace', to: '/candidate/workspace' },
  { key: 'viva', to: '/candidate/viva' },
  { key: 'proof', to: '/candidate/proof-card' },
  { key: 'submit', to: '/candidate/proof-card#review-submit' },
];
export function navigationLabels(lang = 'en') {
  const navItems = labels[lang] || labels.en;
  const routes = {
    '/': navItems.home, '/verify': navItems.verify, '/profile': navItems.profile,
    '/candidate/profile': navItems.profile, '/candidate/dashboard': navItems.candidateDashboard,
    '/candidate/teachback': navItems.teachback, '/candidate/practice': navItems.practice,
    '/reviewer/console': navItems.reviewer,
    '/admin': navItems.admin, '/recruiter/dashboard': navItems.dashboard,
    '/recruiter/comparison': navItems.comparison, '/recruiter/reveal': navItems.reveal,
    ...Object.fromEntries(ASSESSMENT_STEPS.filter(s => s.key !== 'submit').map(s => [s.to, navItems[s.key]])),
  };
  return {
    navItems, routes, steps: Object.fromEntries(ASSESSMENT_STEPS.map(s => [s.key, navItems[s.key]])),
  };
}

export function candidateJourneyGuide(completed, lang = 'en') {
  const hi = lang === 'hi';
  if (completed[4]) return hi ? 'समीक्षा के लिए भेज दिया गया। साक्षात्कार निमंत्रण के लिए डैशबोर्ड देखें।' : 'Submitted for review. Check your dashboard for interview invitations.';
  if (completed[3]) return hi ? 'अभी भर्तीकर्ताओं को नहीं दिख रहा — समीक्षा के लिए भेजें।' : 'This assessment is not yet visible to recruiters — submit for review to finish.';
  if (completed[1]) return hi ? 'अगला चरण: अपने कोड को बोलकर या लिखकर समझाएँ।' : 'Next: explain your code by speaking or typing.';
  return hi ? 'टास्क पढ़ें, कोड लिखें और टेस्ट चलाएँ।' : 'Read the task, write your code and run the tests.';
}
