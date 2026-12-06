import type { ReactNode } from 'react';

export function EmptyState({ title, description, icon, children, compact = false, announce = false, className = '' }: {
  title?: string; description: ReactNode; icon?: ReactNode; children?: ReactNode;
  compact?: boolean; announce?: boolean; className?: string;
}) {
  return <div className={`content-state${compact ? ' content-state--compact' : ''} ${className}`}
    role={announce ? 'status' : undefined} aria-atomic={announce ? true : undefined}>
    {icon && <span className="content-state-icon" aria-hidden="true">{icon}</span>}
    <div className="content-state-copy">
      {title && <h3>{title}</h3>}
      <div className="content-state-description">{description}</div>
      {children && <div className="content-state-extra">{children}</div>}
    </div>
  </div>;
}

export function LoadingState({ children, inline = false, className = '' }: {
  children: ReactNode; inline?: boolean; className?: string;
}) {
  return <div className={`loading-state${inline ? ' loading-state--inline' : ''} ${className}`} role="status" aria-atomic="true">
    <span className="loading-spinner" aria-hidden="true" /><span>{children}</span>
  </div>;
}
