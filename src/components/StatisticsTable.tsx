import type { ReactNode } from 'react';

/** Pojmenovaná tabulka se samostatným posouváním také z klávesnice. */
export default function StatisticsTable({ label, children, className = '' }: {
  label: string; children: ReactNode; className?: string;
}) {
  return <div className="statistics-scroll" role="region" aria-label={label} tabIndex={0}>
    <table className={`data-table ${className}`}><caption className="sr-only">{label}</caption>{children}</table>
  </div>;
}
