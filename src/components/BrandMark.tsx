interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 28, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="14" fill="#0D111A" />
      <path
        d="M23 29V22.5C23 17.53 27.03 13.5 32 13.5C36.97 13.5 41 17.53 41 22.5V29"
        stroke="#22D3EE"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="16" y="28" width="32" height="24" rx="5.5" fill="#22D3EE" />
      <path d="M28 34.5L39.5 40L28 45.5V34.5Z" fill="#05070B" />
    </svg>
  );
}
