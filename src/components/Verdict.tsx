import { AlertTriangle } from 'lucide-react';

interface VerdictProps {
  verdict: string;
}

export function Verdict({ verdict }: VerdictProps) {
  const splitToken = ' Data note: ';
  const splitIdx = verdict.indexOf(splitToken);
  const headline = splitIdx === -1 ? verdict : verdict.slice(0, splitIdx);
  const dataNote = splitIdx === -1 ? null : verdict.slice(splitIdx + splitToken.length);

  return (
    <section id="summary" className="brief-verdict" aria-labelledby="verdict-heading">
      <div id="verdict-heading" className="brief-eyebrow">
        Executive verdict
      </div>
      <p className="brief-verdict__headline">{headline}</p>
      {dataNote && (
        <div className="brief-verdict__note" role="note">
          <AlertTriangle size={15} aria-hidden="true" />
          <p>
            <strong>Qualification:</strong> {dataNote}
          </p>
        </div>
      )}
    </section>
  );
}
