import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, EyeOff, Lock, Save, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../hooks/useI18n';
import { fetchCandidateProfileApi, saveCandidateProfileApi } from '../../services/api';

const EMPTY_PROFILE = {
  fullName: '',
  college: '',
  degree: '',
  graduationYear: '',
  cgpa: '',
  city: '',
  skillsText: '',
  portfolioUrl: '',
};

export default function CandidateProfile() {
  const { session } = useAuth();
  const { lang } = useI18n();
  const tr = (en, hi) => (lang === 'hi' ? hi : en);

  const profileKey = session?.userId || session?.email || session?.id || 'local';
  const [form, setForm] = useState({
    ...EMPTY_PROFILE,
    fullName: session?.fullName && session.fullName !== 'Verified User' ? session.fullName : '',
    college: session?.college || '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchCandidateProfileApi(profileKey)
      .then((data) => {
        if (!active || !data) return;
        setForm({
          fullName: data.fullName || (session?.fullName && session.fullName !== 'Verified User' ? session.fullName : '') || '',
          college: data.college || session?.college || '',
          degree: data.degree || '',
          graduationYear: data.graduationYear || '',
          cgpa: data.cgpa || '',
          city: data.city || '',
          skillsText: Array.isArray(data.skills) ? data.skills.join(', ') : '',
          portfolioUrl: data.portfolioUrl || '',
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileKey, session?.fullName, session?.college]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFeedback({ type: '', text: '' });
    if (!form.fullName.trim()) {
      setFeedback({ type: 'err', text: tr('Enter your full name.', 'कृपया अपना पूरा नाम दर्ज करें।') });
      return;
    }
    setSaving(true);
    try {
      const skills = form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await saveCandidateProfileApi(
        {
          fullName: form.fullName.trim(),
          college: form.college.trim(),
          degree: form.degree.trim(),
          graduationYear: form.graduationYear.trim(),
          cgpa: form.cgpa.trim(),
          city: form.city.trim(),
          skills,
          portfolioUrl: form.portfolioUrl.trim(),
        },
        profileKey
      );
      setFeedback({
        type: 'ok',
        text: tr(
          'Profile saved inside your encrypted Identity Vault. Evaluators still see only your anonymous ID.',
          'प्रोफ़ाइल आपके गोपनीय वॉल्ट में सेव हो गई है। समीक्षक केवल आपकी गुमनाम आईडी देखेंगे।'
        ),
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message || tr('Could not save profile.', 'प्रोफ़ाइल सेव नहीं हो सकी।') });
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'lg-input mt-1.5 h-10 w-full rounded-lg px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:border-[#eb5e28] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/25 dark:text-[#fffcf2] dark:placeholder:text-[#807d76] dark:focus:border-[#ef7f53]';

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">
            {tr('Candidate Profile', 'उम्मीदवार प्रोफ़ाइल')}
          </h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">
            {tr(
              'Complete your details once. Name, institution, and academic records stay sealed until the Recruiter Reveal Gate unlocks.',
              'अपना विवरण भरें। नाम, कॉलेज और शैक्षणिक जानकारी रिक्रूटर रिवील गेट तक पूरी तरह गोपनीय रहती है।'
            )}
          </p>
        </div>

        <Link to="/candidate/task" className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold">
          <span>{tr('Go to Assessment', 'असेसमेंट पर जाएँ')}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg-card rounded-2xl p-6 lg:col-span-8">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('Full Name *', 'पूरा नाम *')}
                </label>
                <input
                  id="prof-name"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder={tr('e.g. Ananya Deshmukh', 'उदा. अनन्या देशमुख')}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="prof-email" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('Account Email', 'खाता ईमेल')}
                </label>
                <input
                  id="prof-email"
                  disabled
                  value={session?.email || ''}
                  className={`${inputClass} cursor-not-allowed opacity-70`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-college" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('College / University', 'कॉलेज / विश्वविद्यालय')}
                </label>
                <input
                  id="prof-college"
                  value={form.college}
                  onChange={(e) => setForm((p) => ({ ...p, college: e.target.value }))}
                  placeholder={tr('e.g. Modern College of Engineering, Pune', 'उदा. पुणे इंजीनियरिंग कॉलेज')}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="prof-degree" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('Degree & Specialization', 'डिग्री और शाखा')}
                </label>
                <input
                  id="prof-degree"
                  value={form.degree}
                  onChange={(e) => setForm((p) => ({ ...p, degree: e.target.value }))}
                  placeholder={tr('e.g. B.E. Computer Engineering', 'उदा. B.E. कंप्यूटर इंजीनियरिंग')}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="prof-year" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('Graduation Year', 'उत्तीर्ण वर्ष')}
                </label>
                <input
                  id="prof-year"
                  value={form.graduationYear}
                  onChange={(e) => setForm((p) => ({ ...p, graduationYear: e.target.value }))}
                  placeholder="2027"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="prof-cgpa" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('CGPA / Percentage', 'CGPA / प्रतिशत')}
                </label>
                <input
                  id="prof-cgpa"
                  value={form.cgpa}
                  onChange={(e) => setForm((p) => ({ ...p, cgpa: e.target.value }))}
                  placeholder="8.6 / 10"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="prof-city" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('City / Location', 'शहर / स्थान')}
                </label>
                <input
                  id="prof-city"
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder={tr('Pune, India', 'पुणे, भारत')}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-skills" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                {tr('Primary Skills (comma-separated)', 'मुख्य कौशल (कॉमा से अलग)')}
              </label>
              <input
                id="prof-skills"
                value={form.skillsText}
                onChange={(e) => setForm((p) => ({ ...p, skillsText: e.target.value }))}
                placeholder="Python, FastAPI, React, SQL"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="prof-url" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                {tr('GitHub / LinkedIn / Portfolio URL', 'GitHub / LinkedIn / पोर्टफ़ोलियो लिंक')}
              </label>
              <input
                id="prof-url"
                type="url"
                value={form.portfolioUrl}
                onChange={(e) => setForm((p) => ({ ...p, portfolioUrl: e.target.value }))}
                placeholder="https://github.com/username"
                className={inputClass}
              />
            </div>

            {feedback.text && (
              <p
                role={feedback.type === 'err' ? 'alert' : 'status'}
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                  feedback.type === 'err'
                    ? 'border-dashed border-[#ca4713] bg-[#fbdfd4]/70 text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]'
                    : 'border-[#e0dcd4] bg-[#f5f3f1] text-[#252422] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#fffcf2]'
                }`}
              >
                {feedback.text}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">
                {loading ? tr('Loading profile…', 'प्रोफ़ाइल लोड हो रही है…') : tr('Auto-attached cleanly at Reveal Gate unlock', 'रिवील गेट अनलॉक होने पर ही उपलब्ध')}
              </span>
              <button
                type="submit"
                disabled={saving || loading}
                className="lg-pill-primary inline-flex h-10 items-center gap-2 px-5 text-xs font-semibold disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? tr('Saving…', 'सेव हो रहा है…') : tr('Save Profile', 'प्रोफ़ाइल सेव करें')}</span>
              </button>
            </div>
          </form>
        </section>

        <aside className="space-y-4 lg:col-span-4">
          <div className="lg-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">
                {tr('Public Blind ID', 'सार्वजनिक ब्लाइंड आईडी')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#f39f7e] bg-[#fbdfd4] px-2.5 py-0.5 text-[11px] font-semibold text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]">
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                {tr('Blind Active', 'ब्लाइंड सक्रिय')}
              </span>
            </div>
            <p className="font-mono-tabular mt-3 text-xl font-semibold text-[#252422] dark:text-[#fffcf2]">
              {session?.id || 'BC-104'}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#575757] dark:text-[#8f8f8f]">
              {tr(
                'Reviewers and recruiters evaluate only this anonymous ID until shortlist scores are cryptographically locked.',
                'स्कोर लॉक होने तक समीक्षक और रिक्रूटर केवल इसी गुमनाम आईडी का मूल्यांकन करते हैं।'
              )}
            </p>
          </div>

          <div className="lg-card rounded-2xl p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#252422] dark:text-[#fffcf2]">
              <Lock className="h-4 w-4 text-[#eb5e28]" aria-hidden="true" />
              <span>{tr('Blind Vault Guarantees', 'गोपनीयता सुरक्षा नियम')}</span>
            </div>
            <ul className="mt-3 space-y-2.5 text-xs text-[#464646] dark:text-[#a7a7a7]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#eb5e28]" aria-hidden="true" />
                <span>{tr('Other candidates can never view your profile or scores.', 'अन्य उम्मीदवार आपकी प्रोफ़ाइल या स्कोर कभी नहीं देख सकते।')}</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#eb5e28]" aria-hidden="true" />
                <span>{tr('Name & college stay hidden during code and viva grading.', 'कोड और वाइवा जांच में नाम व कॉलेज छिपे रहते हैं।')}</span>
              </li>
              <li className="flex items-start gap-2">
                <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#eb5e28]" aria-hidden="true" />
                <span>{tr('Revealed only after shortlist cutoff & Reveal Gate sign-off.', 'केवल कटऑफ़ और रिवील गेट पुष्टि के बाद ही जानकारी दिखती है।')}</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
