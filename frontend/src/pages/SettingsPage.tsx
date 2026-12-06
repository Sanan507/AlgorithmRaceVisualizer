import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Download,
  HardDrive,
  Linkedin,
  Mail,
  Moon,
  Palette,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import { AUDIO_DEFAULTS } from '../hooks/useAudioSettings';
import { AccessibilityMode, useTheme } from '../context/ThemeContext';
import { api, API_BASE_URL, isAbortError } from '../services/api';
import {
  ArenaPreferences,
  loadArenaPreferences,
  resetArenaPreferences,
  saveArenaPreferences,
} from '../utils/arenaPreferences';
import {
  clearHistory,
  exportHistoryToJSON,
  getHistory,
  getHistoryStorageBytes,
} from '../utils/historyStorage';
import { loadGymProfile, resetGymProfile } from '../utils/gymProfileStorage';

type SettingsSection = 'display' | 'simulation' | 'system';
type InlineConfirmTarget = 'history' | 'gym' | 'defaults' | null;

const SETTINGS_NAV: Array<{
  id: SettingsSection;
  label: string;
  icon: typeof Palette;
}> = [
  { id: 'display', label: 'Display', icon: Palette },
  { id: 'simulation', label: 'Simulation & Audio', icon: SlidersHorizontal },
  { id: 'system', label: 'System & Data', icon: HardDrive },
];

const ACCESSIBILITY_PRESETS: Array<{
  id: AccessibilityMode;
  label: string;
  swatches: [string, string, string];
}> = [
  { id: 'default', label: 'Standard', swatches: ['#e04f16', '#3b82f6', '#10b981'] },
  { id: 'deuteranopia', label: 'Deuteranopia', swatches: ['#0072b2', '#e69f00', '#56b4e9'] },
  { id: 'protanopia', label: 'Protanopia', swatches: ['#2563eb', '#eab308', '#06b6d4'] },
  { id: 'high-contrast', label: 'High contrast', swatches: ['#ffff00', '#ff00ff', '#00ffff'] },
];

const TOKEN_CALIBRATION_BARS = [
  { label: 'Idle', heightPct: 48, colorVar: 'var(--color-border-strong)' },
  { label: 'Comparing', heightPct: 76, colorVar: 'var(--color-comparing, #3b82f6)' },
  { label: 'Swapping', heightPct: 92, colorVar: 'var(--color-swapping, #e04f16)' },
  { label: 'Pivot', heightPct: 64, colorVar: 'var(--color-pivot, #8b5cf6)' },
  { label: 'Sorted', heightPct: 100, colorVar: 'var(--color-sorted, #10b981)' },
];

const SPEED_PRESETS = [
  { label: 'Slow', value: 3 },
  { label: 'Normal', value: 6 },
  { label: 'Fast', value: 9 },
];

const ARRAY_SIZE_OPTIONS = [20, 30, 50, 80];

