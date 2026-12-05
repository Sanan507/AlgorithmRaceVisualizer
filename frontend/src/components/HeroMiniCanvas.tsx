import { useEffect, useRef, useState, useCallback } from 'react';
import { Play, Pause, RotateCcw, Zap } from 'lucide-react';
import { getCanvasScale } from '../utils/canvasScale';

interface Step {
  array: number[];
  comparing: number[];
  swapping: number[];
  sorted: number[];
  pivot?: number;
}

function isMobileViewport() {
  return typeof window !== 'undefined' && window.innerWidth <= 768;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HeroMiniCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 580, h: 260 });
  const animFrameRef = useRef<number | null>(null);
  const lastStatUpdateRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState(() => !prefersReducedMotion());
  const [isMobileDevice, setIsMobileDevice] = useState(isMobileViewport);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const [isVisible, setIsVisible] = useState(true);
  const [lane1Algo] = useState('Quick Sort');
  const [lane2Algo] = useState('Bubble Sort');
  const [lane1Stats, setLane1Stats] = useState({ comparisons: 0, swaps: 0, status: 'Racing...' });
  const [lane2Stats, setLane2Stats] = useState({ comparisons: 0, swaps: 0, status: 'Racing...' });

  const stateRef = useRef<{
    lane1Steps: Step[];
    lane2Steps: Step[];
    lane1Idx: number;
    lane2Idx: number;
    arraySize: number;
    initialArray: number[];
  }>({
    lane1Steps: [],
    lane2Steps: [],
    lane1Idx: 0,
    lane2Idx: 0,
    arraySize: 20,
    initialArray: [],
  });

  // Keep the simulator live on mobile while honoring accessibility preferences.
  useEffect(() => {
    const checkMobile = () => {
      const isMobile = isMobileViewport();
      const shouldReduceMotion = prefersReducedMotion();
      setIsMobileDevice(isMobile);
      setReducedMotion(shouldReduceMotion);
      if (shouldReduceMotion) {
        setIsPlaying(false);
      }
    };
    checkMobile();
    window.addEventListener('resize', checkMobile, { passive: true });
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // IntersectionObserver to pause rendering when scrolled offscreen
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Tab Visibility API to pause rendering when tab is hidden
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsVisible(false);
      } else if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setIsVisible(rect.top < window.innerHeight && rect.bottom > 0);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const generateSteps = (arr: number[]) => {
    // QuickSort Step Generator
    const qSteps: Step[] = [];
    const qArr = [...arr];
    let qComp = 0;
    let qSwap = 0;

    const quickSortHelper = (low: number, high: number) => {
      if (low < high) {
        const pivotVal = qArr[high];
        let i = low - 1;

        for (let j = low; j < high; j++) {
          qComp++;
          qSteps.push({
            array: [...qArr],
            comparing: [j, high],
            swapping: [],
            sorted: [],
            pivot: high,
          });

          if (qArr[j] < pivotVal) {
            i++;
            if (i !== j) {
              const temp = qArr[i];
              qArr[i] = qArr[j];
              qArr[j] = temp;
              qSwap++;
              qSteps.push({
                array: [...qArr],
                comparing: [],
                swapping: [i, j],
                sorted: [],
                pivot: high,
              });
            }
          }
        }

        const temp = qArr[i + 1];
        qArr[i + 1] = qArr[high];
        qArr[high] = temp;
        qSwap++;
        const pIndex = i + 1;

        qSteps.push({
          array: [...qArr],
          comparing: [],
          swapping: [pIndex, high],
          sorted: [pIndex],
          pivot: pIndex,
        });

        quickSortHelper(low, pIndex - 1);
        quickSortHelper(pIndex + 1, high);
      }
    };

    quickSortHelper(0, qArr.length - 1);
    const n = qArr.length;
    qSteps.push({
      array: [...qArr],
      comparing: [],
      swapping: [],
      sorted: Array.from({ length: n }, (_, k) => k),
    });

    // BubbleSort Step Generator
    const bSteps: Step[] = [];
    const bArr = [...arr];
    let bComp = 0;
    let bSwap = 0;

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - i - 1; j++) {
        bComp++;
        bSteps.push({
          array: [...bArr],
          comparing: [j, j + 1],
          swapping: [],
          sorted: Array.from({ length: i }, (_, k) => n - 1 - k),
        });

        if (bArr[j] > bArr[j + 1]) {
          const temp = bArr[j];
          bArr[j] = bArr[j + 1];
          bArr[j + 1] = temp;
          bSwap++;
          bSteps.push({
            array: [...bArr],
            comparing: [],
            swapping: [j, j + 1],
            sorted: Array.from({ length: i }, (_, k) => n - 1 - k),
          });
        }
      }
    }

    bSteps.push({
      array: [...bArr],
      comparing: [],
      swapping: [],
      sorted: Array.from({ length: n }, (_, k) => k),
    });

    return { qSteps, bSteps, qComp, qSwap, bComp, bSwap };
  };

  const drawLane = (
    ctx: CanvasRenderingContext2D,
    _xOffset: number,
    yOffset: number,
    width: number,
    height: number,
    _title: string,
    step: Step | undefined,
    primaryGlow: string
  ) => {
    if (!step) return;

    const padding = 16;
    const availableWidth = width - padding * 2;
    const n = step.array.length;
    const barGap = isMobileDevice ? 3 : 4;
    const barWidth = Math.max(3, (availableWidth - (n - 1) * barGap) / n);

    const maxVal = 100;

    step.array.forEach((val, i) => {
      const barHeight = (val / maxVal) * (height - 25);
      const x = padding + i * (barWidth + barGap);
      const y = yOffset + height - barHeight;

      let fillStyle = '#334155';
      let shadowColor = 'transparent';
      let shadowBlur = 0;

      if (step.sorted.includes(i)) {
        fillStyle = '#10b981';
        shadowColor = 'rgba(16, 185, 129, 0.5)';
        shadowBlur = 8;
      } else if (step.swapping.includes(i)) {
        fillStyle = '#ec4899';
        shadowColor = 'rgba(236, 72, 153, 0.8)';
        shadowBlur = 12;
      } else if (step.comparing.includes(i)) {
        fillStyle = '#f59e0b';
        shadowColor = 'rgba(245, 158, 11, 0.7)';
        shadowBlur = 10;
      } else if (step.pivot === i) {
        fillStyle = '#c084fc';
        shadowColor = 'rgba(192, 132, 252, 0.8)';
        shadowBlur = 12;
      } else {
        fillStyle = primaryGlow;
      }

      const radius = 3;
      if (shadowBlur > 0 && !isMobileDevice) {
        ctx.save();
        ctx.fillStyle = fillStyle;
        ctx.shadowColor = shadowColor;
        ctx.shadowBlur = shadowBlur;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, [radius, radius, 0, 0]);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = fillStyle;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, [radius, radius, 0, 0]);
        ctx.fill();
      }
    });
  };

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w: width, h: height } = sizeRef.current;
    if (width <= 0 || height <= 0) return;

    const dpr = getCanvasScale();
    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Background fill
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, width, height);

    // Subtle Grid background - single batched stroke on desktop, skipped on mobile
    if (!isMobileDevice) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < width; x += 24) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y < height; y += 24) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    }

    const laneHeight = (height - 30) / 2;

    // Draw Lane 1 (QuickSort)
    drawLane(
      ctx,
      0,
      15,
      width,
      laneHeight,
      lane1Algo,
      stateRef.current.lane1Steps[stateRef.current.lane1Idx],
      '#a855f7'
    );

    // Divider line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(15, laneHeight + 15);
    ctx.lineTo(width - 15, laneHeight + 15);
    ctx.stroke();

    // Draw Lane 2 (BubbleSort)
    drawLane(
      ctx,
      0,
      laneHeight + 25,
      width,
      laneHeight,
      lane2Algo,
      stateRef.current.lane2Steps[stateRef.current.lane2Idx],
      '#3b82f6'
    );
  }, [lane1Algo, lane2Algo, isMobileDevice]);

  const resetRace = useCallback(() => {
    const size = isMobileDevice ? 16 : 22;
    const arr = Array.from({ length: size }, () => Math.floor(Math.random() * 85) + 15);
    const { qSteps, bSteps } = generateSteps(arr);

    stateRef.current.initialArray = arr;
    stateRef.current.lane1Steps = qSteps;
    stateRef.current.lane2Steps = bSteps;
    stateRef.current.lane1Idx = 0;
    stateRef.current.lane2Idx = 0;

    setLane1Stats({ comparisons: 0, swaps: 0, status: 'Racing...' });
    setLane2Stats({ comparisons: 0, swaps: 0, status: 'Racing...' });
    renderCanvas();
  }, [renderCanvas, isMobileDevice]);

  useEffect(() => {
    resetRace();
  }, [resetRace]);

  // Container resize observer for smooth responsive scaling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateDimensions = (width: number, height?: number) => {
      const w = Math.floor(width);
      const parentH = canvas.parentElement?.clientHeight;
      const h = Math.floor(height || (parentH && parentH > 0 ? parentH : 280));
      if (w > 0 && h > 0) {
        sizeRef.current = { w, h };
        renderCanvas();
      }
    };

    const parent = canvas.parentElement;
    const initW = parent?.clientWidth || canvas.getBoundingClientRect().width || 580;
    const initH = parent?.clientHeight || 280;
    updateDimensions(initW, initH > 0 ? initH : 280);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cr = entry.contentRect;
        if (cr.width > 0) {
          updateDimensions(cr.width, cr.height > 0 ? cr.height : undefined);
        }
      }
    });

    if (parent) {
      ro.observe(parent);
    } else {
      ro.observe(canvas);
    }

    return () => ro.disconnect();
  }, [renderCanvas]);

  // Main animation timer effect - requestAnimationFrame with throttled state updates
  useEffect(() => {
    if (!isPlaying || !isVisible || reducedMotion) {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      return;
    }

    let lastTick = performance.now();
    const tickInterval = isMobileDevice ? 110 : 70;

    const loop = (now: number) => {
      if (now - lastTick >= tickInterval) {
        lastTick = now;

        let l1Finished = false;
        let l2Finished = false;

        if (stateRef.current.lane1Idx < stateRef.current.lane1Steps.length - 1) {
          stateRef.current.lane1Idx++;
        } else {
          l1Finished = true;
        }

        if (stateRef.current.lane2Idx < stateRef.current.lane2Steps.length - 1) {
          stateRef.current.lane2Idx++;
        } else {
          l2Finished = true;
        }

        renderCanvas();

        if (now - lastStatUpdateRef.current >= 300 || l1Finished || l2Finished) {
          lastStatUpdateRef.current = now;
          setLane1Stats({
            comparisons: Math.floor(stateRef.current.lane1Idx * 0.8),
            swaps: Math.floor(stateRef.current.lane1Idx * 0.4),
            status: l1Finished ? 'Winner 🏆' : 'Racing...',
          });

          setLane2Stats({
            comparisons: Math.floor(stateRef.current.lane2Idx * 0.9),
            swaps: Math.floor(stateRef.current.lane2Idx * 0.5),
            status: l2Finished ? 'Completed' : 'Racing...',
          });
        }

        if (l1Finished && l2Finished) {
          setTimeout(() => {
            resetRace();
          }, 3000);
          return;
        }
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [isPlaying, isVisible, isMobileDevice, reducedMotion, renderCanvas, resetRace]);

  return (
    <div className="hero-mini-canvas-container" ref={containerRef}>
      <div className="hero-canvas-header">
        <div className="hero-canvas-title-group">
          <div className="live-pulse-dot" />
          <span className="hero-canvas-badge">Live Simulator</span>
        </div>
        <div className="hero-canvas-actions">
          <button
            className="hero-canvas-btn"
            onClick={() => setIsPlaying(!isPlaying)}
            title={isPlaying ? 'Pause Simulator' : 'Play Simulator'}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            className="hero-canvas-btn"
            onClick={resetRace}
            title="Generate New Dataset"
          >
            <RotateCcw size={14} />
            <span>Shuffle</span>
          </button>
        </div>
      </div>

      <div className="hero-canvas-wrapper">
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block' }}
          className="hero-canvas-element"
        />
      </div>

      <div className="hero-canvas-footer-stats">
        <div className="lane-stat-pill lane-1-pill">
          <Zap size={13} className="pill-icon" />
          <span className="pill-title">{lane1Algo}:</span>
          <span className="pill-val tabular-nums">{lane1Stats.comparisons} comps</span>
          <span className={`pill-badge ${lane1Stats.status.includes('Winner') ? 'badge-winner' : ''}`}>
            · {lane1Stats.status}
          </span>
        </div>

        <div className="lane-stat-pill lane-2-pill">
          <Zap size={13} className="pill-icon" />
          <span className="pill-title">{lane2Algo}:</span>
          <span className="pill-val tabular-nums">{lane2Stats.comparisons} comps</span>
          <span className={`pill-badge ${lane2Stats.status.includes('Winner') ? 'badge-winner' : ''}`}>
            · {lane2Stats.status}
          </span>
        </div>
      </div>
    </div>
  );
}
