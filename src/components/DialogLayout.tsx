import type { ReactNode } from 'react';
import { CloseIcon } from './Icons.tsx';

export function DialogHeader({ titleId, title, eyebrow, descriptionId, description, onClose,
  closeLabel = 'Zavřít dialog', closeTitle, disabled = false }: {
  titleId: string; title: ReactNode; eyebrow?: ReactNode; descriptionId?: string; description?: ReactNode;
  onClose: () => void; closeLabel?: string; closeTitle?: string; disabled?: boolean;
}) {
  return <header className="dialog-header">
    <div className="dialog-heading">
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2 id={titleId}>{title}</h2>
      {description && <p id={descriptionId}>{description}</p>}
    </div>
    <button type="button" className="icon-button dialog-close" aria-label={closeLabel} title={closeTitle}
      disabled={disabled} onClick={onClose}><CloseIcon size={22} /></button>
  </header>;
}

export function DialogFooter({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <footer className={`dialog-footer ${className}`}>{children}</footer>;
}
