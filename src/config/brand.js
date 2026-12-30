import { ENV } from '../services/env.js';

function splitBrandName(rawName = 'BeyondCampus') {
  const clean = String(rawName || 'BeyondCampus').trim();
  const spaceParts = clean.split(/\s+/).filter(Boolean);
  if (spaceParts.length >= 2) {
    return { prefix: spaceParts.slice(0, -1).join(' ') + ' ', suffix: spaceParts[spaceParts.length - 1] };
  }
  const camelMatch = clean.match(/^([A-Z]?[a-z0-9]+)([A-Z][A-Za-z0-9]*)$/);
  if (camelMatch) {
    return { prefix: camelMatch[1], suffix: camelMatch[2] };
  }
  return { prefix: clean, suffix: '' };
}

const parts = splitBrandName(ENV.appName);

export const BRAND = {
  name: ENV.appName,
  prefix: parts.prefix,
  suffix: parts.suffix,
  tagline: ENV.brandTagline,
  logoUrl: ENV.brandLogoUrl,
  accent: ENV.brandAccent,
  copyrightText: ENV.copyrightText,
  socials: [
    ENV.instagramUrl ? { name: 'Instagram', href: ENV.instagramUrl, key: 'instagram' } : null,
    ENV.linkedinUrl ? { name: 'LinkedIn', href: ENV.linkedinUrl, key: 'linkedin' } : null,
    ENV.githubUrl ? { name: 'GitHub', href: ENV.githubUrl, key: 'github' } : null,
  ].filter(Boolean),
};

export function applyWhiteLabelBranding() {
  if (typeof document === 'undefined') return;
  document.title = BRAND.tagline ? `${BRAND.name} — ${BRAND.tagline}` : BRAND.name;
  if (BRAND.accent) {
    document.documentElement.style.setProperty('--bc-accent', BRAND.accent);
  }
}
