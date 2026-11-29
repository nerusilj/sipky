export type NoticeTone = 'info' | 'success' | 'warning' | 'error' | 'pending' | 'neutral';

export default function StatusIcon({ tone, size = 18 }: { tone: NoticeTone; size?: number }) {
  return <svg className="status-symbol" data-tone={tone} width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {tone === 'warning' ? <><path d="M10.3 4.3a2 2 0 0 1 3.4 0l7.5 13A2 2 0 0 1 19.5 20h-15a2 2 0 0 1-1.7-2.7Z" fill="currentColor" fillOpacity=".12" /><path d="M12 9v4m0 3h.01" /></>
      : <><circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity=".12" />
        {tone === 'success' ? <path d="m7.5 12 3 3 6-6" />
          : tone === 'error' ? <path d="m9 9 6 6m0-6-6 6" />
          : tone === 'pending' ? <path d="M12 7v5l3 2" />
          : tone === 'neutral' ? <path d="M8 12h8" />
          : <path d="M12 11v5m0-9h.01" />}
      </>}
  </svg>;
}
