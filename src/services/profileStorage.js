const PROFILE_PREFIX = 'bc_profile_v1:';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const AVATAR_SIZE = 192;

export function formatCompactId(id) {
  const value = String(id || '').trim();
  if (value.length <= 13) return value || '—';
  return `${value.slice(0, 7)}…${value.slice(-4)}`;
}

export const ALLOWED_AVATAR_PRESETS = new Set([
  'ember-orbit',
  'ink-prism',
  'stone-arch',
  'warm-signal',
  'draft-grid',
  'horizon-mark',
]);

export const ALLOWED_BANNERS = new Set(['grid', 'draft', 'contours', 'slate']);

export function profileStorageKey(session) {
  if (!session) return null;
  const raw = session.userId || session.email || session.id;
  if (!raw) return null;
  return `${PROFILE_PREFIX}${String(raw).trim().toLowerCase()}`;
}

export function buildDefaultProfile(session) {
  if (!session) return null;
  const role = session.role || 'candidate';
  const emailLocal = (session.email || '')
    .split('@')[0]
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toLowerCase();
  const defaultPreset =
    role === 'reviewer'
      ? 'stone-arch'
      : role === 'recruiter'
      ? 'ink-prism'
      : 'ember-orbit';
  const defaultBanner =
    role === 'reviewer'
      ? 'contours'
      : role === 'recruiter'
      ? 'slate'
      : 'grid';
  const defaultName =
    session.fullName ||
    (role === 'reviewer'
      ? 'BeyondCampus Reviewer'
      : role === 'recruiter'
      ? 'Hiring Partner'
      : 'Candidate Builder');

  return {
    fullName: defaultName,
    handle: emailLocal || (session.id || 'member').toLowerCase(),
    bio: '',
    location: '',
    avatarPreset: defaultPreset,
    avatarDataUrl: '',
    banner: defaultBanner,
    college: session.college || '',
    degree: '',
    graduationYear: '',
    cgpa: '',
    organization: session.organization || '',
    title: '',
    specialty: session.specialty || (role === 'reviewer' ? 'Backend & APIs' : ''),
    availability: 'active',
    skills:
      role === 'candidate'
        ? ['Python', 'FastAPI']
        : role === 'recruiter'
        ? ['Backend', 'APIs']
        : ['Security', 'Telemetry'],
    links: {
      github: '',
      linkedin: '',
      website: '',
    },
    notifications: {
      assessmentUpdates: true,
      reviewAlerts: true,
      weeklyDigest: false,
    },
    updatedAt: null,
  };
}

export function readStoredProfile(session) {
  const defaults = buildDefaultProfile(session);
  if (!defaults) return null;
  if (typeof window === 'undefined') return defaults;
  const key = profileStorageKey(session);
  if (!key) return defaults;
  try {
    let raw = window.localStorage.getItem(key);
    if (!raw && session.userId && session.email) {
      raw = window.localStorage.getItem(`${PROFILE_PREFIX}${String(session.email).trim().toLowerCase()}`);
    }
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    return {
      ...defaults,
      ...saved,
      avatarPreset: ALLOWED_AVATAR_PRESETS.has(saved?.avatarPreset)
        ? saved.avatarPreset
        : defaults.avatarPreset,
      banner: ALLOWED_BANNERS.has(saved?.banner) ? saved.banner : defaults.banner,
      skills: Array.isArray(saved?.skills)
        ? saved.skills.filter((s) => typeof s === 'string' && s.trim()).slice(0, 8)
        : defaults.skills,
      links: {
        ...defaults.links,
        ...(saved?.links && typeof saved.links === 'object' ? saved.links : {}),
      },
      notifications: {
        ...defaults.notifications,
        ...(saved?.notifications && typeof saved.notifications === 'object'
          ? saved.notifications
          : {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function writeStoredProfile(session, profile) {
  const key = profileStorageKey(session);
  if (!key || typeof window === 'undefined') return profile;
  const next = {
    ...profile,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    throw new Error('Could not save profile locally (browser storage full or blocked).');
  }
  return next;
}

export function clearStoredProfile(session) {
  const key = profileStorageKey(session);
  if (!key || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage restrictions
  }
}

export function computeProfileCompletion(profile, role = 'candidate') {
  if (!profile) return 0;
  const checks = [
    Boolean(profile.fullName?.trim()),
    Boolean(profile.handle?.trim()),
    Boolean(profile.bio?.trim()),
    Boolean(profile.location?.trim()),
    Boolean(profile.avatarDataUrl || profile.avatarPreset),
    Boolean(profile.links?.github?.trim() || profile.links?.linkedin?.trim() || profile.links?.website?.trim()),
  ];
  if (role === 'candidate') {
    checks.push(Boolean(profile.college?.trim() || profile.degree?.trim()));
    checks.push((profile.skills?.length || 0) >= 2);
  } else if (role === 'reviewer' || role === 'admin') {
    checks.push(Boolean(profile.specialty?.trim()));
    checks.push(Boolean(profile.organization?.trim()));
  } else {
    checks.push(Boolean(profile.organization?.trim()));
    checks.push(Boolean(profile.title?.trim()));
  }
  const done = checks.filter(Boolean).length;
  return Math.round((done / checks.length) * 100);
}

export function isValidProfileUrl(value) {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function processAvatarImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Please choose a PNG, JPEG, or WebP image file.'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error('Image must be 5 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = AVATAR_SIZE;
          canvas.height = AVATAR_SIZE;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          resolve(dataUrl.startsWith('data:image/') ? dataUrl : canvas.toDataURL('image/webp', 0.8));
        } catch {
          resolve(String(reader.result));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getInitials(name = '', fallback = 'BC') {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return fallback.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
