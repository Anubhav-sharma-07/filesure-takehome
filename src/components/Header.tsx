import { FileText, FlaskConical, Upload } from 'lucide-react';
import type { DataSource } from '../lib/inputHandler.ts';

interface HeaderProps {
  companyName: string;
  note: string | null;
  dataSource: DataSource;
}

const NAV_LINKS = [
  { href: '#summary', label: 'Summary' },
  { href: '#charts', label: 'Charts' },
  { href: '#timeline', label: 'Timeline' },
  { href: '#data-quality', label: 'Data quality' },
  { href: '#load-filings', label: 'Upload' },
];

export function Header({ companyName, note, dataSource }: HeaderProps) {
  const isSample = dataSource.kind === 'sample';

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <div className="site-header__top">
          <div className="brand-group">
            <span className="brand-mark">
              <FileText size={13} aria-hidden="true" />
              FileSure · Filing Intelligence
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
                  ? `Uploaded · ${dataSource.name}`
                  : 'Pasted JSON data'}
              </span>
            )}
          </div>
        </div>
        <nav className="section-nav" aria-label="Page sections">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="section-nav__link">
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
