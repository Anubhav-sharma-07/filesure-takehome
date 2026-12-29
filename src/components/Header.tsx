import { FileText, FlaskConical, Upload } from 'lucide-react';
import type { DataSource } from '../lib/inputHandler.ts';

interface HeaderProps {
  companyName: string;
  note: string | null;
  dataSource: DataSource;
}

export function Header({ companyName, note, dataSource }: HeaderProps) {
  const isSample = dataSource.kind === 'sample';

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <div className="brand-group">
          <span className="brand-mark">
            <FileText size={14} aria-hidden="true" />
            FileSure · Company Filing Story
          </span>
          <h1 className="company-heading">{companyName}</h1>
        </div>
        <div className="header-meta">
          {isSample ? (
            <span className="badge badge--warn" title={note ?? 'Made-up sample data'}>
              <FlaskConical size={12} aria-hidden="true" />
              Illustrative sample data
            </span>
          ) : (
            <span className="badge badge--accent">
              <Upload size={12} aria-hidden="true" />
              {dataSource.kind === 'file'
                ? `Uploaded data · ${dataSource.name}`
                : 'Pasted JSON data'}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
