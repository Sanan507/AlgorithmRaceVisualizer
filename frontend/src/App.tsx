import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Sun, Moon, Menu, Github } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { AlgoRaceLogo } from './components/AlgoRaceLogo';
import { LandingPage } from './pages/LandingPage';
import { HistoryPage } from './pages/HistoryPage';
import { PathfindingPage } from './pages/PathfindingPage';
import { SearchingPage } from './pages/SearchingPage';
import { SettingsPage } from './pages/SettingsPage';
import { SortingPage } from './pages/SortingPage';
import { DPPage } from './pages/DPPage';
import { TreesPage } from './pages/TreesPage';
import { QuizPage } from './pages/QuizPage';
import type { CatalogResponse } from './models/types';
import { api } from './services/api';
import { AudioCtx } from './context/AudioContext';
import { useAudioSettings } from './hooks/useAudioSettings';
import { useSound } from './hooks/useSound';

import { fallbackCatalog } from './data/fallbackCatalog';
import { ThemeProvider, useTheme } from './context/ThemeContext';

type Page = 'landing' | 'sorting' | 'searching' | 'pathfinding' | 'dp' | 'trees' | 'quiz' | 'history' | 'settings';

const getPageFromHash = (): Page => {
  const searchParams = new URLSearchParams(window.location.search);
  const pageParam = searchParams.get('page')?.toLowerCase();

  if (pageParam) {
    if (pageParam === 'sorting') return 'sorting';
    if (pageParam === 'searching') return 'searching';
    if (pageParam === 'pathfinding') return 'pathfinding';
    if (pageParam === 'dp') return 'dp';
    if (pageParam === 'trees') return 'trees';
    if (pageParam === 'quiz' || pageParam === 'gym' || pageParam === 'algogym') return 'quiz';
    if (pageParam === 'history') return 'history';
    if (pageParam === 'settings') return 'settings';
  }

  const hash = window.location.hash.replace('#/', '').replace('#', '').toLowerCase();
  if (hash === 'sorting' || hash === 'sorting-arena') return 'sorting';
  if (hash === 'searching' || hash === 'search' || hash === 'search-arena') return 'searching';
  if (hash === 'pathfinding' || hash === 'pathfinding-arena') return 'pathfinding';
  if (hash === 'dp' || hash === 'dp-arena' || hash === 'dynamic-programming') return 'dp';
  if (hash === 'trees' || hash === 'trees-arena' || hash === 'tree-structures') return 'trees';
  if (hash === 'quiz' || hash === 'gym' || hash === 'algogym' || hash === 'leetcode-quiz' || hash === 'quiz-arena') return 'quiz';
  if (hash === 'history' || hash === 'benchmarks') return 'history';
  if (hash === 'settings') return 'settings';
  return 'landing';
};

