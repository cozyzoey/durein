interface IconProps {
  d: string
  size?: number
  className?: string
}

export function Icon({ d, size = 20, className }: IconProps) {
  return (
    <svg
      style={{ width: size, height: size }}
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d={d}
      />
    </svg>
  )
}
