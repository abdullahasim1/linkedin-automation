import React from 'react';

const AGENT_THEMES = {
  scout: {
    primary: '#0d9488',
    light: '#ccfbf1',
    visor: '#134e4a',
    glow: '#2dd4bf',
  },
  hook: {
    primary: '#2563eb',
    light: '#dbeafe',
    visor: '#1e3a8a',
    glow: '#60a5fa',
  },
  echo: {
    primary: '#7c3aed',
    light: '#ede9fe',
    visor: '#4c1d95',
    glow: '#a78bfa',
  },
  frame: {
    primary: '#ea580c',
    light: '#ffedd5',
    visor: '#7c2d12',
    glow: '#fb923c',
  },
};

export function PaperPlaneIcon({ size = 16, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M22 2L11 13" />
      <path d="M22 2L15 22L11 13L2 9L22 2Z" />
    </svg>
  );
}

export default function AgentAvatar({ id = 'hook', size = 48 }) {
  const theme = AGENT_THEMES[id] || AGENT_THEMES.hook;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Soft circular badge */}
      <circle cx="32" cy="32" r="30" fill={theme.light} />

      {/* Antenna */}
      <line x1="32" y1="8" x2="32" y2="15" stroke={theme.primary} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="32" cy="7.5" r="3" fill={theme.glow} stroke={theme.primary} strokeWidth="1.8" />

      {/* Side ears */}
      <rect x="10" y="27" width="5" height="12" rx="2.5" fill={theme.primary} />
      <rect x="49" y="27" width="5" height="12" rx="2.5" fill={theme.primary} />

      {/* Head shell */}
      <rect
        x="14"
        y="15"
        width="36"
        height="34"
        rx="11"
        fill="#ffffff"
        stroke={theme.primary}
        strokeWidth="2.6"
      />

      {/* Visor */}
      <rect x="19" y="22" width="26" height="14" rx="6" fill={theme.visor} />

      {/* Eyes / expression per agent */}
      {id === 'scout' && (
        <>
          <circle cx="26.5" cy="29" r="3" fill={theme.glow} />
          <circle cx="37.5" cy="29" r="3" fill={theme.glow} />
          <circle cx="27.2" cy="28.2" r="1" fill="#ffffff" />
          <circle cx="38.2" cy="28.2" r="1" fill="#ffffff" />
        </>
      )}
      {id === 'hook' && (
        <>
          <rect x="23.5" y="27" width="6" height="4" rx="2" fill={theme.glow} />
          <rect x="34.5" y="27" width="6" height="4" rx="2" fill={theme.glow} />
        </>
      )}
      {id === 'echo' && (
        <>
          <path d="M23.5 29.5 Q26.5 26 29.5 29.5" stroke={theme.glow} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M34.5 29.5 Q37.5 26 40.5 29.5" stroke={theme.glow} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {id === 'frame' && (
        <>
          <rect x="24" y="26.5" width="5" height="5" rx="1.4" fill={theme.glow} />
          <rect x="35" y="26.5" width="5" height="5" rx="1.4" fill={theme.glow} />
        </>
      )}

      {/* Friendly smile / status bar */}
      <path
        d="M25 41.5 Q32 45 39 41.5"
        stroke={theme.primary}
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
