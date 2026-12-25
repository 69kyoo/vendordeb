import { GOLD, WHITE, WIDTH } from './logo-paths'
const ALL = [...WHITE, ...GOLD], DEPTH = 26, STEPS = [8, 16, DEPTH]
const CROWN = 'M-150 62 L-172 -42 Q-120 -4 -86 -18 Q-34 -46 0 -124 Q34 -46 86 -18 Q120 -4 172 -42 L150 62 Q0 96 -150 62Z', SWOOSH = 'M560 128 Q900 34 1290 66 Q1322 74 1290 88 Q900 78 604 168 Q540 176 560 128Z'
/** The wordmark: outlined letters with a real side wall, a crown and a brush stroke. Pure vector, so it stays sharp at any size. */
export function Logo({ className = '' }: { className?: string }) {
  const crown = `translate(${WIDTH * 0.42} -318) rotate(-3)`
  return (
    <svg className={`logo ${className}`} viewBox={`-70 -500 ${WIDTH + 140} 730`} aria-hidden="true">
      <defs>
        <linearGradient id="lw" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stopColor="#fff" /><stop offset="1" stopColor="#cfd0da" /></linearGradient>
        <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stopColor="#ffd84a" /><stop offset="1" stopColor="#ff9d12" /></linearGradient>
        <linearGradient id="ls" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff9d12" /><stop offset=".6" stopColor="#ffc53a" /><stop offset="1" stopColor="#fff" /></linearGradient>
      </defs>
      <g className="ink"><path d={SWOOSH} />{ALL.map((d) => <g key={d}><path d={d} /><path d={d} transform={`translate(0 ${DEPTH})`} /></g>)}<g transform={crown}><path d={CROWN} /></g></g>
      <path d={SWOOSH} fill="url(#ls)" />
      <g transform={crown} className="crown">
        <path d={CROWN} fill="#d97a00" transform="translate(0 8)" /><path d={CROWN} fill="url(#lg)" /><path d="M-150 30 Q0 64 150 30 L146 56 Q0 88 -146 56Z" fill="#ffe27a" />
        {[[-172, -46, 20], [0, -128, 25], [172, -46, 20]].map(([x, y, r]) => <g key={x}><circle cx={x} cy={y} r={r + 13} className="edge" /><circle cx={x} cy={y} r={r} fill="#ffc22e" /><circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.32} fill="#fff3c4" /></g>)}
      </g>
      {STEPS.map((y) => <g key={y} transform={`translate(0 ${y})`}><g className="wall" stroke="#8d8e9c" fill="#8d8e9c">{WHITE.map((d) => <path key={d} d={d} />)}</g><g className="wall" stroke="#d96f00" fill="#d96f00">{GOLD.map((d) => <path key={d} d={d} />)}</g></g>)}
      {WHITE.map((d) => <path key={d} d={d} fill="url(#lw)" />)}{GOLD.map((d) => <path key={d} d={d} fill="url(#lg)" />)}
      <g className="sparks"><path d="M392 -330 L448 -286 M372 -262 L432 -250" /><path d="M1036 -300 L1072 -390 M1080 -290 L1150 -330" /></g>
    </svg>
  )
}
/** Small drawings used on the menu buttons. */
export const Icon = ({ n }: { n: 'play' | 'gear' | 'flag' | 'pin' | 'book' }) => (
  <svg className="icon" viewBox="0 0 48 48" aria-hidden="true">
    {n === 'play' && <path d="M13 7.5 Q13 3.5 17 5.6 L40 20.4 Q43.5 24 40 27.6 L17 42.4 Q13 44.5 13 40.500Z" />}
    {n === 'gear' && <path fillRule="evenodd" d="M20 3h8l1.2 5.6 4 1.7 4.9-3.1 5.6 5.6-3.1 4.9 1.7 4 5.6 1.300v8l-5.6 1.2-1.7 4 3.1 4.9-5.6 5.6-4.9-3.1-4 1.700L28 46h-8l-1.2-5.7-4-1.7-4.9 3.1-5.6-5.6 3.1-4.9-1.7-4L.1 28v-8l5.6-1.3 1.7-4-3.1-4.9 5.6-5.6 4.9 3.1 4-1.700ZM24 16a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z" />}
    {n === 'flag' && <path fillRule="evenodd" d="M8 4h5v2h28l-6 10 6 10H13v18H8ZM13 11h7v5h7v-5h7l-3 5 3 5h-7v-5h-7v5h-7Z" />}
    {n === 'pin' && <path fillRule="evenodd" d="M24 2a16 16 0 0 1 16 16c0 11-16 28-16 28S8 29 8 18A16 16 0 0 1 24 2Zm0 10a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" />}
    {n === 'book' && <path d="M4 8q10-4 18 1v32q-8-5-18-1Zm40 0q-10-4-18 1v32q8-5 18-1Z" />}
  </svg>
)
