import { motion } from 'framer-motion';
import { BarChart3, Search, Route, History, Settings, ChevronLeft, ChevronRight, LayoutGrid, X, Layers, Network, Trophy } from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import { AlgoRaceLogo } from './AlgoRaceLogo';

type Page = 'landing' | 'sorting' | 'searching' | 'pathfinding' | 'dp' | 'trees' | 'quiz' | 'history' | 'settings';

const primaryItems = [
  { id: 'landing',     label: 'Overview',            icon: LayoutGrid, hotkey: '0' },
  { id: 'sorting',     label: 'Sorting Arena',       icon: BarChart3,  hotkey: '1' },
  { id: 'searching',   label: 'Search Arena',        icon: Search,     hotkey: '2' },
  { id: 'pathfinding', label: 'Pathfinding Arena',   icon: Route,      hotkey: '3' },
  { id: 'dp',          label: 'DP Arena',            icon: Layers,     hotkey: '4' },
  { id: 'trees',       label: 'Tree Arena',          icon: Network,    hotkey: '5' },
] as const;

const utilityItems = [
  { id: 'quiz',        label: 'AlgoGym Arena',       icon: Trophy,     hotkey: 'Q' },
  { id: 'history',     label: 'Benchmarks',          icon: History,    hotkey: 'H' },
  { id: 'settings',    label: 'Settings',            icon: Settings,   hotkey: 'S' },
] as const;

export function Sidebar({
  active,
  onChange,
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
  darkMode,
  setDarkMode,
}: {
  active: Page;
  onChange: (page: Page) => void;
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  darkMode?: boolean;
  setDarkMode?: (value: boolean) => void;
}) {
  const { play } = useAudio();

  function handleNav(id: Page) {
    play('click');
    onChange(id);
    if (onMobileClose) onMobileClose();
  }

  function handleToggle() {
    play('click');
    onToggle();
  }

  return (
    <>
      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="mobile-drawer-backdrop" onClick={onMobileClose} />
      )}

      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-top">
          <div
            className="brand-row"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed && !mobileOpen ? 'center' : 'space-between',
              width: '100%',
              padding: collapsed && !mobileOpen ? '0 0 14px' : '0 4px 18px',
              borderBottom: '1px solid var(--color-border-line)',
              marginBottom: collapsed && !mobileOpen ? '14px' : '18px',
            }}
          >
            <button
              type="button"
              className="brand-link-wrapper"
              aria-label="Go to Overview"
              onClick={() => handleNav('landing')}
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <AlgoRaceLogo
                size={collapsed && !mobileOpen ? 26 : 32}
                showText={!collapsed || Boolean(mobileOpen)}
                tagline="Benchmark Engine"
              />
            </button>
            {mobileOpen && onMobileClose && (
              <button type="button" className="mobile-close-btn" onClick={onMobileClose} aria-label="Close sidebar">
                <X size={20} />
              </button>
            )}
          </div>

          <nav className="nav-list" role="navigation" aria-label="Main Navigation">
            {primaryItems.map(({ id, label, icon: Icon, hotkey }) => (
              <motion.button
                key={id}
                type="button"
                className={`nav-item ${active === id ? 'active' : ''}`}
                onClick={() => handleNav(id)}
                title={collapsed ? `${label} (${hotkey})` : undefined}
                aria-label={label}
                whileTap={{ scale: 0.985 }}
              >
                <div className="nav-item-glow" />
                <Icon size={16} strokeWidth={1.75} className="nav-icon" aria-hidden="true" />
                <span className="nav-label">{label}</span>
                {(!collapsed || Boolean(mobileOpen)) && hotkey && (
                  <kbd className="sidebar-hotkey-badge">{hotkey}</kbd>
                )}
              </motion.button>
            ))}

            <div className="sidebar-nav-divider" role="separator" />

            {utilityItems.map(({ id, label, icon: Icon, hotkey }) => (
              <motion.button
                key={id}
                type="button"
                className={`nav-item ${active === id ? 'active' : ''}`}
                onClick={() => handleNav(id)}
                title={collapsed ? `${label} (${hotkey})` : undefined}
                aria-label={label}
                whileTap={{ scale: 0.985 }}
              >
                <div className="nav-item-glow" />
                <Icon size={16} strokeWidth={1.75} className="nav-icon" aria-hidden="true" />
                <span className="nav-label">{label}</span>
                {(!collapsed || Boolean(mobileOpen)) && hotkey && (
                  <kbd className="sidebar-hotkey-badge">{hotkey}</kbd>
                )}
              </motion.button>
            ))}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <button 
            className="nav-item sidebar-toggle-item" 
            onClick={handleToggle} 
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {collapsed ? <ChevronRight size={18} className="nav-icon" /> : <ChevronLeft size={18} className="nav-icon" />}
            <span className="nav-label">Collapse Sidebar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
