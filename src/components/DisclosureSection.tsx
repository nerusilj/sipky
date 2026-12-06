import type { ReactNode } from 'react';
import DisclosureLabel from './DisclosureLabel.tsx';
import { ChevronIcon } from './Icons.tsx';

/** Nativní rozbalovací sekce; název ani doplňková akce se podle stavu nemění. */
export default function DisclosureSection({ title, eyebrow, overview, actionLabel, children, className = '', bodyClassName = '', nested = false }: {
  title: string; eyebrow?: string; overview?: ReactNode; actionLabel?: string; children: ReactNode;
  className?: string; bodyClassName?: string; nested?: boolean;
}) {
  return <details className={`section-disclosure${actionLabel ? ' section-disclosure--action' : ''}${nested ? ' section-disclosure--nested' : ''} ${className}`}>
    <summary className="section-disclosure-summary">
      <span className="section-disclosure-title">
        {eyebrow && <span className="section-disclosure-category">{eyebrow}</span>}
        <span className="section-disclosure-heading" role="heading" aria-level={nested ? 3 : 2}>{title}</span>
        {overview && <span className="section-disclosure-overview">{overview}</span>}
      </span>
      {actionLabel ? <span className="disclosure-action" aria-hidden="true"><DisclosureLabel label={actionLabel} /></span>
        : <span className="section-disclosure-chevron" aria-hidden="true"><ChevronIcon size={18} /></span>}
    </summary>
    <div className={`section-disclosure-body ${bodyClassName}`}>{children}</div>
  </details>;
}
