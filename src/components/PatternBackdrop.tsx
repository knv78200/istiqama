/** Étoile à huit branches répétée, purement décorative. */
export function PatternBackdrop() {
  return (
    <svg aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 size-full text-gold opacity-5">
      <defs>
        <pattern id="etoile" width="64" height="64" patternUnits="userSpaceOnUse">
          <path d="M20 20h24v24H20zM32 15l17 17-17 17-17-17z" fill="none" stroke="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#etoile)" />
    </svg>
  )
}
