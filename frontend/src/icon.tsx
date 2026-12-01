import type { ReactNode } from 'react';

type IconName = 'message' | 'wallet' | 'review' | 'home' | 'warning';

export function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    message: <path d="M4 4h16v12H9l-5 4V4Z" />,
    wallet: <><path d="M4 6h15v14H4V6Zm0 0V3h12v3" /><path d="M15 11h6v5h-6z" /></>,
    review: <><path d="M8 4H5v17h14V4h-3M8 2h8v5H8z" /><path d="m8 13 3 3 5-6" /></>,
    home: <><path d="m3 10 9-7 9 7M5 9v12h14V9" /><path d="M9 21v-8h6v8" /></>,
    warning: <><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5m0 3v.1" /></>,
  };
  return <svg className="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
