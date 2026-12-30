import { useState, useEffect } from 'react';
import { getInitials } from '../services/profileStorage';

export const PROFILE_AVATAR_PRESETS = [
  {
    id: 'ember-orbit',
    label: 'Ember Orbit',
    bg: '#eb5e28',
    fg: '#fffcf2',
    accent: '#252422',
    renderArtwork: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#eb5e28" />
        <circle cx="32" cy="32" r="24" fill="none" stroke="#fffcf2" strokeOpacity="0.28" strokeWidth="1.5" />
        <circle cx="32" cy="24" r="10" fill="#fffcf2" />
        <path d="M14 56c2-11 9.5-17 18-17s16 6 18 17" fill="#252422" />
        <circle cx="50" cy="18" r="4" fill="#252422" fillOpacity="0.8" />
      </svg>
    ),
  },
  {
    id: 'ink-prism',
    label: 'Ink Prism',
    bg: '#252422',
    fg: '#fffcf2',
    accent: '#eb5e28',
    renderArtwork: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#252422" />
        <path d="M0 44L32 18L64 44V64H0Z" fill="#403d39" />
        <polygon points="32,12 46,36 18,36" fill="none" stroke="#eb5e28" strokeWidth="2.5" />
        <circle cx="32" cy="28" r="5" fill="#fffcf2" />
        <line x1="8" y1="50" x2="56" y2="50" stroke="#ccc5b9" strokeOpacity="0.35" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'stone-arch',
    label: 'Stone Arch',
    bg: '#403d39',
    fg: '#fffcf2',
    accent: '#ccc5b9',
    renderArtwork: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#403d39" />
        <path d="M14 64V34a18 18 0 0 1 36 0v30" fill="#6a655e" />
        <path d="M22 64V38a10 10 0 0 1 20 0v26" fill="#252422" />
        <circle cx="32" cy="26" r="6" fill="#eb5e28" />
        <rect x="8" y="8" width="48" height="48" rx="4" fill="none" stroke="#fffcf2" strokeOpacity="0.16" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    id: 'warm-signal',
    label: 'Warm Signal',
    bg: '#f5f3f1',
    fg: '#252422',
    accent: '#eb5e28',
    renderArtwork: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#eae8e3" />
        <circle cx="32" cy="32" r="22" fill="none" stroke="#6a655e" strokeOpacity="0.3" strokeWidth="1.5" strokeDasharray="3 4" />
        <circle cx="32" cy="25" r="9.5" fill="#252422" />
        <path d="M15 56c2-10.5 9-16.5 17-16.5S47 45.5 49 56" fill="#eb5e28" />
        <circle cx="32" cy="25" r="3" fill="#fffcf2" />
      </svg>
    ),
  },
  {
    id: 'draft-grid',
    label: 'Draft Grid',
    bg: '#161615',
    fg: '#fffcf2',
    accent: '#eb5e28',
    renderArtwork: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#161615" />
        <path d="M16 0v64M32 0v64M48 0v64M0 16h64M0 32h64M0 48h64" stroke="#6a655e" strokeOpacity="0.32" strokeWidth="1" />
        <rect x="16" y="16" width="16" height="16" fill="#eb5e28" />
        <rect x="32" y="32" width="16" height="16" fill="#fffcf2" />
        <circle cx="40" cy="24" r="6" fill="#ccc5b9" />
      </svg>
    ),
  },
  {
    id: 'horizon-mark',
    label: 'Horizon Mark',
    bg: '#652309',
    fg: '#fffcf2',
    accent: '#f39f7e',
    renderArtwork: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#652309" />
        <circle cx="32" cy="36" r="16" fill="#eb5e28" />
        <rect x="0" y="38" width="64" height="26" fill="#252422" />
        <line x1="10" y1="45" x2="54" y2="45" stroke="#f7bfa9" strokeOpacity="0.55" strokeWidth="1.5" />
        <line x1="18" y1="52" x2="46" y2="52" stroke="#ccc5b9" strokeOpacity="0.4" strokeWidth="1.5" />
      </svg>
    ),
  },
];

