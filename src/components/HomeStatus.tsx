import type { ReactNode } from 'react';
import StatusIcon from './StatusIcon.tsx';

export default function HomeStatus({ tone, children }: {
  tone: 'neutral' | 'positive' | 'pending' | 'notice' | 'warning' | 'error';
  children: ReactNode;
}) {
  return <span className="home-status" data-tone={tone} role="status"><StatusIcon size={14}
    tone={tone === 'positive' ? 'success' : tone === 'notice' ? 'info' : tone} />{children}</span>;
}
