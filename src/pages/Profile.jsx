import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  Globe,
  Languages,
  LogOut,
  MapPin,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  X,
  AlertCircle,
  User,
  SlidersHorizontal,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../hooks/useI18n';
import { useBeyondCampus } from '../hooks/useBeyondCampusState';
import {
  fetchCandidateProfileApi,
  fetchRecruiterProfileApi,
  saveCandidateProfileApi,
  saveRecruiterProfileApi,
} from '../services/api';
import ProfileAvatar, {
  PROFILE_AVATAR_PRESETS,
  PROFILE_BANNERS,
} from '../components/ProfileAvatar';
import MfaSettingsCard from '../components/MfaSettingsCard';
import { BRAND } from '../config/brand';
import {
  formatCompactId,
  isValidProfileUrl,
  processAvatarImageFile,
} from '../services/profileStorage';

const VALID_TABS = ['profile', 'preferences', 'privacy'];

function SwitchRow({ id, title, desc, checked, onChange }) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#e0dcd4] bg-[#fffefc] p-4 transition-colors hover:border-[#ccc5b9] dark:border-[#34312e] dark:bg-[#1e1d1b] dark:hover:border-[#6a655e]"
    >
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-[#252422] dark:text-[#fffcf2]">{title}</p>
        <p className="mt-0.5 text-xs text-[#6a655e] dark:text-[#928c84]">{desc}</p>
      </div>
      <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="h-6 w-11 rounded-full border border-[#ccc5b9] bg-[#eae8e3] transition-colors peer-checked:border-[#eb5e28] peer-checked:bg-[#eb5e28] peer-focus-visible:ring-2 peer-focus-visible:ring-[#eb5e28] peer-focus-visible:ring-offset-2 dark:border-[#403d39] dark:bg-[#252422] dark:peer-focus-visible:ring-offset-[#161615]" />
        <span className="pointer-events-none absolute left-0.5 h-5 w-5 rounded-full bg-[#fffefc] shadow-sm transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export default function Profile() {
  const { session, profile, profileCompletion, isSupabaseAuth, updateProfile, resetProfile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const { lang, setLang, t } = useI18n();
  const { candidates, liveSession, shortlistCutoff } = useBeyondCampus();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialTab = VALID_TABS.includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'profile';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [draft, setDraft] = useState(() => profile);
  const [skillInput, setSkillInput] = useState('');
  const [touched, setTouched] = useState({});
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const fileInputRef = useRef(null);
  const resetDialogRef = useRef(null);
  const nameRef = useRef(null);
  const handleRef = useRef(null);
  const githubRef = useRef(null);
  const linkedinRef = useRef(null);
  const websiteRef = useRef(null);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (VALID_TABS.includes(paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (profile) {
      setDraft(profile);
    }
  }, [session?.id, session?.email, session?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (session?.role !== 'candidate' && session?.role !== 'recruiter') return undefined;
    let active = true;
    const key = session?.userId || session?.email || session?.id || 'local';
    if (session?.role === 'recruiter') {
      fetchRecruiterProfileApi(key)
        .then((remote) => {
          if (!active || !remote) return;
          setDraft((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              fullName: remote.fullName || prev.fullName,
              title: remote.title || prev.title || '',
              organization: remote.organization || prev.organization || '',
              industry: remote.industry || prev.industry || '',
              companySize: remote.companySize || prev.companySize || '',
              location: remote.city || prev.location,
              bio: remote.aboutCompany || prev.bio || '',
              skills: Array.isArray(remote.focusSkills) && remote.focusSkills.length > 0 ? remote.focusSkills : prev.skills,
              links: {
                ...prev.links,
                ...(remote.website ? { website: remote.website } : {}),
              },
            };
          });
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }
    fetchCandidateProfileApi(key)
      .then((remote) => {
        if (!active || !remote) return;
        setDraft((prev) => {
          if (!prev) return prev;
          const next = {
            ...prev,
            fullName: remote.fullName || prev.fullName,
            college: remote.college || prev.college,
            degree: remote.degree || prev.degree,
            graduationYear: remote.graduationYear || prev.graduationYear,
            cgpa: remote.cgpa || prev.cgpa || '',
            location: remote.city || prev.location,
            skills: Array.isArray(remote.skills) && remote.skills.length > 0 ? remote.skills : prev.skills,
            links: {
              ...prev.links,
              ...(remote.portfolioUrl && !prev.links?.github && !prev.links?.website
                ? remote.portfolioUrl.includes('github.com')
                  ? { github: remote.portfolioUrl }
                  : { website: remote.portfolioUrl }
                : {}),
            },
          };
          return next;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session?.role, session?.userId, session?.email, session?.id]);

  const role = session?.role || 'candidate';
  const isCandidate = role === 'candidate';
  const isReviewer = role === 'reviewer' || role === 'admin';
  const roleLabel = t.authPage.roles[role]?.label || role;

  const isDirty = useMemo(() => {
    if (!profile || !draft) return false;
    return JSON.stringify(draft) !== JSON.stringify(profile);
  }, [draft, profile]);

  const errors = useMemo(() => {
    if (!draft) return {};
    const next = {};
    if ((draft.fullName || '').trim().length < 2) {
      next.fullName = t.profile.errName;
    }
    if ((draft.handle || '').trim() && !/^[a-zA-Z0-9_-]{3,24}$/.test(draft.handle.trim())) {
      next.handle = t.profile.errHandle;
    }
    if (!isValidProfileUrl(draft.links?.github)) next.github = t.profile.errUrl;
    if (!isValidProfileUrl(draft.links?.linkedin)) next.linkedin = t.profile.errUrl;
    if (!isValidProfileUrl(draft.links?.website)) next.website = t.profile.errUrl;
    return next;
  }, [draft, t]);

  const activeBanner =
    PROFILE_BANNERS.find((b) => b.id === draft?.banner) || PROFILE_BANNERS[0];

  const stats = useMemo(() => {
    const compactId = formatCompactId(session?.id);
    if (isCandidate) {
      const report = liveSession?.testReport;
      return [
        {
          label: t.profile.statBlindId,
          value: compactId,
          rawValue: session?.id || '',
          copyable: Boolean(session?.id),
          note: t.profile.statHiddenNote,
        },
        {
          label: t.profile.statAssessment,
          value: report ? `${report.passedCount}/${report.totalCount}` : t.profile.statNotStarted,
          note: report ? `${report.codingScore}/100` : t.profile.statRunHint,
        },
        {
          label: t.profile.statCompletion,
          value: `${profileCompletion}%`,
          note: t.profile.statPrivateVault,
        },
      ];
    }
    if (isReviewer) {
      const flagged = (candidates || []).filter((c) => c.evidenceStatus === 'flagged').length;
      return [
        {
          label: t.profile.statStaffId,
          value: compactId,
          rawValue: session?.id || '',
          copyable: Boolean(session?.id),
          note: draft?.specialty || 'Backend & APIs',
        },
        {
          label: t.profile.statReviewQueue,
          value: String((candidates || []).length).padStart(2, '0'),
          note: `${flagged} ${t.profile.statFlaggedSuffix}`,
        },
        {
          label: t.profile.statCompletion,
          value: `${profileCompletion}%`,
          note: t.profile.statSyncedLocal,
        },
      ];
    }
    const shortlisted = (candidates || []).filter((c) => c.shortlisted || c.rubricScore >= shortlistCutoff).length;
    return [
      {
        label: t.profile.statStaffId,
        value: compactId,
        rawValue: session?.id || '',
        copyable: Boolean(session?.id),
        note: draft?.organization || t.profile.statHiringTeam,
      },
      {
        label: t.profile.statShortlist,
        value: String(shortlisted).padStart(2, '0'),
        note: `${t.profile.statCutoffPrefix} ${shortlistCutoff}`,
      },
      {
        label: t.profile.statCompletion,
        value: `${profileCompletion}%`,
        note: t.profile.statSyncedLocal,
      },
    ];
  }, [isCandidate, isReviewer, liveSession, candidates, shortlistCutoff, session, draft, profileCompletion, t]);

  if (!session || !draft) return null;

  const setTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams(tabId === 'profile' ? {} : { tab: tabId }, { replace: true });
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleTabKeyDown = (event) => {
    const idx = VALID_TABS.indexOf(activeTab);
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setTab(VALID_TABS[(idx + 1) % VALID_TABS.length]);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setTab(VALID_TABS[(idx - 1 + VALID_TABS.length) % VALID_TABS.length]);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setTab(VALID_TABS[0]);
    } else if (event.key === 'End') {
      event.preventDefault();
      setTab(VALID_TABS[VALID_TABS.length - 1]);
    }
  };

  const updateField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setStatusMsg('');
    setErrorMsg('');
  };

  const updateLink = (field, value) => {
    setDraft((prev) => ({
      ...prev,
      links: { ...prev.links, [field]: value },
    }));
    setStatusMsg('');
    setErrorMsg('');
  };

  const updateNotification = async (field, checked) => {
    const nextNotifications = { ...draft.notifications, [field]: checked };
    setDraft((prev) => ({ ...prev, notifications: nextNotifications }));
    await updateProfile({ notifications: nextNotifications });
    setStatusMsg(t.profile.savedToast);
    toast.success(t.toasts.prefUpdatedTitle, t.profile.savedToast);
  };

  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const dataUrl = await processAvatarImageFile(file);
      const res = await updateProfile({ avatarDataUrl: dataUrl });
      setDraft((prev) => ({
        ...prev,
        avatarDataUrl: res?.profile?.avatarDataUrl ?? dataUrl,
        updatedAt: res?.profile?.updatedAt ?? prev.updatedAt,
      }));
      setStatusMsg(lang === 'hi' ? 'प्रोफ़ाइल फ़ोटो सेव हो गई' : 'Profile photo saved');
      toast.success(
        lang === 'hi' ? 'फ़ोटो सेव हो गई' : 'Photo saved',
        lang === 'hi' ? 'आपकी नई प्रोफ़ाइल फ़ोटो इस ब्राउज़र में सहेज ली गई है' : 'Your profile photo is now saved for this account'
      );
    } catch (err) {
      const msg = err.message || t.profile.errUpload;
      setUploadError(msg);
      toast.error(t.toasts.uploadFailedTitle, msg);
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePhoto = async () => {
    try {
      const res = await updateProfile({ avatarDataUrl: '' });
      setDraft((prev) => ({
        ...prev,
        avatarDataUrl: '',
        updatedAt: res?.profile?.updatedAt ?? prev.updatedAt,
      }));
      toast.info(
        lang === 'hi' ? 'फ़ोटो हटाई गई' : 'Photo removed',
        lang === 'hi' ? 'डिफ़ॉल्ट अवतार वापस आ गया' : 'Reverted to your preset avatar'
      );
    } catch (err) {
      toast.error(t.toasts.saveFailedTitle, err.message || t.profile.errSave);
    }
  };

  const handleSelectPreset = async (presetId) => {
    try {
      const res = await updateProfile({ avatarPreset: presetId, avatarDataUrl: '' });
      setDraft((prev) => ({
        ...prev,
        avatarPreset: presetId,
        avatarDataUrl: '',
        updatedAt: res?.profile?.updatedAt ?? prev.updatedAt,
      }));
    } catch (err) {
      toast.error(t.toasts.saveFailedTitle, err.message || t.profile.errSave);
    }
  };

  const handleCopyId = async (value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(true);
      toast.success(
        lang === 'hi' ? 'आईडी कॉपी हुई' : 'ID copied',
        value
      );
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.info(lang === 'hi' ? 'आपकी आईडी' : 'Your ID', value);
    }
  };

  const handleAddSkill = () => {
    const cleaned = skillInput.trim().slice(0, 28);
    if (!cleaned) return;
    if ((draft.skills || []).length >= 8) return;
    if ((draft.skills || []).some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setSkillInput('');
      return;
    }
    setDraft((prev) => ({ ...prev, skills: [...(prev.skills || []), cleaned] }));
    setSkillInput('');
    setStatusMsg('');
  };

  const handleRemoveSkill = (skill) => {
    setDraft((prev) => ({
      ...prev,
      skills: (prev.skills || []).filter((s) => s !== skill),
    }));
    setStatusMsg('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setTouched({
      fullName: true,
      handle: true,
      github: true,
      linkedin: true,
      website: true,
    });
    const firstErrorKey = ['fullName', 'handle', 'github', 'linkedin', 'website'].find((k) => errors[k]);
    if (firstErrorKey) {
      setErrorMsg(t.profile.errFixFields);
      toast.error(t.toasts.checkFieldsTitle, t.profile.errFixFields);
      const refMap = { fullName: nameRef, handle: handleRef, github: githubRef, linkedin: linkedinRef, website: websiteRef };
      refMap[firstErrorKey]?.current?.focus();
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const cleanedDraft = {
        ...draft,
        fullName: draft.fullName.trim(),
        handle: draft.handle.trim().toLowerCase(),
        bio: (draft.bio || '').trim(),
        location: (draft.location || '').trim(),
        college: (draft.college || '').trim(),
        degree: (draft.degree || '').trim(),
        graduationYear: (draft.graduationYear || '').trim(),
        cgpa: (draft.cgpa || '').trim(),
        organization: (draft.organization || '').trim(),
        title: (draft.title || '').trim(),
        industry: (draft.industry || '').trim(),
        companySize: (draft.companySize || '').trim(),
      };
      if (isCandidate) {
        const key = session?.userId || session?.email || session?.id || 'local';
        const portfolioUrl =
          cleanedDraft.links?.github?.trim() ||
          cleanedDraft.links?.linkedin?.trim() ||
          cleanedDraft.links?.website?.trim() ||
          '';
        await saveCandidateProfileApi(
          {
            fullName: cleanedDraft.fullName,
            college: cleanedDraft.college,
            degree: cleanedDraft.degree,
            graduationYear: cleanedDraft.graduationYear,
            cgpa: cleanedDraft.cgpa,
            city: cleanedDraft.location,
            skills: cleanedDraft.skills || [],
            portfolioUrl,
          },
          key
        );
      } else if (role === 'recruiter') {
        const key = session?.userId || session?.email || session?.id || 'local';
        await saveRecruiterProfileApi(
          {
            fullName: cleanedDraft.fullName,
            title: cleanedDraft.title,
            organization: cleanedDraft.organization,
            industry: cleanedDraft.industry,
            city: cleanedDraft.location,
            companySize: cleanedDraft.companySize,
            website: cleanedDraft.links?.website?.trim() || '',
            aboutCompany: cleanedDraft.bio,
            focusSkills: cleanedDraft.skills || [],
          },
          key
        );
      }
      const res = await updateProfile(cleanedDraft);
      if (res?.profile) setDraft(res.profile);
      setStatusMsg(t.profile.savedToast);
      toast.success(t.toasts.profileSavedTitle, t.toasts.profileSavedMsg);
    } catch (err) {
      const msg = err?.message || t.profile.errSave;
      setErrorMsg(msg);
      toast.error(t.toasts.saveFailedTitle, msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setDraft(profile);
    setTouched({});
    setUploadError('');
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleExport = () => {
    const payload = {
      id: session.id,
      role: session.role,
      email: session.email,
      profile: draft,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `beyondcampus-profile-${(session.id || 'user').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(t.profile.exportedToast);
    toast.success(t.toasts.profileExportedTitle, t.toasts.profileExportedMsg);
  };

  const handleConfirmReset = () => {
    const fresh = resetProfile();
    if (fresh) setDraft(fresh);
    setTouched({});
    setStatusMsg(t.profile.resetToast);
    toast.info(t.toasts.profileResetTitle, t.toasts.profileResetMsg);
    resetDialogRef.current?.close();
  };

  const handleSignOut = async () => {
    await signOut();
    toast.info(t.toasts.signedOutTitle, t.toasts.signedOutMsg);
    navigate('/');
  };

  const joinedLabel = session.createdAt
    ? new Date(session.createdAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Banner + Avatar Identity Header */}
      <section className="lg-card overflow-hidden rounded-2xl">
        <div className={`relative h-36 w-full overflow-hidden border-b border-[#e0dcd4] sm:h-44 dark:border-[#34312e] ${activeBanner.className}`}>
          {activeBanner.renderPattern()}
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {isCandidate && (
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#d6d0c6] bg-[#fffefc]/90 px-3 text-[11px] font-medium text-[#252422] backdrop-blur-sm dark:border-[#403d39] dark:bg-[#1e1d1b]/90 dark:text-[#fffcf2]">
                <EyeOff className="h-3.5 w-3.5 text-[#eb5e28]" strokeWidth={1.6} aria-hidden="true" />
                <span>{t.profile.blindVaultBadge}</span>
              </span>
            )}
          </div>
        </div>

        <div className="px-6 pb-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="relative -mt-12 w-fit shrink-0 sm:-mt-14">
                <ProfileAvatar
                  src={draft.avatarDataUrl}
                  preset={draft.avatarPreset}
                  name={draft.fullName}
                  fallback={session.id}
                  size="xl"
                  className="ring-4 ring-[#fffefc] dark:ring-[#1e1d1b]"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  aria-label={t.profile.uploadPhoto}
                  title={t.profile.uploadPhoto}
                  className="absolute bottom-0.5 right-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#d6d0c6] bg-[#fffefc] text-[#252422] shadow-sm transition-colors hover:border-[#eb5e28] hover:text-[#eb5e28] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#fffcf2]"
                >
                  <Camera className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarUpload}
                  className="sr-only"
                />
              </div>

              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display truncate text-2xl font-semibold tracking-[-0.02em] text-[#252422] dark:text-[#fffcf2]">
                    {draft.fullName || session.id}
                  </h1>
                  <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-[#d6d0c6] bg-[#f5f3f1] px-2.5 text-[11px] font-medium text-[#403d39] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#dbd9d6]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#eb5e28]" aria-hidden="true" />
                    {roleLabel}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6a655e] dark:text-[#928c84]">
                  <span className="font-mono-tabular">@{draft.handle || formatCompactId(session.id).toLowerCase()}</span>
                  <span className="font-mono-tabular" title={session.id}>{formatCompactId(session.id)}</span>
                  {draft.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      {draft.location}
                    </span>
                  )}
                  {joinedLabel && (
                    <span className="font-mono-tabular">
                      {t.profile.joinedLabel} {joinedLabel}
                    </span>
                  )}
                </div>
                {draft.bio && (
                  <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-[#403d39] dark:text-[#ccc5b9]">
                    {draft.bio}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeTab !== 'profile' && (
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="lg-pill inline-flex h-9 items-center px-4 text-xs font-medium"
                >
                  {t.profile.editProfileBtn}
                </button>
              )}
              <Link
                to={isReviewer ? '/reviewer/console' : role === 'recruiter' ? '/recruiter/dashboard' : '/candidate/workspace'}
                className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold"
              >
                <span>{t.profile.openWorkspaceBtn}</span>
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {uploadError && (
            <p role="alert" className="mt-3 flex items-center gap-2 text-xs text-[#97350e] dark:text-[#f7bfa9]">
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span>{uploadError}</span>
            </p>
          )}
        </div>
      </section>

      {/* Stats Row */}
      <section className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((item) => (
          <div key={item.label} className="lg-card min-w-0 rounded-xl p-5">
            <p className="text-xs text-[#6a655e] dark:text-[#928c84]">{item.label}</p>
            <div className="mt-2 flex items-center gap-2">
              <p
                title={item.rawValue || undefined}
                className="font-mono-tabular min-w-0 truncate text-lg font-semibold tracking-[-0.02em] text-[#252422] sm:text-xl dark:text-[#fffcf2]"
              >
                {item.value}
              </p>
              {item.copyable && (
                <button
                  type="button"
                  onClick={() => handleCopyId(item.rawValue)}
                  title={lang === 'hi' ? 'पूरी आईडी कॉपी करें' : 'Copy full ID'}
                  aria-label={lang === 'hi' ? 'पूरी आईडी कॉपी करें' : 'Copy full ID'}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#e0dcd4] bg-[#f5f3f1] text-[#6a655e] transition-colors hover:border-[#eb5e28] hover:text-[#eb5e28] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] dark:border-[#34312e] dark:bg-[#252422] dark:text-[#928c84]"
                >
                  {copiedId ? (
                    <Check className="h-3.5 w-3.5 text-[#16a34a] dark:text-[#4ade80]" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
            <p className="mt-1 truncate text-xs text-[#6a655e] dark:text-[#928c84]">{item.note}</p>
          </div>
        ))}
      </section>

      {/* Status Toast */}
      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#f39f7e] bg-[#fbdfd4]/70 px-4 py-3 text-xs font-medium text-[#652309] dark:border-[#97350e] dark:bg-[#321205]/70 dark:text-[#f7bfa9]"
        >
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-[#eb5e28]" strokeWidth={2} aria-hidden="true" />
            {statusMsg}
          </span>
          <button type="button" onClick={() => setStatusMsg('')} aria-label="Dismiss notification" className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10">
            <X className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-[#ca4713] bg-[#fbdfd4]/60 px-4 py-3 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205]/60 dark:text-[#f7bfa9]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label={t.profile.tabsAria}
        onKeyDown={handleTabKeyDown}
        className="mt-6 flex flex-wrap gap-2 border-b border-[#e0dcd4] pb-3 dark:border-[#34312e]"
      >
        {[
          { id: 'profile', label: t.profile.tabProfile, Icon: User },
          { id: 'preferences', label: t.profile.tabPreferences, Icon: SlidersHorizontal },
          { id: 'privacy', label: t.profile.tabPrivacy, Icon: Lock },
        ].map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={active}
              aria-controls={`panel-${id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(id)}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${
                active
                  ? 'bg-[#252422] text-[#fffcf2] dark:bg-[#fffcf2] dark:text-[#252422]'
                  : 'border border-[#d6d0c6] bg-[#fffefc] text-[#403d39] hover:border-[#ab9f8b] dark:border-[#34312e] dark:bg-[#1e1d1b] dark:text-[#ccc5b9] dark:hover:border-[#6a655e]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Panel: Profile */}
      {activeTab === 'profile' && (
        <form
          id="panel-profile"
          role="tabpanel"
          aria-labelledby="tab-profile"
          onSubmit={handleSave}
          noValidate
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          {/* Left: Visual Identity Studio */}
          <div className="space-y-6 lg:col-span-4">
            <div className="lg-card rounded-2xl p-5">
              <h2 className="font-display text-sm font-semibold text-[#252422] dark:text-[#fffcf2]">
                {t.profile.avatarStudioTitle}
              </h2>
              <p className="mt-1 text-xs text-[#6a655e] dark:text-[#928c84]">
                {t.profile.avatarStudioDesc}
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="lg-pill inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium"
                >
                  <Camera className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{uploading ? t.profile.uploading : t.profile.uploadPhoto}</span>
                </button>
                {draft.avatarDataUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="lg-pill inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium text-[#97350e] dark:text-[#f7bfa9]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                    <span>{t.profile.removePhoto}</span>
                  </button>
                )}
              </div>

              <p className="mt-4 text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                {t.profile.presetAvatarsLabel}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2.5">
                {PROFILE_AVATAR_PRESETS.map((preset) => {
                  const selected = !draft.avatarDataUrl && draft.avatarPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      aria-label={preset.label}
                      aria-pressed={selected}
                      className={`group flex flex-col items-center gap-1.5 rounded-xl border p-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${
                        selected
                          ? 'border-[#eb5e28] bg-[#fbdfd4]/50 dark:bg-[#321205]/50'
                          : 'border-[#e0dcd4] bg-[#fffefc] hover:border-[#ab9f8b] dark:border-[#34312e] dark:bg-[#161615] dark:hover:border-[#6a655e]'
                      }`}
                    >
                      <span className="h-11 w-11 overflow-hidden rounded-full border border-[#d6d0c6] dark:border-[#403d39]">
                        {preset.renderArtwork()}
                      </span>
                      <span className="w-full truncate text-center text-[11px] text-[#403d39] dark:text-[#ccc5b9]">
                        {preset.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg-card rounded-2xl p-5">
              <h2 className="font-display text-sm font-semibold text-[#252422] dark:text-[#fffcf2]">
                {t.profile.coverBannerTitle}
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {PROFILE_BANNERS.map((banner) => {
                  const selected = draft.banner === banner.id;
                  return (
                    <button
                      key={banner.id}
                      type="button"
                      onClick={() => updateField('banner', banner.id)}
                      aria-pressed={selected}
                      className={`overflow-hidden rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${
                        selected
                          ? 'border-[#eb5e28] ring-1 ring-[#eb5e28]'
                          : 'border-[#e0dcd4] hover:border-[#ab9f8b] dark:border-[#34312e] dark:hover:border-[#6a655e]'
                      }`}
                    >
                      <div className={`h-12 w-full overflow-hidden ${banner.className}`}>
                        {banner.renderPattern()}
                      </div>
                      <span className="block px-2.5 py-1.5 text-[11px] font-medium text-[#403d39] dark:text-[#ccc5b9]">
                        {banner.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Editable Fields */}
          <div className="lg-card rounded-2xl p-6 lg:col-span-8">
            <h2 className="font-display text-base font-semibold text-[#252422] dark:text-[#fffcf2]">
              {t.profile.detailsHeading}
            </h2>
            <p className="mt-1 text-xs text-[#6a655e] dark:text-[#928c84]">
              {isCandidate ? t.profile.detailsSubCandidate : t.profile.detailsSubStaff}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="pf-name" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {t.profile.fullNameLabel}
                </label>
                <input
                  ref={nameRef}
                  id="pf-name"
                  name="fullName"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={draft.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  onBlur={() => setTouched((p) => ({ ...p, fullName: true }))}
                  aria-invalid={Boolean(touched.fullName && errors.fullName)}
                  aria-describedby={touched.fullName && errors.fullName ? 'pf-name-err' : undefined}
                  className={`lg-input bc-field-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2] ${
                    touched.fullName && errors.fullName ? 'user-invalid-fallback' : ''
                  }`}
                />
                {touched.fullName && errors.fullName && (
                  <p id="pf-name-err" className="mt-1.5 flex items-center gap-1.5 text-xs text-[#97350e] dark:text-[#f7bfa9]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>{errors.fullName}</span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="pf-handle" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {t.profile.handleLabel}
                </label>
                <span className="mt-0.5 block text-[11px] text-[#6a655e] dark:text-[#928c84]">
                  {t.profile.handleHint}
                </span>
                <input
                  ref={handleRef}
                  id="pf-handle"
                  name="handle"
                  type="text"
                  pattern="[a-zA-Z0-9_\-]{3,24}"
                  value={draft.handle}
                  onChange={(e) => updateField('handle', e.target.value)}
                  onBlur={() => setTouched((p) => ({ ...p, handle: true }))}
                  aria-invalid={Boolean(touched.handle && errors.handle)}
                  aria-describedby={touched.handle && errors.handle ? 'pf-handle-err' : undefined}
                  className={`lg-input bc-field-input mt-1 h-11 w-full rounded-xl px-3.5 font-mono-tabular text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2] ${
                    touched.handle && errors.handle ? 'user-invalid-fallback' : ''
                  }`}
                />
                {touched.handle && errors.handle && (
                  <p id="pf-handle-err" className="mt-1.5 flex items-center gap-1.5 text-xs text-[#97350e] dark:text-[#f7bfa9]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>{errors.handle}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between">
                <label htmlFor="pf-bio" className="text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {t.profile.bioLabel}
                </label>
                <span className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">
                  {(draft.bio || '').length}/240
                </span>
              </div>
              <textarea
                id="pf-bio"
                name="bio"
                rows={3}
                maxLength={240}
                value={draft.bio}
                onChange={(e) => updateField('bio', e.target.value)}
                placeholder={t.profile.bioPlaceholder}
                className="lg-input mt-1.5 w-full resize-y rounded-xl p-3.5 text-sm leading-relaxed text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
              />
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="pf-location" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {t.profile.locationLabel}
                </label>
                <input
                  id="pf-location"
                  name="location"
                  type="text"
                  value={draft.location}
                  onChange={(e) => updateField('location', e.target.value)}
                  placeholder={t.profile.locationPlaceholder}
                  className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                />
              </div>

              {isCandidate ? (
                <div>
                  <label htmlFor="pf-college" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                    {t.profile.collegeLabel}
                  </label>
                  <input
                    id="pf-college"
                    name="college"
                    type="text"
                    value={draft.college}
                    onChange={(e) => updateField('college', e.target.value)}
                    placeholder={t.profile.collegePlaceholder}
                    className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                  />
                </div>
              ) : isReviewer ? (
                <div>
                  <label htmlFor="pf-specialty" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                    {t.profile.specialtyLabel}
                  </label>
                  <select
                    id="pf-specialty"
                    name="specialty"
                    value={draft.specialty}
                    onChange={(e) => updateField('specialty', e.target.value)}
                    className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                  >
                    <option value="Backend & APIs">Backend &amp; APIs</option>
                    <option value="Security & Telemetry">Security &amp; Telemetry</option>
                    <option value="Systems & Databases">Systems &amp; Databases</option>
                    <option value="Full-Stack Integrity">Full-Stack Integrity</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="pf-org" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                    {t.profile.orgLabel}
                  </label>
                  <input
                    id="pf-org"
                    name="organization"
                    type="text"
                    value={draft.organization}
                    onChange={(e) => updateField('organization', e.target.value)}
                    placeholder="Acme Engineering"
                    className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                  />
                </div>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
              {isCandidate ? (
                <>
                  <div>
                    <label htmlFor="pf-degree" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      {t.profile.degreeLabel}
                    </label>
                    <input
                      id="pf-degree"
                      name="degree"
                      type="text"
                      value={draft.degree}
                      onChange={(e) => updateField('degree', e.target.value)}
                      placeholder="B.Tech Computer Science"
                      className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pf-grad" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      {t.profile.gradYearLabel}
                    </label>
                    <input
                      id="pf-grad"
                      name="graduationYear"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={draft.graduationYear}
                      onChange={(e) => updateField('graduationYear', e.target.value.replace(/\D/g, ''))}
                      placeholder="2027"
                      className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 font-mono-tabular text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pf-cgpa" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      CGPA / %
                    </label>
                    <input
                      id="pf-cgpa"
                      name="cgpa"
                      type="text"
                      maxLength={16}
                      value={draft.cgpa || ''}
                      onChange={(e) => updateField('cgpa', e.target.value)}
                      placeholder="8.6 / 10"
                      className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 font-mono-tabular text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                    />
                  </div>
                </>
              ) : isReviewer ? (
                <>
                  <div>
                    <label htmlFor="pf-org-rev" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      {t.profile.orgLabel}
                    </label>
                    <input
                      id="pf-org-rev"
                      name="organization"
                      type="text"
                      value={draft.organization}
                      onChange={(e) => updateField('organization', e.target.value)}
                      placeholder={`${BRAND.name} Trust Team`}
                      className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pf-avail" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      {t.profile.availabilityLabel}
                    </label>
                    <select
                      id="pf-avail"
                      name="availability"
                      value={draft.availability}
                      onChange={(e) => updateField('availability', e.target.value)}
                      className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                    >
                      <option value="active">{t.profile.statusActive}</option>
                      <option value="away">{t.profile.statusAway}</option>
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="pf-title" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      {t.profile.roleTitleLabel}
                    </label>
                    <input
                      id="pf-title"
                      name="title"
                      type="text"
                      value={draft.title}
                      onChange={(e) => updateField('title', e.target.value)}
                      placeholder="Engineering Hiring Lead"
                      className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pf-industry" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      {lang === 'hi' ? 'उद्योग क्षेत्र' : 'Industry'}
                    </label>
                    <input
                      id="pf-industry"
                      name="industry"
                      type="text"
                      value={draft.industry || ''}
                      onChange={(e) => updateField('industry', e.target.value)}
                      placeholder="FinTech & Cloud APIs"
                      className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pf-size" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      {lang === 'hi' ? 'कंपनी का आकार' : 'Company Size'}
                    </label>
                    <input
                      id="pf-size"
                      name="companySize"
                      type="text"
                      value={draft.companySize || ''}
                      onChange={(e) => updateField('companySize', e.target.value)}
                      placeholder="50–200 employees"
                      className="lg-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2]"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Skill / Focus Tags */}
            <div className="mt-6 border-t border-[#e0dcd4] pt-5 dark:border-[#34312e]">
              <label htmlFor="pf-skill-input" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                {isCandidate ? t.profile.skillsLabel : t.profile.focusTagsLabel}{' '}
                <span className="font-mono-tabular text-[#6a655e] dark:text-[#928c84]">
                  ({(draft.skills || []).length}/8)
                </span>
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {(draft.skills || []).map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#d6d0c6] bg-[#f5f3f1] px-3 text-xs font-medium text-[#252422] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#fffcf2]"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      aria-label={`Remove ${skill}`}
                      className="rounded-full p-0.5 text-[#6a655e] hover:text-[#eb5e28]"
                    >
                      <X className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  id="pf-skill-input"
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSkill();
                    }
                  }}
                  placeholder={t.profile.addSkillPlaceholder}
                  disabled={(draft.skills || []).length >= 8}
                  className="lg-input h-10 flex-1 rounded-xl px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 disabled:opacity-50 dark:text-[#fffcf2]"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  disabled={(draft.skills || []).length >= 8 || !skillInput.trim()}
                  className="lg-pill inline-flex h-10 items-center gap-1.5 px-4 text-xs font-medium disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                  <span>{t.profile.addBtn}</span>
                </button>
              </div>
            </div>

            {/* Links */}
            <div className="mt-6 border-t border-[#e0dcd4] pt-5 dark:border-[#34312e]">
              <h3 className="text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                {t.profile.linksHeading}
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[
                  { id: 'pf-github', key: 'github', label: 'GitHub', placeholder: 'https://github.com/username', ref: githubRef },
                  { id: 'pf-linkedin', key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username', ref: linkedinRef },
                  { id: 'pf-website', key: 'website', label: t.profile.websiteLabel, placeholder: 'https://example.com', ref: websiteRef },
                ].map(({ id, key, label, placeholder, ref }) => (
                  <div key={key}>
                    <label htmlFor={id} className="block text-xs text-[#6a655e] dark:text-[#928c84]">
                      {label}
                    </label>
                    <input
                      ref={ref}
                      id={id}
                      type="url"
                      value={draft.links?.[key] || ''}
                      onChange={(e) => updateLink(key, e.target.value)}
                      onBlur={() => setTouched((p) => ({ ...p, [key]: true }))}
                      placeholder={placeholder}
                      aria-invalid={Boolean(touched[key] && errors[key])}
                      className={`lg-input bc-field-input mt-1 h-10 w-full rounded-xl px-3 text-xs text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2] ${
                        touched[key] && errors[key] ? 'user-invalid-fallback' : ''
                      }`}
                    />
                    {touched[key] && errors[key] && (
                      <p className="mt-1 text-[11px] text-[#97350e] dark:text-[#f7bfa9]">
                        {errors[key]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Action bar */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e0dcd4] pt-5 dark:border-[#34312e]">
              <p className="text-xs text-[#6a655e] dark:text-[#928c84]">
                {isDirty ? t.profile.unsavedChanges : t.profile.allSaved}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscard}
                  disabled={!isDirty || saving}
                  className="lg-pill inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{t.profile.discardBtn}</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-5 text-xs font-semibold disabled:opacity-60"
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{saving ? t.profile.savingBtn : t.profile.saveBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Panel: Preferences */}
      {activeTab === 'preferences' && (
        <div
          id="panel-preferences"
          role="tabpanel"
          aria-labelledby="tab-preferences"
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          <div className="lg-card rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-[#252422] dark:text-[#fffcf2]">
              {t.profile.appearanceLabel}
            </h2>
            <p className="mt-1 text-xs text-[#6a655e] dark:text-[#928c84]">
              {t.profile.appearanceDesc}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { id: 'light', label: t.profile.lightLabel, Icon: Sun },
                { id: 'dark', label: t.profile.darkLabel, Icon: Moon },
              ].map(({ id, label, Icon }) => {
                const active = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (theme !== id) toggleTheme();
                    }}
                    aria-pressed={active}
                    className={`flex items-center gap-2.5 rounded-xl border p-4 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${
                      active
                        ? 'border-[#eb5e28] bg-[#fbdfd4]/45 text-[#252422] dark:bg-[#321205]/50 dark:text-[#fffcf2]'
                        : 'border-[#e0dcd4] bg-[#fffefc] text-[#403d39] hover:border-[#ab9f8b] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#ccc5b9]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[#eb5e28]" strokeWidth={1.6} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <h3 className="font-display mt-6 text-base font-semibold text-[#252422] dark:text-[#fffcf2]">
              {t.footer.langLabel}
            </h3>
            <p className="mt-1 text-xs text-[#6a655e] dark:text-[#928c84]">
              {t.profile.languageDesc}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { id: 'en', label: 'English' },
                { id: 'hi', label: 'हिन्दी' },
              ].map(({ id, label }) => {
                const active = lang === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLang(id)}
                    aria-pressed={active}
                    className={`flex items-center gap-2.5 rounded-xl border p-4 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${
                      active
                        ? 'border-[#eb5e28] bg-[#fbdfd4]/45 text-[#252422] dark:bg-[#321205]/50 dark:text-[#fffcf2]'
                        : 'border-[#e0dcd4] bg-[#fffefc] text-[#403d39] hover:border-[#ab9f8b] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#ccc5b9]'
                    }`}
                  >
                    <Languages className="h-4 w-4 shrink-0 text-[#eb5e28]" strokeWidth={1.6} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg-card flex flex-col justify-between gap-6 rounded-2xl p-6">
            <div>
              <h2 className="font-display text-base font-semibold text-[#252422] dark:text-[#fffcf2]">
                {t.profile.notificationsTitle}
              </h2>
              <p className="mt-1 text-xs text-[#6a655e] dark:text-[#928c84]">
                {t.profile.notificationsDesc}
              </p>
              <div className="mt-4 space-y-3">
                <SwitchRow
                  id="ntf-assess"
                  title={t.profile.ntfAssessmentTitle}
                  desc={t.profile.ntfAssessmentDesc}
                  checked={Boolean(draft.notifications?.assessmentUpdates)}
                  onChange={(v) => updateNotification('assessmentUpdates', v)}
                />
                <SwitchRow
                  id="ntf-review"
                  title={t.profile.ntfReviewTitle}
                  desc={t.profile.ntfReviewDesc}
                  checked={Boolean(draft.notifications?.reviewAlerts)}
                  onChange={(v) => updateNotification('reviewAlerts', v)}
                />
                <SwitchRow
                  id="ntf-digest"
                  title={t.profile.ntfDigestTitle}
                  desc={t.profile.ntfDigestDesc}
                  checked={Boolean(draft.notifications?.weeklyDigest)}
                  onChange={(v) => updateNotification('weeklyDigest', v)}
                />
              </div>
            </div>

            <div className="border-t border-[#e0dcd4] pt-4 dark:border-[#34312e]">
              <button
                type="button"
                onClick={handleExport}
                className="lg-pill inline-flex h-9 items-center gap-2 px-4 text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>{t.profile.exportBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Panel: Privacy & Account */}
      {activeTab === 'privacy' && (
        <div
          id="panel-privacy"
          role="tabpanel"
          aria-labelledby="tab-privacy"
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          <div className="lg-card rounded-2xl p-6">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#eb5e28]" strokeWidth={1.6} aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#252422] dark:text-[#fffcf2]">
                {t.profile.privacyHeading}
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#403d39] dark:text-[#ccc5b9]">
              {isCandidate ? t.profile.privacyCandidateDesc : t.profile.privacyStaffDesc}
            </p>
            <div className="lg-well mt-5 space-y-2.5 rounded-xl p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6a655e] dark:text-[#928c84]">{t.profile.accountEmail}</span>
                <span className="font-mono-tabular truncate font-medium text-[#252422] dark:text-[#fffcf2]">
                  {session.email}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6a655e] dark:text-[#928c84]">{t.profile.accountRole}</span>
                <span className="font-medium text-[#252422] dark:text-[#fffcf2]">{roleLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="shrink-0 text-[#6a655e] dark:text-[#928c84]">{t.profile.accountId}</span>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span title={session.id} className="font-mono-tabular truncate font-medium text-[#252422] dark:text-[#fffcf2]">
                    {formatCompactId(session.id)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyId(session.id)}
                    aria-label={lang === 'hi' ? 'पूरी आईडी कॉपी करें' : 'Copy full ID'}
                    title={lang === 'hi' ? 'पूरी आईडी कॉपी करें' : 'Copy full ID'}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#d6d0c6] bg-[#fffefc] text-[#6a655e] hover:border-[#eb5e28] hover:text-[#eb5e28] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#928c84]"
                  >
                    {copiedId ? <Check className="h-3 w-3 text-[#16a34a]" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                  </button>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6a655e] dark:text-[#928c84]">{t.profile.authModeLabel}</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#252422] dark:text-[#fffcf2]">
                  <Globe className="h-3.5 w-3.5 text-[#eb5e28]" strokeWidth={1.6} aria-hidden="true" />
                  {isSupabaseAuth ? t.authPage.liveSupabase : t.authPage.localDemoMode}
                </span>
              </div>
            </div>
          </div>

          <div className="lg-card flex flex-col justify-between gap-5 rounded-2xl p-6">
            <div>
              <h2 className="font-display text-base font-semibold text-[#252422] dark:text-[#fffcf2]">
                {t.profile.accountActionsTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6a655e] dark:text-[#928c84]">
                {t.profile.accountActionsDesc}
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => resetDialogRef.current?.showModal()}
                  className="lg-pill inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{t.profile.resetProfileBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#ca4713] bg-[#fbdfd4] px-4 text-xs font-semibold text-[#652309] transition-colors hover:bg-[#f7bfa9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9] dark:hover:bg-[#652309]"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{t.shell.signOut}</span>
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#6a655e] dark:text-[#928c84]">
              {t.profile.storageNote}
            </p>
          </div>

          <MfaSettingsCard />
        </div>
      )}

      {/* Confirmation dialog for resetting profile */}
      <dialog
        ref={resetDialogRef}
        aria-labelledby="reset-dialog-title"
        className="m-auto w-full max-w-sm rounded-2xl border border-[#d6d0c6] bg-[#fffefc] p-6 text-[#252422] shadow-xl backdrop:bg-black/50 dark:border-[#403d39] dark:bg-[#1e1d1b] dark:text-[#fffcf2]"
      >
        <h2 id="reset-dialog-title" className="font-display text-base font-semibold">
          {t.profile.resetDialogTitle}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#6a655e] dark:text-[#928c84]">
          {t.profile.resetDialogDesc}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => resetDialogRef.current?.close()}
            className="lg-pill h-9 px-4 text-xs font-medium"
          >
            {t.profile.cancelBtn}
          </button>
          <button
            type="button"
            onClick={handleConfirmReset}
            className="lg-pill-primary h-9 px-4 text-xs font-semibold"
          >
            {t.profile.confirmResetBtn}
          </button>
        </div>
      </dialog>
    </div>
  );
}