export const PROFILE_BANNERS = [
  {
    id: 'grid',
    label: 'Draft Grid',
    className: 'bg-[#f5f3f1] dark:bg-[#1a1917]',
    renderPattern: () => (
      <svg className="h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 180" aria-hidden="true">
        <defs>
          <pattern id="bc-banner-grid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M 36 0 L 0 0 0 36" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="800" height="180" fill="url(#bc-banner-grid)" className="text-[#403d39] dark:text-[#ccc5b9]" />
        <circle cx="670" cy="90" r="88" fill="none" stroke="#eb5e28" strokeOpacity="0.42" strokeWidth="1.5" />
        <circle cx="670" cy="90" r="54" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.2" className="text-[#403d39] dark:text-[#ccc5b9]" />
        <circle cx="670" cy="90" r="8" fill="#eb5e28" />
        <line x1="40" y1="140" x2="290" y2="140" stroke="#eb5e28" strokeOpacity="0.35" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'contours',
    label: 'Contours',
    className: 'bg-[#eae8e3] dark:bg-[#161615]',
    renderPattern: () => (
      <svg className="h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 180" aria-hidden="true">
        <path d="M-40 140 Q 160 40, 380 120 T 840 70" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" className="text-[#403d39] dark:text-[#ccc5b9]" />
        <path d="M-40 165 Q 200 70, 420 140 T 840 105" fill="none" stroke="#eb5e28" strokeOpacity="0.45" strokeWidth="1.5" />
        <path d="M-40 95 Q 190 5, 410 85 T 840 35" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.2" className="text-[#403d39] dark:text-[#ccc5b9]" />
        <rect x="640" y="34" width="90" height="2" fill="#eb5e28" fillOpacity="0.6" />
        <circle cx="730" cy="35" r="4" fill="#eb5e28" />
      </svg>
    ),
  },
  {
    id: 'draft',
    label: 'Diagonal Draft',
    className: 'bg-[#fffcf2] dark:bg-[#1e1d1b]',
    renderPattern: () => (
      <svg className="h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 180" aria-hidden="true">
        <defs>
          <pattern id="bc-banner-diag" width="24" height="24" patternTransform="rotate(35)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="24" stroke="currentColor" strokeOpacity="0.11" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="800" height="180" fill="url(#bc-banner-diag)" className="text-[#403d39] dark:text-[#ccc5b9]" />
        <polygon points="560,180 650,20 740,180" fill="#eb5e28" fillOpacity="0.14" stroke="#eb5e28" strokeOpacity="0.5" strokeWidth="1.5" />
        <polygon points="620,180 685,68 750,180" fill="none" stroke="currentColor" strokeOpacity="0.24" strokeWidth="1.2" className="text-[#252422] dark:text-[#fffcf2]" />
      </svg>
    ),
  },
  {
    id: 'slate',
    label: 'Warm Slate',
    className: 'bg-[#252422] dark:bg-[#111110]',
    renderPattern: () => (
      <svg className="h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 180" aria-hidden="true">
        <path d="M0 140H800M0 90H800M0 40H800" stroke="#ccc5b9" strokeOpacity="0.12" strokeWidth="1" />
        <path d="M120 0V180M280 0V180M440 0V180M600 0V180M740 0V180" stroke="#ccc5b9" strokeOpacity="0.1" strokeWidth="1" />
        <rect x="600" y="40" width="140" height="50" fill="#eb5e28" fillOpacity="0.2" stroke="#eb5e28" strokeOpacity="0.65" strokeWidth="1.5" />
        <circle cx="600" cy="90" r="4" fill="#eb5e28" />
        <circle cx="740" cy="40" r="4" fill="#fffcf2" fillOpacity="0.85" />
      </svg>
    ),
  },
];

const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-24 w-24 text-2xl',
};

export default function ProfileAvatar({
  src,
  preset = 'ember-orbit',
  name = '',
  fallback = 'BC',
  size = 'sm',
  className = '',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const presetObj =
    PROFILE_AVATAR_PRESETS.find((item) => item.id === preset) || PROFILE_AVATAR_PRESETS[0];

  if (src && !imgFailed) {
    return (
      <span
        className={`relative inline-flex shrink-0 overflow-hidden rounded-full border border-[#d6d0c6] bg-[#eae8e3] dark:border-[#403d39] dark:bg-[#252422] ${sizeClass} ${className}`}
      >
        <img
          src={src}
          alt={name ? `${name} profile photo` : 'Profile photo'}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#d6d0c6] dark:border-[#403d39] ${sizeClass} ${className}`}
      style={{ backgroundColor: presetObj.bg, color: presetObj.fg }}
      title={name || fallback}
    >
      {presetObj.renderArtwork()}
      <span className="sr-only">{getInitials(name, fallback)}</span>
    </span>
  );
}