function AppContent() {
  const [active, setActive] = useState<Page>(() => getPageFromHash());
  const [catalog, setCatalog] = useState<CatalogResponse>(fallbackCatalog);
  const [error] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { themeMode, toggleTheme } = useTheme();
  const darkMode = themeMode === 'dark';

  const { settings: audioSettings, setSettings: setAudioSettings } = useAudioSettings();
  const { play, playToneForValue } = useSound(audioSettings);

  const audioContextValue = useMemo(
    () => ({ play, playToneForValue, audioSettings, setAudioSettings }),
    [play, playToneForValue, audioSettings, setAudioSettings]
  );

  // Listen to browser back/forward and URL hash updates
  useEffect(() => {
    const handleHashChange = () => {
      setActive(getPageFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Synchronize state changes to URL bar hash
  useEffect(() => {
    window.scrollTo(0, 0);
    const targetHash = active === 'landing' ? '' : `#${active}`;
    const currentUrl = new URL(window.location.href);
    const currentHash = currentUrl.hash;

    const pageParam = currentUrl.searchParams.get('page')?.toLowerCase();

    if (active === 'landing') {
      currentUrl.search = '';
      currentUrl.hash = '';
      if (window.location.href !== currentUrl.href) {
        window.history.replaceState(null, '', currentUrl.href);
      }
    } else if (currentHash !== targetHash || (pageParam && pageParam !== active)) {
      if (pageParam && pageParam !== active) {
        currentUrl.search = '';
      }
      currentUrl.hash = targetHash;
      window.history.replaceState(null, '', currentUrl.href);
    }
  }, [active]);

  useEffect(() => {
    api.catalog()
      .then(setCatalog)
      .catch((err: Error) => {
        console.warn('Catalog API background fetch warning (using fallback catalog):', err.message);
      });
  }, []);

  // Global Keyboard Shortcuts (0-5, H, S, T)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('dialog[open], [role="dialog"]')) return;

      if (e.key === 'Escape' || e.key === '0') {
        setActive('landing');
      } else if (e.key === '1') {
        setActive('sorting');
      } else if (e.key === '2') {
        setActive('searching');
      } else if (e.key === '3') {
        setActive('pathfinding');
      } else if (e.key === '4') {
        setActive('dp');
      } else if (e.key === '5') {
        setActive('trees');
      } else if (e.key === '6' || e.key === 'q' || e.key === 'Q') {
        setActive('quiz');
      } else if (e.key === 'h' || e.key === 'H') {
        setActive('history');
      } else if (e.key === 's' || e.key === 'S') {
        setActive('settings');
      } else if (e.key === 't' || e.key === 'T') {
        toggleTheme();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleTheme]);

  const isEmbedMode = new URLSearchParams(window.location.search).get('embed') === 'true';

  if (error) {
    return (
      <div className="boot-state">
        <div className="boot-card error-card">
          <div className="boot-icon-ring error-ring">
            <span className="boot-dot">!</span>
          </div>
          <h2>Backend Sync Failure</h2>
          <p className="boot-error-text">{error}</p>
          <button className="btn btn-secondary" onClick={() => window.location.reload()}>
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <AudioCtx.Provider value={audioContextValue}>
      {isEmbedMode ? (
        <div className="embed-shell" style={{ minHeight: '100vh', padding: '16px', background: 'var(--color-bg-primary)', position: 'relative' }}>
          <div className="content-shell" style={{ maxWidth: '100%', margin: 0, padding: 0 }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="arena-page-wrapper"
              >
                {active === 'sorting' && <SortingPage catalog={catalog} />}
                {active === 'searching' && <SearchingPage catalog={catalog} />}
                {active === 'pathfinding' && <PathfindingPage catalog={catalog} />}
                {active === 'dp' && <DPPage />}
                {active === 'trees' && <TreesPage />}
                {active === 'quiz' && <QuizPage onNavigateArena={(page) => setActive(page as Page)} />}
                {active === 'history' && <HistoryPage catalog={catalog} />}
                {active === 'settings' && <SettingsPage />}
              </motion.div>
            </AnimatePresence>
          </div>
          <a
            href="https://github.com/Sanan507/AlgorithmRaceVisualizer"
            target="_blank"
            rel="noreferrer"
            className="embed-brand-watermark"
            style={{
              position: 'fixed',
              bottom: '12px',
              right: '16px',
              zIndex: 999,
              background: 'rgba(10, 15, 30, 0.85)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              backdropFilter: 'blur(12px)',
              borderRadius: '8px',
              padding: '4px 10px',
              fontSize: '0.75rem',
              fontFamily: 'var(--font-mono)',
              color: 'var(--color-text-primary)',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
            }}
          >
            <span>AlgoRace</span>
            <span style={{ color: '#38bdf8', fontWeight: 700 }}>⚡ Live</span>
          </a>
        </div>
      ) : active === 'landing' ? (
        <LandingPage onNavigate={setActive} />
      ) : (
        <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
          {/* Mobile Header Bar */}
          <div className="mobile-header-bar">
            <div className="mobile-brand" onClick={() => setActive('landing')} style={{ cursor: 'pointer' }}>
              <AlgoRaceLogo size={26} showText={true} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                className="mobile-hamburger-btn"
                onClick={toggleTheme}
                aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {darkMode ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
              </button>
              <button
                type="button"
                className="mobile-hamburger-btn"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
              >
                <Menu size={22} />
              </button>
            </div>
          </div>

          <Sidebar
            active={active}
            onChange={setActive}
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
            mobileOpen={mobileMenuOpen}
            onMobileClose={() => setMobileMenuOpen(false)}
          />

          <div className="content-shell">
            <div className="desktop-top-bar">
              <div className="desktop-top-bar-right">
                <button
                  type="button"
                  className="app-theme-toggle"
                  onClick={() => {
                    play('click');
                    toggleTheme();
                  }}
                  title={darkMode ? 'Switch to Light Mode (T)' : 'Switch to Dark Mode (T)'}
                  aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                >
                  {darkMode ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} className="text-sky-600" />}
                  <span>{darkMode ? 'Light' : 'Dark'}</span>
                  <kbd className="theme-kbd">T</kbd>
                </button>
                <a
                  href="https://github.com/Sanan507/AlgorithmRaceVisualizer"
                  target="_blank"
                  rel="noreferrer"
                  className="app-github-btn"
                  title="View GitHub Repository"
                  aria-label="GitHub Repository"
                >
                  <Github size={16} />
                </a>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="arena-page-wrapper"
              >
                {active === 'sorting' && <SortingPage catalog={catalog} />}
                {active === 'searching' && <SearchingPage catalog={catalog} />}
                {active === 'pathfinding' && <PathfindingPage catalog={catalog} />}
                {active === 'dp' && <DPPage />}
                {active === 'trees' && <TreesPage />}
                {active === 'quiz' && <QuizPage onNavigateArena={(page) => setActive(page as Page)} />}
                {active === 'history' && <HistoryPage catalog={catalog} />}
                {active === 'settings' && <SettingsPage />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}
      <Analytics />
      <SpeedInsights />
    </AudioCtx.Provider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
