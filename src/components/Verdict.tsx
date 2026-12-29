import { Info } from 'lucide-react';

interface VerdictProps {
  verdict: string;
}

export function Verdict({ verdict }: VerdictProps) {
  return (
    <section className="verdict-card" aria-labelledby="verdict-heading">
      <div id="verdict-heading" className="verdict-eyebrow">
        <Info size={14} aria-hidden="true" />
        One-minute verdict
      </div>
      <p className="verdict-text">{verdict}</p>
    </section>
  );
}
