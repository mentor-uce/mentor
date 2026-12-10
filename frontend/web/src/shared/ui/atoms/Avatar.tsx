import React from 'react';

export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  /** User full name used for `alt` text and fallback initials */
  name: string;
  /** Optional profile image URL */
  src?: string;
  /** Diameter preset */
  size?: AvatarSize;
  /** Optional extra CSS classes */
  className?: string;
}

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
};

/**
 * Extracts up to two uppercase initials from a user's full name.
 */
function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U'
  );
}

/**
 * Avatar
 *
 * Circular user avatar atom rendering a profile image or fallback initials
 * styled with Mentor's Indigo soft surface (MEN-27).
 */
export const Avatar: React.FC<AvatarProps> = ({
  name,
  src,
  size = 'md',
  className = '',
}) => {
  const sizeClass = SIZE_CLASSES[size];

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`shrink-0 rounded-full object-cover ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={name}
      className={[
        'flex shrink-0 items-center justify-center rounded-full bg-indigo-soft font-heading font-bold text-indigo select-none',
        sizeClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {getInitials(name)}
    </div>
  );
};
