import { useEffect, useState } from 'react';
import { FileText, FlaskConical, Upload } from 'lucide-react';
import type { DataSource } from '../lib/inputHandler.ts';

interface HeaderProps {
  companyName: string;
  note: string | null;
  dataSource: DataSource;
}

const NAV_LINKS = [
  { id: 'summary', href: '#summary', label: 'Summary' },
  { id: 'charts', href: '#charts', label: 'Charts' },
  { id: 'timeline', href: '#timeline', label: 'Timeline' },
  { id: 'data-quality', href: '#data-quality', label: 'Data quality' },
  { id: 'load-filings', href: '#load-filings', label: 'Upload' },
];

export function Header({ companyName, note, dataSource }: HeaderProps) {
  const isSample = dataSource.kind === 'sample';
  const [activeId, setActiveId] = useState<string>('summary');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const sectionEls = NAV_LINKS.map((link) => document.getElementById(link.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (sectionEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0 && visible[0].target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-20% 0px -65% 0px',
        threshold: 0,
      },
    );

    sectionEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <header className="site-topbar">
        <div className="container site-topbar__inner">
          <a href="#summary" className="topbar-brand" onClick={() => setActiveId('summary')}>
            <FileText size={15} aria-hidden="true" />
            <span>FileSure</span>
          </a>

          <nav className="topbar-nav" aria-label="Page sections">
            {NAV_LINKS.map((link) => {
              const isActive = activeId === link.id;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? 'location' : undefined}
                  className={`topbar-nav__link ${isActive ? 'topbar-nav__link--active' : ''}`}
                  onClick={() => setActiveId(link.id)}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          <div className="topbar-source">
            {isSample ? (
              <span className="badge badge--warn" title={note ?? 'Made-up sample data'}>
                <FlaskConical size={12} aria-hidden="true" />
                <span className="topbar-source__text">Illustrative sample</span>
              </span>
            ) : (
              <span className="badge badge--accent">
                <Upload size={12} aria-hidden="true" />
                <span className="topbar-source__text">
                  {dataSource.kind === 'file' ? dataSource.name : 'Pasted JSON'}
                </span>
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="editorial-title-band">
        <div className="container editorial-title-band__inner">
          <div className="editorial-title-band__meta">
            <span className="editorial-eyebrow">Filing Intelligence Report</span>
            <span className="editorial-source-mobile">
              {isSample ? (
                <span className="badge badge--warn" title={note ?? 'Made-up sample data'}>
                  <FlaskConical size={12} aria-hidden="true" />
                  Illustrative sample
                </span>
              ) : (
                <span className="badge badge--accent">
                  <Upload size={12} aria-hidden="true" />
                  {dataSource.kind === 'file' ? dataSource.name : 'Pasted JSON'}
                </span>
              )}
            </span>
          </div>
          <h1 className="editorial-company-title">{companyName}</h1>
        </div>
      </div>
    </>
  );
}
