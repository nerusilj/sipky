export default function MissedDartIcon({ size = 24 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="15" cy="8.5" r="6" />
    <circle cx="15" cy="8.5" r="2.7" />
    <path d="m1 20 2-2.5h3L8 20l-2 2.5H3Z" fill="currentColor" stroke="none" />
    <path d="M7 20h10" />
    <path d="m17 19.5 6 .5-6 .5Z" fill="currentColor" stroke="none" />
  </svg>;
}
