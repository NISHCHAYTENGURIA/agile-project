'use client';

import React from 'react';

interface AvatarProps {
  name?: string | null;
  avatar?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-5 w-5 text-[10px]',
  sm: 'h-6 w-6 text-xs',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

const BG_PALETTE = [
  'bg-indigo-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-sky-600',
  'bg-rose-600',
  'bg-violet-600',
];

function pickColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BG_PALETTE[Math.abs(hash) % BG_PALETTE.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function Avatar({ name, avatar, size = 'sm', online, className = '' }: AvatarProps) {
  const label = name || 'Unassigned';
  const isUnassigned = !name;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`} title={label}>
      {avatar ? (
        <img
          src={avatar}
          alt={label}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover ring-2 ring-white`}
        />
      ) : (
        <div
          className={`${SIZE_CLASSES[size]} ${
            isUnassigned ? 'bg-slate-200 text-slate-500' : `${pickColor(label)} text-white`
          } flex items-center justify-center rounded-full font-semibold ring-2 ring-white select-none`}
        >
          {isUnassigned ? '?' : getInitials(label)}
        </div>
      )}
      {online !== undefined && (
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
            online ? 'bg-emerald-500' : 'bg-slate-300'
          }`}
        />
      )}
    </div>
  );
}
