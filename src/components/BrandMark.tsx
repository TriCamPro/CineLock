interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 28, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="0" y="0" width="512" height="512" rx="112" fill="#000000" />
      <rect
        x="18"
        y="18"
        width="476"
        height="476"
        rx="96"
        stroke="#22D3EE"
        strokeOpacity="0.24"
        strokeWidth="8"
      />
      <path
        d="M188 228V168C188 130.445 218.445 100 256 100C293.555 100 324 130.445 324 168V228"
        stroke="#F8FAFC"
        strokeWidth="34"
        strokeLinecap="round"
      />
      <rect x="134" y="218" width="244" height="194" rx="40" fill="#22D3EE" />
      <polygon
        points="222,262 320,315 222,368"
        fill="#000000"
        stroke="#000000"
        strokeWidth="16"
        strokeLinejoin="round"
      />
    </svg>
  );
}
