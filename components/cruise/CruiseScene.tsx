/** Editorial illustration of river travel, never presented as a specific ship photo. */
export default function CruiseScene({ compact = false }: { compact?: boolean }) {
  return <svg className={`cruise-scene${compact ? " cruise-scene--compact" : ""}`} viewBox={compact ? "220 0 760 320" : "0 0 1200 320"} preserveAspectRatio={compact ? "xMidYMid meet" : "xMidYMid slice"} aria-hidden="true" focusable="false">
    <rect width="1200" height="320" fill="var(--river-sky)" />
    <circle cx="956" cy="80" r="43" fill="var(--river-sun)" />
    <path d="M0 182 Q125 120 265 157T516 152T770 158T1005 129T1200 148V320H0Z" fill="var(--river-bank-back)" />
    <path d="M0 199Q160 151 332 185T654 177T958 185T1200 169V320H0Z" fill="var(--river-bank-front)" />
    <path d="M0 213Q281 176 572 209T1200 199V320H0Z" fill="var(--river-water)" />
    <path d="M0 285Q290 250 600 280T1200 268M76 302Q310 278 520 301M847 246H1116" fill="none" stroke="var(--river-ripple)" strokeWidth="2" />
    <g transform="translate(310 78)">
      <path d="M20 142H566L531 181H70Z" fill="var(--river-hull)" />
      <path d="M20 142H566L555 154H37Z" fill="var(--white)" />
      <path d="M76 95H515V142H58Z" fill="var(--white)" />
      <path d="M125 60H473V95H94Z" fill="var(--white)" />
      <path d="M191 38H407V60H165Z" fill="var(--white)" />
      <path d="M277 12H298V38H277Z" fill="var(--brand)" />
      <path d="M292 10H319L310 19H292Z" fill="var(--brand)" />
      <path d="M173 70H457M92 108H502M82 128H513" stroke="var(--river-window)" strokeWidth="8" strokeDasharray="13 9" />
      <path d="M185 49H395" stroke="var(--river-window)" strokeWidth="7" strokeDasharray="13 9" />
      <path d="M65 158H537" stroke="var(--brand)" strokeWidth="3" />
      <path d="M93 188Q290 204 517 187" fill="none" stroke="var(--river-ripple)" strokeWidth="3" />
    </g>
    <path d="M119 90q10-10 20 0q10-10 20 0M1040 126q8-8 16 0q8-8 16 0" stroke="var(--river-window)" strokeWidth="2" fill="none" />
  </svg>;
}
