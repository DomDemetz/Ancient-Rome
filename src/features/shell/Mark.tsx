/** The atlas's sign: a triumphal arch with its three gates. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M2 3h20v4.2H2zM3 8.6h18V21h-2.2v-5.4a1.3 1.3 0 0 0-2.6 0V21h-1.4v-6.2a2.8 2.8 0 0 0-5.6 0V21H7.8v-5.4a1.3 1.3 0 0 0-2.6 0V21H3z"
      />
    </svg>
  )
}
