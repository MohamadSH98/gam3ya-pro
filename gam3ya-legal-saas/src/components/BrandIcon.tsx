type BrandIconProps = {
  className?: string;
};

export function BrandIcon({ className }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="4"
      className={className}
      aria-hidden="true"
    >
      <path d="M32 7 50 14v15c0 12-7 22-18 28-11-6-18-16-18-28V14L32 7Z" />
      <path d="M32 18v27M22 24h20M23 24 17 35m6-11 6 11m12-11-6 11m6-11 6 11" />
      <path d="M15 35c2 5 10 5 14 0m6 0c4 5 12 5 14 0M26 45h12" />
    </svg>
  );
}
