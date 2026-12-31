/**
 * Safe environment reader compatible with both Vite (`import.meta.env`)
 * and Node.js ESM (`node --test`).
 */
const metaEnv =
  typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

export const ENV = {
  apiBaseUrl: metaEnv.VITE_API_URL || (metaEnv.PROD ? '/api/v1' : 'http://localhost:8000/api/v1'),
  useMockApi: metaEnv.VITE_USE_MOCK_API !== 'false',
  teachbackEnabled: metaEnv.VITE_ENABLE_TEACHBACK === "true",
  appName: metaEnv.VITE_APP_NAME || 'BeyondCampus',
  brandTagline: (metaEnv.VITE_BRAND_TAGLINE || '').trim(),
  brandLogoUrl: (metaEnv.VITE_BRAND_LOGO_URL || '').trim(),
  brandAccent: (metaEnv.VITE_BRAND_ACCENT || '').trim(),
  githubUrl: (metaEnv.VITE_GITHUB_URL || '').trim(),
  linkedinUrl: (metaEnv.VITE_LINKEDIN_URL || '').trim(),
  instagramUrl: (metaEnv.VITE_INSTAGRAM_URL || '').trim(),
  copyrightText: (metaEnv.VITE_COPYRIGHT_TEXT || '').trim(),
  defaultLang: metaEnv.VITE_DEFAULT_LANG === 'hi' ? 'hi' : 'en',
  shortlistCutoff: Number(metaEnv.VITE_SHORTLIST_CUTOFF) || 75,
  pasteFlagThreshold: Number(metaEnv.VITE_PASTE_FLAG_THRESHOLD) || 40,
  supabaseUrl: (metaEnv.VITE_SUPABASE_URL || '').trim(),
  supabasePublishableKey: (
    metaEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
    metaEnv.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim(),
  authMode: metaEnv.VITE_AUTH_MODE || 'auto',
};

export const isSupabaseConfigured = Boolean(
  ENV.supabaseUrl && ENV.supabasePublishableKey
);
