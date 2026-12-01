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
      strokeWidth="2.8"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="25" />
      <path d="M32 16v26M20 22h24M22 22l-5 10m5-10 5 10m10-10-5 10m5-10 5 10" />
      <path d="M14.5 32c2 5 10 5 15 0m5 0c5 5 12 5 15 0M26 37h12M32 37v6" />
      <path d="M28 42h8l-4 10zM32 44v4" />
    </svg>
  );
}
