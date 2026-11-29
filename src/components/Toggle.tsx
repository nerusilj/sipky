import { useId } from 'react';
import type { ReactNode } from 'react';
import { CheckIcon } from './Icons.tsx';

// Jednotný přepínač v celé aplikaci: posuvný vypínač v barvě aplikace a pevný popisek (stav ukazuje jen vypínač).
export default function Toggle({ checked, onChange, children, disabled, description }: {
  checked: boolean; onChange: (checked: boolean) => void; children: ReactNode; disabled?: boolean; description?: ReactNode;
}) {
  const id = useId();
  return <label className={`toggle ${disabled ? 'disabled' : ''}`}>
    <input type="checkbox" role="switch" checked={checked} disabled={disabled} aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-description` : undefined} onChange={event => onChange(event.target.checked)} />
    <span className="toggle-track" aria-hidden="true"><span className="toggle-knob"><CheckIcon size={12} /></span></span>
    <span className="toggle-copy"><span className="toggle-label" id={`${id}-label`}>{children}</span>
      {description && <span className="toggle-description" id={`${id}-description`}>{description}</span>}</span>
  </label>;
}