export function SettingsPage() {
  const [activeSection, setActiveSection] = useState<SettingsSection>('display');
  const { audioSettings, setAudioSettings, play, playToneForValue } = useAudio();
  const {
    themeMode,
    setThemeMode,
    accessibilityMode,
    setAccessibilityMode,
    reducedMotion,
    setReducedMotion,
  } = useTheme();

  const [arenaPrefs, setArenaPrefs] = useState<ArenaPreferences>(() => loadArenaPreferences());
  const [auditionStatus, setAuditionStatus] = useState<string | null>(null);
  const sweepTimersRef = useRef<number[]>([]);
  const statusTimerRef = useRef<number | null>(null);

  const [pingState, setPingState] = useState<{
    status: 'idle' | 'checking' | 'online' | 'offline';
    latencyMs: number | null;
  }>({ status: 'idle', latencyMs: null });
  const pingAbortRef = useRef<AbortController | null>(null);

  const [historyCount, setHistoryCount] = useState<number>(() => getHistory().length);
  const [historyBytes, setHistoryBytes] = useState<number>(() => getHistoryStorageBytes());
  const [gymProfile, setGymProfile] = useState(() => loadGymProfile());
  const [confirmingTarget, setConfirmingTarget] = useState<InlineConfirmTarget>(null);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);

  const clearAuditionTimers = useCallback(() => {
    for (const id of sweepTimersRef.current) {
      window.clearTimeout(id);
    }
    sweepTimersRef.current = [];
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAuditionTimers();
      pingAbortRef.current?.abort();
    };
  }, [clearAuditionTimers]);

  const runBackendPing = useCallback(async () => {
    pingAbortRef.current?.abort();
    const controller = new AbortController();
    pingAbortRef.current = controller;
    setPingState({ status: 'checking', latencyMs: null });
    const start = performance.now();
    try {
      await api.catalog({ timeoutMs: 4000, signal: controller.signal });
      const elapsed = Math.max(1, Math.round(performance.now() - start));
      setPingState({ status: 'online', latencyMs: elapsed });
    } catch (err) {
      if (isAbortError(err)) return;
      setPingState({ status: 'offline', latencyMs: null });
    }
  }, []);

  useEffect(() => {
    if (activeSection === 'system') {
      setHistoryCount(getHistory().length);
      setHistoryBytes(getHistoryStorageBytes());
      setGymProfile(loadGymProfile());
      setConfirmingTarget(null);
      void runBackendPing();
    } else {
      pingAbortRef.current?.abort();
      setConfirmingTarget(null);
    }
  }, [activeSection, runBackendPing]);

  const isDark = themeMode === 'dark';
  const masterPct = Math.round(audioSettings.masterVolume * 100);
  const effectsPct = Math.round(audioSettings.effectsVolume * 100);

  const updateArenaPref = (patch: Partial<ArenaPreferences>) => {
    const next = saveArenaPreferences(patch);
    setArenaPrefs(next);
  };

  const selectTheme = (nextDark: boolean) => {
    if (nextDark === isDark) return;
    setThemeMode(nextDark ? 'dark' : 'light');
    play('click');
  };

  const setTempStatus = (label: string) => {
    setAuditionStatus(label);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setAuditionStatus(null);
    }, 1100);
  };

  const handleAuditionClick = () => {
    play('click');
    setTempStatus('Click played');
  };

  const handleAuditionSweep = () => {
    clearAuditionTimers();
    const sweepValues = [20, 55, 90];
    sweepValues.forEach((val, idx) => {
      const id = window.setTimeout(() => {
        playToneForValue?.(val, 0, 100, 'compare');
      }, idx * 100);
      sweepTimersRef.current.push(id);
    });
    setTempStatus('Pitch sweep played');
  };

  const handleAuditionWin = () => {
    play('winner');
    setTempStatus('Win chime played');
  };

  const handleResetAudio = () => {
    setAudioSettings({ ...AUDIO_DEFAULTS });
    setTempStatus('Audio reset');
  };

  const handlePurgeHistory = () => {
    clearHistory();
    setHistoryCount(0);
    setHistoryBytes(0);
    setConfirmingTarget(null);
    setVaultNotice('Saved runs cleared.');
  };

  const handleResetGym = () => {
    const fresh = resetGymProfile();
    setGymProfile(fresh);
    setConfirmingTarget(null);
    setVaultNotice('AlgoGym progress reset.');
  };

  const handleResetDefaults = () => {
    setThemeMode('dark');
    setAccessibilityMode('default');
    setReducedMotion(false);
    setAudioSettings({ ...AUDIO_DEFAULTS });
    setArenaPrefs(resetArenaPreferences());
    try {
      localStorage.removeItem('algoRace_inspectorHeight');
    } catch {
      // ignore
    }
    setConfirmingTarget(null);
    setVaultNotice('All preferences restored to defaults.');
    play('click');
  };

  const historyKb = (historyBytes / 1024).toFixed(1);

  return (
    <main className="page settings-page-shell">
      <header className="page-header">
        <div>
          <h1>Settings</h1>
        </div>
      </header>

      <div className="settings-workbench-grid">
        <nav className="settings-nav-rail" role="tablist" aria-label="Settings categories">
          {SETTINGS_NAV.map(({ id, label, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`settings-nav-btn ${active ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveSection(id);
                  play('click');
                }}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="settings-content-pane" role="tabpanel">
          {activeSection === 'display' && (
            <div className="settings-flat-section">
              <div className="settings-flat-row">
                <div className="settings-row-info">
                  <strong>Theme</strong>
                </div>
                <div className="settings-segmented-theme" role="group" aria-label="Theme">
                  <button
                    type="button"
                    className={`settings-seg-btn ${isDark ? 'is-active' : ''}`}
                    onClick={() => selectTheme(true)}
                  >
                    <Moon size={14} />
                    <span>Dark</span>
                  </button>
                  <button
                    type="button"
                    className={`settings-seg-btn ${!isDark ? 'is-active' : ''}`}
                    onClick={() => selectTheme(false)}
                  >
                    <Sun size={14} />
                    <span>Light</span>
                  </button>
                </div>
              </div>

              <div className="settings-flat-block">
                <div className="settings-row-info">
                  <strong>Color vision</strong>
                </div>

                <div
                  className="settings-preset-grid"
                  role="radiogroup"
                  aria-label="Color vision presets"
                >
                  {ACCESSIBILITY_PRESETS.map((preset) => {
                    const active = accessibilityMode === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`settings-preset-btn ${active ? 'is-active' : ''}`}
                        onClick={() => {
                          setAccessibilityMode(preset.id);
                          play('click');
                        }}
                      >
                        <div className="settings-preset-head">
                          <span>{preset.label}</span>
                          <div className="settings-preset-meta">
                            <span className="settings-swatch-row" aria-hidden="true">
                              {preset.swatches.map((hex) => (
                                <i key={hex} style={{ backgroundColor: hex }} />
                              ))}
                            </span>
                            {active && <Check size={14} className="settings-check-icon" />}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="settings-palette-preview" aria-label="Color preview">
                  <div className="settings-preview-bars">
                    {TOKEN_CALIBRATION_BARS.map((bar) => (
                      <div key={bar.label} className="settings-preview-col">
                        <div className="settings-preview-bar-track">
                          <div
                            className="settings-preview-bar-fill"
                            style={{
                              height: `${bar.heightPct}%`,
                              backgroundColor: bar.colorVar,
                            }}
                          />
                        </div>
                        <span>{bar.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="settings-flat-row">
                <div className="settings-row-info">
                  <strong>Reduce motion</strong>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={reducedMotion}
                  aria-label="Reduce motion"
                  className={`settings-switch ${reducedMotion ? 'is-on' : ''}`}
                  onClick={() => {
                    setReducedMotion(!reducedMotion);
                    play('click');
                  }}
                >
                  <span className="settings-switch-thumb" />
                </button>
              </div>
            </div>
          )}

          {activeSection === 'simulation' && (
            <div className="settings-flat-section">
              <div className="settings-group-block">
                <h2 className="settings-group-heading">Arena defaults</h2>

                <div className="settings-flat-block">
                  <div className="settings-fader-head">
                    <label htmlFor="settings-default-speed">Default playback speed</label>
                    <span className="settings-slider-value">{arenaPrefs.defaultSpeed} / 10</span>
                  </div>

                  <div className="settings-speed-row">
                    <div className="settings-track-shell">
                      <div className="settings-track-rail" />
                      <div
                        className="settings-track-fill"
                        style={{ width: `${((arenaPrefs.defaultSpeed - 1) / 9) * 100}%` }}
                      />
                      <input
                        id="settings-default-speed"
                        type="range"
                        min={1}
                        max={10}
                        value={arenaPrefs.defaultSpeed}
                        onChange={(e) => updateArenaPref({ defaultSpeed: Number(e.target.value) })}
                        className="settings-range-native"
                      />
                    </div>
                    <div className="settings-speed-presets" role="group" aria-label="Speed presets">
                      {SPEED_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className={`settings-chip-btn ${arenaPrefs.defaultSpeed === preset.value ? 'is-active' : ''}`}
                          onClick={() => {
                            updateArenaPref({ defaultSpeed: preset.value });
                            play('click');
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="settings-flat-row">
                  <div className="settings-row-info">
                    <strong>Default array size</strong>
                  </div>
                  <div
                    className="settings-segmented-theme"
                    role="group"
                    aria-label="Default array size"
                  >
                    {ARRAY_SIZE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={`settings-seg-btn ${arenaPrefs.defaultArraySize === opt ? 'is-active' : ''}`}
                        onClick={() => {
                          updateArenaPref({ defaultArraySize: opt });
                          play('click');
                        }}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="settings-flat-row">
                  <div className="settings-row-info">
                    <strong>Auto-record races</strong>
                    <span>Saves finished races to Benchmarks</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={arenaPrefs.autoRecordHistory}
                    aria-label="Auto-record races"
                    className={`settings-switch ${arenaPrefs.autoRecordHistory ? 'is-on' : ''}`}
                    onClick={() => {
                      updateArenaPref({ autoRecordHistory: !arenaPrefs.autoRecordHistory });
                      play('click');
                    }}
                  >
                    <span className="settings-switch-thumb" />
                  </button>
                </div>
              </div>

              <div className="settings-group-block">
                <h2 className="settings-group-heading">Sound</h2>

                <div className="settings-flat-row">
                  <div className="settings-row-info">
                    <strong>Sound effects</strong>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={audioSettings.soundEnabled}
                    aria-label="Sound effects"
                    className={`settings-switch ${audioSettings.soundEnabled ? 'is-on' : ''}`}
                    onClick={() => {
                      const next = !audioSettings.soundEnabled;
                      setAudioSettings({ soundEnabled: next });
                      if (next) window.setTimeout(() => play('click'), 60);
                    }}
                  >
                    <span className="settings-switch-thumb" />
                  </button>
                </div>

                <div className="settings-flat-row">
                  <div className="settings-row-info">
                    <strong>Value pitch tones</strong>
                    <span>Plays higher notes for larger values during sorts</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={audioSettings.synthEnabled}
                    aria-label="Value pitch tones"
                    disabled={!audioSettings.soundEnabled}
                    className={`settings-switch ${audioSettings.synthEnabled ? 'is-on' : ''} ${!audioSettings.soundEnabled ? 'is-disabled' : ''}`}
                    onClick={() => {
                      setAudioSettings({ synthEnabled: !audioSettings.synthEnabled });
                      play('click');
                    }}
                  >
                    <span className="settings-switch-thumb" />
                  </button>
                </div>

                <div className="settings-flat-block settings-faders-block">
                  <div className="settings-fader-item">
                    <div className="settings-fader-head">
                      <label htmlFor="settings-master-gain">Master volume</label>
                      <span className="settings-slider-value">{masterPct}%</span>
                    </div>
                    <div
                      className={`settings-track-shell ${!audioSettings.soundEnabled ? 'is-disabled' : ''}`}
                    >
                      <div className="settings-track-rail" />
                      <div className="settings-track-fill" style={{ width: `${masterPct}%` }} />
                      <input
                        id="settings-master-gain"
                        type="range"
                        min={0}
                        max={100}
                        value={masterPct}
                        disabled={!audioSettings.soundEnabled}
                        onChange={(e) =>
                          setAudioSettings({ masterVolume: Number(e.target.value) / 100 })
                        }
                        className="settings-range-native"
                      />
                    </div>
                  </div>

                  <div className="settings-fader-item">
                    <div className="settings-fader-head">
                      <label htmlFor="settings-effects-gain">Effects volume</label>
                      <span className="settings-slider-value">{effectsPct}%</span>
                    </div>
                    <div
                      className={`settings-track-shell ${!audioSettings.soundEnabled ? 'is-disabled' : ''}`}
                    >
                      <div className="settings-track-rail" />
                      <div className="settings-track-fill" style={{ width: `${effectsPct}%` }} />
                      <input
                        id="settings-effects-gain"
                        type="range"
                        min={0}
                        max={100}
                        value={effectsPct}
                        disabled={!audioSettings.soundEnabled}
                        onChange={(e) =>
                          setAudioSettings({ effectsVolume: Number(e.target.value) / 100 })
                        }
                        className="settings-range-native"
                      />
                    </div>
                  </div>

                  <div className="settings-audition-bar">
                    <div className="settings-audition-row">
                      <span className="settings-audition-label">Test sound</span>
                      <button
                        type="button"
                        className="btn secondary settings-cue-btn"
                        disabled={!audioSettings.soundEnabled}
                        onClick={handleAuditionClick}
                      >
                        <Play size={12} />
                        <span>Click</span>
                      </button>
                      <button
                        type="button"
                        className="btn secondary settings-cue-btn"
                        disabled={!audioSettings.soundEnabled || !audioSettings.synthEnabled}
                        onClick={handleAuditionSweep}
                      >
                        <Activity size={12} />
                        <span>Pitch sweep</span>
                      </button>
                      <button
                        type="button"
                        className="btn secondary settings-cue-btn"
                        disabled={!audioSettings.soundEnabled}
                        onClick={handleAuditionWin}
                      >
                        <Volume2 size={12} />
                        <span>Win chime</span>
                      </button>
                    </div>
                    <div className="settings-footnote-right">
                      {auditionStatus && (
                        <span className="settings-audition-status">{auditionStatus}</span>
                      )}
                      <button
                        type="button"
                        className="btn secondary settings-inline-reset"
                        onClick={handleResetAudio}
                      >
                        <RotateCcw size={12} />
                        <span>Reset audio</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'system' && (
            <div className="settings-flat-section">
              {vaultNotice && (
                <div className="benchmarks-status-notice" role="status">
                  <span>{vaultNotice}</span>
                  <button type="button" onClick={() => setVaultNotice(null)}>
                    Dismiss
                  </button>
                </div>
              )}

              <div className="settings-group-block">
                <h2 className="settings-group-heading">Simulation server</h2>

                <div className="settings-flat-row">
                  <div className="settings-row-info">
                    <strong>
                      {pingState.status === 'checking' && 'Checking connection...'}
                      {pingState.status === 'online' && `Online — ${pingState.latencyMs} ms`}
                      {pingState.status === 'offline' && 'Offline — using browser worker'}
                      {pingState.status === 'idle' && 'Idle'}
                    </strong>
                    <span className="settings-endpoint-url">{API_BASE_URL}</span>
                  </div>

                  <div className="settings-diag-actions">
                    <span className={`settings-status-pill is-${pingState.status}`} aria-live="polite">
                      {pingState.status === 'online'
                        ? 'Online'
                        : pingState.status === 'offline'
                          ? 'Fallback'
                          : 'Checking'}
                    </span>
                    <button
                      type="button"
                      className="btn secondary settings-cue-btn"
                      onClick={() => void runBackendPing()}
                      disabled={pingState.status === 'checking'}
                    >
                      <RefreshCw size={12} />
                      <span>Check again</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="settings-group-block">
                <h2 className="settings-group-heading">Local storage</h2>

                <div className="settings-vault-row">
                  <div className="settings-row-info">
                    <strong>Saved runs</strong>
                    <span>
                      {historyCount} {historyCount === 1 ? 'run' : 'runs'} ({historyKb} KB)
                    </span>
                  </div>
                  <div className="settings-vault-actions">
                    <button
                      type="button"
                      className="btn secondary settings-cue-btn"
                      disabled={historyCount === 0}
                      onClick={() => exportHistoryToJSON()}
                    >
                      <Download size={12} />
                      <span>Export JSON</span>
                    </button>
                    {confirmingTarget === 'history' ? (
                      <div className="settings-inline-confirm">
                        <button
                          type="button"
                          className="btn primary benchmarks-danger-btn settings-cue-btn"
                          onClick={handlePurgeHistory}
                        >
                          Confirm clear
                        </button>
                        <button
                          type="button"
                          className="btn secondary settings-cue-btn"
                          onClick={() => setConfirmingTarget(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn secondary settings-cue-btn benchmarks-clear-btn"
                        disabled={historyCount === 0}
                        onClick={() => setConfirmingTarget('history')}
                      >
                        <Trash2 size={12} />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="settings-vault-row">
                  <div className="settings-row-info">
                    <strong>AlgoGym progress</strong>
                    <span>
                      Elo {gymProfile.elo}, {gymProfile.tier},{' '}
                      {gymProfile.completedChallengeIds.length} solved
                    </span>
                  </div>
                  <div className="settings-vault-actions">
                    {confirmingTarget === 'gym' ? (
                      <div className="settings-inline-confirm">
                        <button
                          type="button"
                          className="btn primary benchmarks-danger-btn settings-cue-btn"
                          onClick={handleResetGym}
                        >
                          Confirm reset
                        </button>
                        <button
                          type="button"
                          className="btn secondary settings-cue-btn"
                          onClick={() => setConfirmingTarget(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn secondary settings-cue-btn"
                        onClick={() => setConfirmingTarget('gym')}
                      >
                        <RotateCcw size={12} />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="settings-vault-row">
                  <div className="settings-row-info">
                    <strong>All preferences</strong>
                    <span>Display, arena defaults, and sound</span>
                  </div>
                  <div className="settings-vault-actions">
                    {confirmingTarget === 'defaults' ? (
                      <div className="settings-inline-confirm">
                        <button
                          type="button"
                          className="btn primary benchmarks-danger-btn settings-cue-btn"
                          onClick={handleResetDefaults}
                        >
                          Confirm reset
                        </button>
                        <button
                          type="button"
                          className="btn secondary settings-cue-btn"
                          onClick={() => setConfirmingTarget(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn secondary settings-cue-btn"
                        onClick={() => setConfirmingTarget('defaults')}
                      >
                        <RotateCcw size={12} />
                        <span>Reset defaults</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <footer className="settings-about-row">
                <div className="settings-about-meta">
                  <strong>AlgoRace</strong> by Sanan — Spring Boot 3.4, Java 21, React 18, TypeScript
                </div>
                <div className="settings-about-links">
                  <a
                    href="https://www.linkedin.com/in/sanan-sarwar"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="social-btn"
                  >
                    <Linkedin size={14} />
                    <span>LinkedIn</span>
                  </a>
                  <a href="mailto:sanansarwar507@gmail.com" className="social-btn">
                    <Mail size={14} />
                    <span>Email</span>
                  </a>
                </div>
              </footer>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
