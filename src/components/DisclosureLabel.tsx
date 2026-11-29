import { ChevronIcon } from './Icons.tsx';

export default function DisclosureLabel({ label }: { label: string }) {
  return <>
    <span>{label}</span>
    <ChevronIcon size={18} />
  </>;
}
