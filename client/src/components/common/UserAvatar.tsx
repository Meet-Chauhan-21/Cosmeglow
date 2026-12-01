import React, { useState } from 'react';

interface UserAvatarProps {
  name?: string;
  src?: string;
  /** Tailwind size + text classes, e.g. "w-11 h-11 text-sm" */
  className?: string;
}

const GRADIENTS = [
  'from-rose-400 to-pink-600',
  'from-violet-400 to-purple-600',
  'from-sky-400 to-blue-600',
  'from-emerald-400 to-teal-600',
  'from-amber-400 to-orange-600',
  'from-fuchsia-400 to-pink-600',
];

const initialsOf = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'U';

const gradientFor = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return GRADIENTS[hash % GRADIENTS.length];
};

/** Round profile picture; falls back to coloured initials when there is no photo. */
export const UserAvatar: React.FC<UserAvatarProps> = ({ name, src, className = 'w-11 h-11 text-sm' }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!src && failedSrc !== src;

  if (showImage) {
    return (
      <img
        src={src}
        alt={name || 'User'}
        className={`rounded-full object-cover shrink-0 border border-gray-100 shadow-xs ${className}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
      />
    );
  }

  return (
    <div
      className={`rounded-full shrink-0 bg-gradient-to-br ${gradientFor(name)} text-white font-display font-bold flex items-center justify-center shadow-xs select-none ${className}`}
      aria-label={name || 'User'}
    >
      {initialsOf(name)}
    </div>
  );
};

export default UserAvatar;
