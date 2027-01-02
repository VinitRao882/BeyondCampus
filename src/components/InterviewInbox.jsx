import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../hooks/useI18n';
import { listInterviewInvitations, respondInterviewInvitation } from '../services/api';
import { invitationLabel } from '../services/interviewInvitations';

// Private, server-backed inbox: no local persistence, no optimistic consent.
export default function InterviewInbox({ offlineOnly }) {
  const { lang, l } = useI18n();
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  const [items, setItems] = useState([]);
  const [online, setOnline] = useState(navigator.onLine);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [confirmed, setConfirmed] = useState({});
  const request = useRef(null);
  const reload = useCallback(async () => {
    if (!navigator.onLine || offlineOnly || request.current) return;
    const ctl = new AbortController();
    request.current = ctl;
    setBusy(true); setError(false);
    try {
      const result = await listInterviewInvitations(ctl.signal);
      if (!ctl.signal.aborted) { setItems(result); setConfirmed({}); }
    } catch { if (!ctl.signal.aborted) setError(true); }
    finally {
      if (request.current === ctl) { request.current = null; setBusy(false); }
    }
  }, [offlineOnly]);
  useEffect(() => {
    const onlineHandler = () => { setOnline(true); reload(); };
    const offlineHandler = () => { setOnline(false); setConfirmed({}); };
    window.addEventListener('online', onlineHandler);
    window.addEventListener('offline', offlineHandler);
    window.addEventListener('focus', reload);
    reload();
    return () => {
      request.current?.abort(); request.current = null;
      window.removeEventListener('online', onlineHandler);
      window.removeEventListener('offline', offlineHandler);
      window.removeEventListener('focus', reload);
    };
  }, [reload]);
  const respond = async (invite, decision) => {
    if (!online || offlineOnly || request.current || (decision === 'accepted' && !confirmed[invite.id])) return;
    const ctl = new AbortController();
    request.current = ctl;
    setBusy(true); setError(false);
    try {
      const result = await respondInterviewInvitation(invite, decision, ctl.signal);
      if (!ctl.signal.aborted) {
        setItems(prev => prev.map(item => item.id === result.id ? result : item));
        setConfirmed({});
      }
    } catch { if (!ctl.signal.aborted) setError(true); }
    finally {
      if (request.current === ctl) { request.current = null; setBusy(false); }
    }
  };
  const disabled = busy || !online || offlineOnly || error;
  return <section className="lg-card mt-5 rounded-xl p-4 space-y-3" aria-busy={busy}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display font-semibold">{tr('Interview invitations', 'साक्षात्कार निमंत्रण')}</h2>
      <button type="button" onClick={reload} disabled={busy || !online || offlineOnly} className="lg-pill px-3 py-1 text-xs disabled:opacity-50">{tr('Refresh', 'अपडेट करें')}</button>
    </div>
    {(!online || offlineOnly) && <p role="status" className="text-xs">{tr('Reconnect and sign in to respond. Your identity stays sealed until the server confirms acceptance.', 'उत्तर देने के लिए ऑनलाइन साइन इन करें। सर्वर की पुष्टि तक पहचान गोपनीय रहेगी।')}</p>}
    {error && <p role="alert" className="text-xs text-red-600">{tr('Could not confirm invitation status. Refresh before responding.', 'निमंत्रण की स्थिति की पुष्टि नहीं हो सकी। उत्तर देने से पहले अपडेट करें।')}</p>}
    {!items.length && !error && !busy && online && !offlineOnly && <p className="text-sm opacity-75">{tr('No interview invitations yet.', 'अभी कोई साक्षात्कार निमंत्रण नहीं है।')}</p>}
    {items.map(invite => <article key={invite.id} className="lg-well rounded-lg p-3 space-y-2">
      <div className="flex flex-wrap justify-between gap-2">
        <div><h3 className="font-semibold text-sm">{l(invite.taskTitle)}</h3><p className="text-xs">{tr("Recruiter profile", "भर्ती अधिकारी की प्रोफ़ाइल")}: {[invite.companyName && !/^company not specified$/i.test(invite.companyName.trim()) ? invite.companyName.trim() : '', invite.recruiterName?.trim()].filter(Boolean).join(' · ') || tr('Verified recruiter', 'सत्यापित भर्ती अधिकारी')}</p></div>
        <span className="text-xs font-semibold">{invitationLabel(invite.status, lang)}</span>
      </div>
      <p className="text-xs opacity-80">{tr('Respond by', 'उत्तर देने की समय सीमा')}: {new Date(invite.expiresAt).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN')}</p>
      {invite.status === 'pending' && <>
        <p className="text-xs">{tr('Accepting shares your submitted profile (name, college, degree, CGPA, graduation year, city, skills and portfolio link) with this recruiter only. Declining keeps it sealed.', 'स्वीकार करने पर आपकी सबमिट की गई प्रोफ़ाइल (नाम, कॉलेज, डिग्री, CGPA, स्नातक वर्ष, शहर, कौशल और पोर्टफोलियो लिंक) केवल इस भर्ती अधिकारी से साझा होगी। अस्वीकार करने पर यह गोपनीय रहेगी।')}</p>
        <label className="flex items-start gap-2 text-xs"><input type="checkbox" disabled={disabled} checked={Boolean(confirmed[invite.id])} onChange={e => setConfirmed(prev => ({...prev, [invite.id]: e.target.checked}))}/>{tr('I agree to share these details with this recruiter.', 'मैं इस भर्ती अधिकारी के साथ ये विवरण साझा करने के लिए सहमत हूँ।')}</label>
        <div className="flex gap-2 flex-wrap">
          <button type="button" disabled={disabled || !confirmed[invite.id]} onClick={() => respond(invite, 'accepted')} className="lg-pill-primary px-3 py-2 text-xs disabled:opacity-50">{tr('Accept & share identity', 'स्वीकार करें और पहचान साझा करें')}</button>
          <button type="button" disabled={disabled} onClick={() => respond(invite, 'declined')} className="lg-pill px-3 py-2 text-xs disabled:opacity-50">{tr('Decline', 'अस्वीकार करें')}</button>
        </div>
      </>}
    </article>)}
  </section>;
}
