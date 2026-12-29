import React, { useId } from 'react';

export interface MentorLogoProps {
  /** Controls whether the tagline "Enseñar también es aprender" is rendered */
  showTagline?: boolean;
  /** Optional additional CSS classes for the wrapper */
  className?: string;
  /** Width and height of the vectorized isotype in pixels */
  isotypeSize?: number;
}

/**
 * MentorLogo
 *
 * Renders the official Mentor brand mark defined in the Brand Manual:
 * - Vectorized isotype: Tutor figure (white), Student figure (Cielo-to-Indigo gradient),
 *   connecting bridge, and open book representing shared peer knowledge.
 * - Wordmark in Poppins bold and optional tagline in Turquesa/Cielo.
 * Designed primarily for dark `noche` (#0B1120) surfaces such as the Auth split panel and Dashboard sidebar.
 */
export const MentorLogo: React.FC<MentorLogoProps> = ({
  showTagline = true,
  className = '',
  isotypeSize = 36,
}) => {
  // Unique per logo: a shared id breaks when the first logo on the page is hidden.
  const gradientId = `mentor-student-grad-${useId().replace(/\W/g, '')}`;

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* Vectorized Mentor Isotype */}
      <svg
        viewBox="0 0 100 100"
        width={isotypeSize}
        height={isotypeSize}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#5B5CE6" />
          </linearGradient>
        </defs>

        {/* Tutor figure (left, solid white for dark backgrounds) */}
        <circle cx="36" cy="22" r="8" fill="#FFFFFF" />
        <path
          d="M 31 34 C 24 34 18 40 18 48 L 18 70 C 18 73 21 76 24 76 L 27 76 C 30 76 33 73 33 70 L 33 52 C 33 48 39 45 46 45 C 49 45 52 46 54 47 C 50 40 42 34 31 34 Z"
          fill="#FFFFFF"
        />

        {/* Student figure (right, Cielo-to-Indigo gradient) */}
        <circle cx="64" cy="22" r="8" fill="#38BDF8" />
        <path
          d="M 69 34 C 76 34 82 40 82 48 L 82 70 C 82 73 79 76 76 76 L 73 76 C 70 76 67 73 67 70 L 67 52 C 67 48 61 45 54 45 C 51 45 48 46 46 47 C 50 40 58 34 69 34 Z"
          fill={`url(#${gradientId})`}
        />

        {/* Connecting bridge uniting tutor and student */}
        <path
          d="M 35 48 C 44 44 56 44 65 48 C 57 54 43 54 35 48 Z"
          fill="#38BDF8"
        />

        {/* Open book at the base symbolizing shared academic knowledge */}
        <path
          d="M 50 71 C 45 65 34 62 25 62 L 25 72 C 34 72 44 75 50 82 Z"
          fill="#FFFFFF"
        />
        <path
          d="M 50 71 C 55 65 66 62 75 62 L 75 72 C 66 72 56 75 50 82 Z"
          fill="#FFFFFF"
        />
      </svg>

      {/* Wordmark and official tagline */}
      <div className="flex flex-col">
        <span className="font-heading text-xl font-bold leading-none tracking-tight text-white">
          Mentor
        </span>
        {showTagline && (
          <span className="mt-1 font-sans text-[11px] font-medium leading-tight text-cielo">
            Enseñar también es aprender
          </span>
        )}
      </div>
    </div>
  );
};
