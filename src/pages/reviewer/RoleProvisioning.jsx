import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { USE_MOCK_API, fetchAdminUsersApi, updateUserRoleApi } from '../../services/api';
import { useI18n } from '../../hooks/useI18n';

export default function RoleProvisioning() {
  const { lang } = useI18n();
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  const [users, setUsers] = useState([]);
  const [identifier, setIdentifier] = useState('');
  const [role, setRole] = useState('recruiter');
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState('');
  useEffect(() => {
    if (USE_MOCK_API) return;
    let active = true;
    fetchAdminUsersApi().then(list => { if (active) setUsers(list); })
      .catch(err => { if (active) setFeedback(err.message); });
    return () => { active = false; };
  }, []);
  if (USE_MOCK_API) return null;
  async function assign(e) {
    e.preventDefault();
    if (pending || !identifier.trim()) return;
    setPending(true); setFeedback('');
    try {
      await updateUserRoleApi(identifier.trim(), role);
      setFeedback(tr('Role updated. The user must sign in again.', 'भूमिका अपडेट हुई। उपयोगकर्ता फिर से साइन इन करें।'));
      setIdentifier('');
      try { setUsers(await fetchAdminUsersApi()); } catch {}
    } catch (err) { setFeedback(err.message); }
    finally { setPending(false); }
  }
  return <section className="bc-enter lg-card mt-4 rounded-xl p-6">
    <h2 className="font-display flex items-center gap-2 text-base font-semibold">
      <UserPlus className="h-4 w-4 text-[#eb5e28]" />{tr('Recruiter & Role Provisioning','रिक्रूटर और भूमिका प्रबंधन')}
    </h2>
    <p className="mt-1 text-xs">{tr('Only verified accounts without assessment activity may change roles. Assessed candidate identities are excluded.', 'केवल बिना मूल्यांकन वाले सत्यापित खातों की भूमिका बदली जा सकती है।')}</p>
    <form onSubmit={assign} className="mt-4 grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
      <label className="text-xs">{tr('User email or UUID','ईमेल या UUID')}
        <input required maxLength={254} list="bc-eligible-role-users" value={identifier} onChange={e=>setIdentifier(e.target.value)} className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs"/>
        <datalist id="bc-eligible-role-users">{users.map(u=><option key={u.email} value={u.email}>{u.role}</option>)}</datalist>
      </label>
      <label className="text-xs">{tr('New role','नई भूमिका')}
        <select value={role} onChange={e=>setRole(e.target.value)} className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs">
          <option value="recruiter">{tr('Recruiter','रिक्रूटर')}</option><option value="reviewer">{tr('Admin / Reviewer','एडमिन / समीक्षक')}</option><option value="candidate">{tr('Candidate','उम्मीदवार')}</option>
        </select>
      </label>
      <button disabled={pending} className="lg-pill-primary h-9 px-4 text-xs font-semibold disabled:opacity-60">{pending ? tr('Saving…','सेव हो रहा है…') : tr('Assign role','भूमिका दें')}</button>
    </form>
    {feedback && <p role="status" className="mt-3 text-xs">{feedback}</p>}
  </section>;
}
