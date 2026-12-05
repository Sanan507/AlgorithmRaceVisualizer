import { motion } from 'framer-motion';
import { Pause, Play, PlayCircle, RotateCcw, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { useAudio } from '../context/AudioContext';

export function Controls({
  playing,
  disabled,
  onStart,
  onToggle,
  onReset,
  onStepForward,
  onStepBackward,
  frameIndex = 0,
  maxFrames = 0,
  onSeek,
  speed,
  onSpeedChange,
  resetLabel = 'Reset',
  startLabel = 'Start Race',
}: {
  playing: boolean;
  disabled?: boolean;
  onStart: () => void;
  onToggle: () => void;
  onReset: () => void;
  onStepForward?: () => void;
  onStepBackward?: () => void;
  frameIndex?: number;
  maxFrames?: number;
  onSeek?: (frameIndex: number) => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  resetLabel?: string;
  startLabel?: string;
}) {
  const { play } = useAudio();

  const timelinePercent = maxFrames > 1 ? Math.min(100, Math.max(0, (frameIndex / (maxFrames - 1)) * 100)) : 0;
  const speedPercent = Math.min(100, Math.max(0, ((speed - 1) / 9) * 100));

  function handleStart() {
    play('click');
    onStart();
  }

  function handleToggle() {
    play('click');
    onToggle();
  }

  function handleReset() {
    play('click');
    onReset();
  }

  function handleStepBack() {
    play('click');
    onStepBackward?.();
  }

  function handleStepForward() {
    play('click');
    onStepForward?.();
  }

  return (
    <div className="control-strip">
      <div className="control-group">
        <motion.button 
          className="btn primary" 
          onClick={handleStart} 
          disabled={disabled} 
          aria-label={startLabel}
          whileTap={disabled ? undefined : { scale: 0.97 }}
        >
          <PlayCircle size={15} strokeWidth={2} /> {startLabel}
        </motion.button>
        <motion.button 
          className="btn ghost" 
          onClick={handleToggle} 
          disabled={disabled} 
          aria-label={playing ? 'Pause' : 'Resume'}
          whileTap={disabled ? undefined : { scale: 0.97 }}
        >
          {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} strokeWidth={2.2} />} {playing ? 'Pause' : 'Resume'}
        </motion.button>
        <motion.button 
          className="btn secondary" 
          onClick={handleReset} 
          disabled={disabled} 
          aria-label={resetLabel}
          whileTap={disabled ? undefined : { scale: 0.97 }}
        >
          {resetLabel.includes('Random') ? <Shuffle size={15} strokeWidth={2} /> : <RotateCcw size={15} strokeWidth={2} />} {resetLabel}
        </motion.button>
      </div>

      {maxFrames > 0 && (
        <>
          <div className="control-strip-divider" aria-hidden="true" />
          <div className="control-group step-group">
            <motion.button 
              className="btn icon-btn" 
              onClick={handleStepBack} 
              disabled={disabled || frameIndex <= 0} 
              title="Step Backward" 
              aria-label="Step Backward"
              whileTap={disabled || frameIndex <= 0 ? undefined : { scale: 0.94 }}
            >
              <SkipBack size={14} strokeWidth={2} />
            </motion.button>
            <motion.button 
              className="btn icon-btn" 
              onClick={handleStepForward} 
              disabled={disabled || frameIndex >= maxFrames - 1} 
              title="Step Forward" 
              aria-label="Step Forward"
              whileTap={disabled || frameIndex >= maxFrames - 1 ? undefined : { scale: 0.94 }}
            >
              <SkipForward size={14} strokeWidth={2} />
            </motion.button>
            {onSeek && (
              <div className="timeline-container">
                <input
                  type="range"
                  min="0"
                  max={Math.max(0, maxFrames - 1)}
                  value={frameIndex}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  className="timeline-slider"
                  disabled={disabled}
                  aria-label="Timeline"
                  style={{ background: `linear-gradient(to right, var(--color-accent-primary) ${timelinePercent}%, var(--color-border-strong) ${timelinePercent}%)` }}
                />
                <span className="frame-counter tabular-nums">
                  {frameIndex + 1} / {maxFrames}
                </span>
              </div>
            )}
          </div>
        </>
      )}

      <label className="speed-control">
        <span className="speed-label">Speed</span>
        <input
          type="range"
          min="1"
          max="10"
          value={speed}
          onChange={(event) => onSpeedChange(Number(event.target.value))}
          className="speed-slider"
          aria-label="Playback Speed"
          style={{ background: `linear-gradient(to right, var(--color-accent-primary) ${speedPercent}%, var(--color-border-strong) ${speedPercent}%)` }}
        />
        <span className="speed-value tabular-nums">{speed}x</span>
      </label>
    </div>
  );
}
