import React from 'react';

export interface IconProps extends React.SVGAttributes<SVGSVGElement> {
  /** Accessible label; when omitted, icon is marked decorative (`aria-hidden="true"`) */
  label?: string;
  /** Width and height in pixels */
  size?: number;
  /** SVG path/shape elements */
  children: React.ReactNode;
}

/**
 * Icon
 *
 * Accessible SVG wrapper atom standardizing stroke, sizing, and ARIA attributes
 * across Mentor UI components (MEN-27).
 */
export const Icon: React.FC<IconProps> = ({
  label,
  size = 20,
  className = '',
  children,
  ...rest
}) => {
  const isDecorative = !label;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={isDecorative ? true : undefined}
      aria-label={label}
      role={isDecorative ? undefined : 'img'}
      className={`shrink-0 ${className}`}
      {...rest}
    >
      {children}
    </svg>
  );
};
