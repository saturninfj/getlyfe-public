type Props = {
  className?: string;
};

export function LogoMark({ className = "h-4 w-6" }: Props) {
  return (
    <svg
      viewBox="0 0 26 18"
      className={className}
      fill="none"
      aria-hidden
    >
      <path d="M1 16 L6.5 7 L12 16 Z" fill="var(--mint)" opacity="0.42" />
      <path d="M11 16 L18 2 L25 16 Z" fill="var(--mint)" />
    </svg>
  );
}
