import { AlertTriangle, Compass } from 'lucide-react';

interface VerdictProps {
  verdict: string;
}

export function Verdict({ verdict }: VerdictProps) {
  const splitToken = ' Data note: ';
  const splitIdx = verdict.indexOf(splitToken);
  const headline = splitIdx === -1 ? verdict : verdict.slice(0, splitIdx);
  const dataNote = splitIdx === -1 ? null : verdict.slice(splitIdx + splitToken.length);

  return (
    <section id="summary" className="verdict-card" aria-labelledby="verdict-heading">
      <div id="verdict-heading" className="verdict-eyebrow">
        <Compass size={14} aria-hidden="true" />
        Executive verdict
      </div>
      <p className="verdict-text">{headline}</p>
      {dataNote && (
        <div className="verdict-note" role="note">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>
            <strong>Data quality note:</strong> {dataNote}
          </span>
        </div>
      )}
    </section>
  );
}
