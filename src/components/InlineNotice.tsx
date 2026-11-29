import type { ReactNode } from 'react';
import { CloseIcon } from './Icons.tsx';
import StatusIcon from './StatusIcon.tsx';
import type { NoticeTone } from './StatusIcon.tsx';

export default function InlineNotice({ tone = 'info', children, onDismiss, className = '', id }: {
  tone?: NoticeTone; children: ReactNode; onDismiss?: () => void; className?: string; id?: string;
}) {
  return <div id={id} className={`inline-notice ${className}`} data-tone={tone}
    role={tone === 'error' ? 'alert' : 'status'} aria-atomic="true">
    <StatusIcon tone={tone} />
    <div className="notice-message">{children}</div>
    {onDismiss && <button type="button" className="icon-button notice-close" onClick={onDismiss}
      aria-label="Zavřít oznámení"><CloseIcon size={18} /></button>}
  </div>;
}
