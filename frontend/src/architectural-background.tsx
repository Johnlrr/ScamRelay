import { useId } from 'react';

export function ArchitecturalBackground({ className = '', variant = 'canvas' }: { className?: string; variant?: 'canvas' | 'feature' }) {
  const id = useId().replaceAll(':', '');
  if (variant === 'feature') return <svg className={'architectural-background ' + className} viewBox="0 0 900 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d="M500 0H900V1000L135 730Z" fill="white" opacity=".045" />
    <path d="M690 0H900V620L425 0Z" fill="white" opacity=".075" />
    <path d="M900 500V1000L100 795Z" fill="white" opacity=".045" />
    <path d="M500 0 135 730 900 1000M900 620 425 0M100 795 900 500" fill="none" stroke="white" strokeOpacity=".1" strokeWidth=".8" />
  </svg>;
  return <svg className={'architectural-background ' + className} viewBox="0 0 1600 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id + '-canvas'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#FCFAF9" /><stop offset=".55" stopColor="#F7F0EF" /><stop offset="1" stopColor="#EAD4DE" />
      </linearGradient>
      <linearGradient id={id + '-plane'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#D5A1B8" stopOpacity=".12" /><stop offset="1" stopColor="#AD527B" stopOpacity=".34" />
      </linearGradient>
      <radialGradient id={id + '-light'}><stop stopColor="#D8A4BC" stopOpacity=".3" /><stop offset="1" stopColor="#D8A4BC" stopOpacity="0" /></radialGradient>
      <radialGradient id={id + '-daylight'}><stop stopColor="#FFFFFF" stopOpacity=".7" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></radialGradient>
    </defs>
    <path d="M0 0H1600V1000H0Z" fill={`url(#${id}-canvas)`} />
    <ellipse cx="1250" cy="235" rx="620" ry="460" fill={`url(#${id}-light)`} />
    <path d="M960 0H1600V765L665 410Z" fill={`url(#${id}-plane)`} />
    <path d="M1360 0H1600V1000L990 615Z" fill="#AE245E" opacity=".055" />
    <g stroke="#A55C7D" strokeWidth=".9" opacity=".13">
      {Array.from({ length: 22 }, (_, index) => <path key={index} d={`M${650 + index * 36} 0 ${295 + index * 36} 1000`} />)}
    </g>
    <path d="M0 820 690 1000H0Z" fill="#AE245E" opacity=".035" />
    <path d="M960 0 665 410 1600 765M990 615 1360 0" fill="none" stroke="#A55C7D" strokeWidth=".7" strokeOpacity=".12" />
    <ellipse cx="240" cy="100" rx="950" ry="630" fill={`url(#${id}-daylight)`} />
  </svg>;
}
