import { useEffect, useRef, useState } from 'react';
import { FlaskConical, Menu, Upload, X } from 'lucide-react';
import type { DataSource } from '../lib/inputHandler.ts';

interface HeaderProps {
  note: string | null;
  dataSource: DataSource;
}

const NAV_LINKS = [
  { id: 'summary', href: '#summary', label: 'Summary', number: null },
  { id: 'charts', href: '#charts', label: 'Charts', number: '01' },
  { id: 'timeline', href: '#timeline', label: 'Timeline', number: '02' },
  { id: 'data-quality', href: '#data-quality', label: 'Data problems', number: '03' },
  { id: 'load-filings', href: '#load-filings', label: 'Upload', number: '04' },
];

export function FileSureMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="brand-mark"
    >
      <rect x="2" y="2" width="16" height="16" rx="2" fill="currentColor" opacity="0.14" />
      <path d="M5 6H15M5 10H12.5M5 14H9.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
      <rect x="13" y="12.5" width="2.5" height="2.5" fill="var(--color-amber)" />
    </svg>
  );
}

export function Header({ note, dataSource }: HeaderProps) {
  const isSample = dataSource.kind === 'sample';
  const [activeId, setActiveId] = useState<string>('summary');
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 900px)').matches : true,
  );

  const headerRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)');
    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
      if (event.matches) setMenuOpen(false);
    };
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    let rafId = 0;

    const computeScrollState = () => {
      const headerEl = headerRef.current;
      const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 56;
      const scrollMarker = headerHeight + 88;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));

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
      rafId = requestAnimationFrame(computeScrollState);
    };

    computeScrollState();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menuOpen]);

  const handleSelectSection = (id: string) => {
    setActiveId(id);
    if (menuOpen) {
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    }
  };

  return (
    <header ref={headerRef} className="site-topbar">
      <div className="container site-topbar__inner">
        <a
          href="#summary"
          className="topbar-brand"
          onClick={() => handleSelectSection('summary')}
        >
          <FileSureMark size={20} />
          <span className="topbar-brand__name">FileSure</span>
          <span className="topbar-brand__tag">Report</span>
        </a>

        {isDesktop && (
          <nav className="topbar-nav" aria-label="Report chapters">
            {NAV_LINKS.map((link) => {
              const isActive = activeId === link.id;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? 'location' : undefined}
                  className={`topbar-nav__link ${isActive ? 'topbar-nav__link--active' : ''}`}
                  onClick={() => handleSelectSection(link.id)}
                >
                  {link.number && (
                    <span className="topbar-nav__num tabular-nums" aria-hidden="true">
                      {link.number}
                    </span>
                  )}
                  <span>{link.label}</span>
                </a>
              );
            })}
          </nav>
        )}

        <div className="topbar-actions">
          <div className="topbar-source">
            {isSample ? (
              <span className="badge badge--warn" title={note ?? 'Made-up sample data'}>
                <FlaskConical size={12} aria-hidden="true" />
                <span className="topbar-source__text topbar-source__text--full">
                  Illustrative sample
                </span>
                <span className="topbar-source__text topbar-source__text--short">Sample</span>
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

          {!isDesktop && (
            <button
              ref={menuButtonRef}
              type="button"
              className="topbar-menu-btn"
              aria-expanded={menuOpen}
              aria-controls="mobile-sections-menu"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
              <span>Sections</span>
            </button>
          )}
        </div>
      </div>

      {!isDesktop && menuOpen && (
        <nav
          id="mobile-sections-menu"
          className="mobile-sections-panel"
          aria-label="Report chapters"
        >
          <div className="container">
            <ul className="mobile-sections-list">
              {NAV_LINKS.map((link) => {
                const isActive = activeId === link.id;
                return (
                  <li key={link.id}>
                    <a
                      href={link.href}
                      aria-current={isActive ? 'location' : undefined}
                      className={`mobile-sections-link ${isActive ? 'mobile-sections-link--active' : ''}`}
                      onClick={() => handleSelectSection(link.id)}
                    >
                      <span className="mobile-sections-link__meta">
                        <span className="mobile-sections-link__num tabular-nums" aria-hidden="true">
                          {link.number ?? '00'}
                        </span>
                        <span>{link.label}</span>
                      </span>
                      {isActive && <span className="mobile-sections-link__current">Current</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      )}

      <div
        className="topbar-progress"
        aria-hidden="true"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />
    </header>
  );
}
