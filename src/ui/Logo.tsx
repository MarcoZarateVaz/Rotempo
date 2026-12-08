/** Full logo; both colourways are in the page and the theme picks one in CSS. */
export function Logo({ className = 'h-12', dark }: { className?: string; /** Always the light-on-dark file. */ dark?: boolean }) {
  if (dark) return <img src="./logo-dark.svg" alt="Rotempo" width={195} height={48} className={`w-auto ${className}`} />
  return (
    <>
      <img src="./logo-light.svg" alt="Rotempo" width={195} height={48} className={`logo-light w-auto ${className}`} />
      <img src="./logo-dark.svg" alt="Rotempo" width={195} height={48} className={`logo-dark w-auto ${className}`} />
    </>
  )
}
