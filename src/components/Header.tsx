import { useEffect, useState } from 'react';
import { FileText, FlaskConical, Upload } from 'lucide-react';
import type { DataSource } from '../lib/inputHandler.ts';

interface HeaderProps {
  note: string | null;
  dataSource: DataSource;
}

const NAV_LINKS = [
  { id: 'summary', href: '#summary', label: 'Summary' },
  { id: 'charts', href: '#charts', label: 'Charts' },
  { id: 'timeline', href: '#timeline', label: 'Timeline' },
  { id: 'data-quality', href: '#data-quality', label: 'Data problems' },
  { id: 'load-filings', href: '#load-filings', label: 'Upload' },
];

export function Header({ note, dataSource }: HeaderProps) {
  const isSample = dataSource.kind === 'sample';
  const [activeId, setActiveId] = useState<string>('summary');

  useEffect(() => {
    let rafId = 0;

    const computeActiveSection = () => {
      const headerEl = document.querySelector('.site-topbar');
      const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 52;
      const scrollMarker = headerHeight + 88;

      // If scrolled near the very bottom of the page, highlight the last section.
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      if (nearBottom) {
        setActiveId(NAV_LINKS[NAV_LINKS.length - 1].id);
        return;
      }

      let current = NAV_LINKS[0].id;
      for (const link of NAV_LINKS) {
        const el = document.getElementById(link.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= scrollMarker) {
          current = link.id;
        }
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(computeActiveSection);
    };

    computeActiveSection();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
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
  );
}
