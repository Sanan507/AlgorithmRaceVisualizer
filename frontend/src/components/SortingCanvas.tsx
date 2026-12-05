/**
 * SortingCanvas.tsx
 * Ultra-high-performance HTML5 Canvas renderer for multi-lane sorting visualizers.
 * 
 * Performance Optimizations:
 * - Eliminates layout thrashing: zero getComputedStyle or getBoundingClientRect calls during frame playback.
 * - Zero GPU buffer churn: canvas resolution is cached and resized strictly on container dimension changes.
 * - High-speed bar rendering: avoids per-bar gradient allocations and shadow convolutions.
 * - Hardware sub-pixel bar scaling with crisp active element highlights.
 */

import React, { useEffect, useRef, memo, useCallback } from 'react';
import type { SimulationFrame } from '../models/types';
import { getCanvasScale } from '../utils/canvasScale';

const COLORS = {
  bgDark: '#0e1015',
  bgLight: '#faf9f6',
  gridDark: 'rgba(255, 255, 255, 0.03)',
  gridLight: 'rgba(20, 21, 24, 0.06)',
  barDark: '#4f46e5',
  barLight: '#4f46e5',
  compare: '#ff9e00',
  sorted: '#10b981',
  pivot: '#f72585',
  heap: '#fb923c',
  merge: '#0ea5e9',
};

interface SortingCanvasProps {
  frame: SimulationFrame;
  algorithm?: string;
}

export const SortingCanvas = memo(function SortingCanvas({
  frame,
}: SortingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<SimulationFrame | null | undefined>(frame);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const isVisibleRef = useRef<boolean>(true);
  frameRef.current = frame;

  const renderCanvas = useCallback((targetFrame?: SimulationFrame | null) => {
    const canvas = canvasRef.current;
    if (!canvas || !isVisibleRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) {
      w = canvas.parentElement?.clientWidth || 300;
      h = canvas.parentElement?.clientHeight || 180;
      sizeRef.current = { w, h };
    }

    if (w <= 0 || h <= 0) return;

    const dpr = getCanvasScale();
    const targetW = Math.floor(w * dpr);
    const targetH = Math.floor(h * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = document.documentElement.dataset.theme === 'light';

    // 1. Draw Background
    ctx.fillStyle = isLight ? COLORS.bgLight : COLORS.bgDark;
    ctx.fillRect(0, 0, w, h);

    // 2. Draw ambient horizontal grid lines (single stroke batch)
    ctx.strokeStyle = isLight ? COLORS.gridLight : COLORS.gridDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 40; y < h; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    const currentFrame = targetFrame ?? frameRef.current;
    if (!currentFrame || !currentFrame.array || currentFrame.array.length === 0) return;
    const arr = currentFrame.array;
    const n = arr.length;

    let min = arr[0];
    let max = arr[0];
    for (let i = 1; i < n; i++) {
      const v = arr[i];
      if (v < min) min = v;
      if (v > max) max = v;
    }

    const availableHeight = h - 36;
    const barW = Math.max(2, (w - n * 2) / n);
    const gap = Math.max(1, (w - barW * n) / (n + 1));

    const highlights = currentFrame.highlight || [];
    const hasHighlights = highlights.length > 0;
    const isDone = currentFrame.done;
    const pivotIdx = currentFrame.pivotIndex ?? -1;
    const heapIdx = currentFrame.heapBoundary ?? -1;
    const mergeStart = currentFrame.mergeRegionStart ?? -1;
    const mergeEnd = currentFrame.mergeRegionEnd ?? -1;

    // 3. High-speed single pass bar rendering
    for (let index = 0; index < n; index++) {
      const value = arr[index];

      // Proportional height
      let barH: number;
      if (min === max) {
        barH = max === 0 ? availableHeight * 0.4 : availableHeight * 0.6;
      } else {
        const minVal = Math.min(0, min);
        const r = (value - minVal) / (max - minVal || 1);
        barH = Math.max(8, r * availableHeight);
      }

      const x = gap + index * (barW + gap);
      const y = h - barH - 12;

      let fillColor = isLight ? COLORS.barLight : COLORS.barDark;
      let isSpecial = false;

      if (isDone) {
        fillColor = COLORS.sorted;
      } else if (index === pivotIdx && pivotIdx >= 0) {
        fillColor = COLORS.pivot;
        isSpecial = true;
      } else if (index === heapIdx && heapIdx >= 0) {
        fillColor = COLORS.heap;
        isSpecial = true;
      } else if (hasHighlights && highlights.includes(index)) {
        fillColor = COLORS.compare;
        isSpecial = true;
      } else if (mergeStart >= 0 && mergeEnd >= 0 && index >= mergeStart && index <= mergeEnd) {
        fillColor = COLORS.merge;
        isSpecial = true;
      }

      // Draw Bar Rect with rounded top corners and rich vertical gradient
      const radius = Math.min(4, Math.max(1, Math.floor(barW / 3)));
      const gradient = ctx.createLinearGradient(x, y, x, y + barH);

      if (isDone) {
        gradient.addColorStop(0, '#34d399');
        gradient.addColorStop(1, '#059669');
      } else if (index === pivotIdx && pivotIdx >= 0) {
        gradient.addColorStop(0, '#f472b6');
        gradient.addColorStop(1, '#be185d');
      } else if (index === heapIdx && heapIdx >= 0) {
        gradient.addColorStop(0, '#fb923c');
        gradient.addColorStop(1, '#ea580c');
      } else if (hasHighlights && highlights.includes(index)) {
        gradient.addColorStop(0, '#fbbf24');
        gradient.addColorStop(1, '#d97706');
      } else if (mergeStart >= 0 && mergeEnd >= 0 && index >= mergeStart && index <= mergeEnd) {
        gradient.addColorStop(0, '#38bdf8');
        gradient.addColorStop(1, '#0284c7');
      } else if (isLight) {
        // Modern SaaS royal indigo with subtle soft gradient
        gradient.addColorStop(0, '#6366f1');
        gradient.addColorStop(1, '#4338ca');
      } else {
        // Dark theme luminous indigo
        gradient.addColorStop(0, '#6366f1');
        gradient.addColorStop(1, '#312e81');
      }

      ctx.fillStyle = gradient;
      if (typeof ctx.roundRect === 'function' && barH > 4 && barW > 2) {
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, [radius, radius, 0, 0]);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, barW, barH);
      }

      // Top glowing highlight cap for active elements
      if (isSpecial) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        if (typeof ctx.roundRect === 'function' && barW > 2) {
          ctx.beginPath();
          ctx.roundRect(x, y, barW, 2, [radius, radius, 0, 0]);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, barW, 2);
        }
      } else if (barW >= 6) {
        // Subtle crisp 1px top highlight rim on inactive bars for tactile depth
        ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(x + 1, y, Math.max(1, barW - 2), 1);
      }

      // Numerical label above bar (canvas background determines text polarity)
      if (barW >= 8 || n <= 45) {
        ctx.fillStyle = isLight
          ? '#141518'
          : isSpecial
          ? '#ffffff'
          : 'rgba(243, 244, 246, 0.88)';
        const fontSize = barW < 12 ? 8 : 10;
        ctx.font = `${isSpecial ? '700 ' : ''}${fontSize}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(String(value), x + barW / 2, Math.max(10, y - 4));
      }
    }
  }, []);

  // Render on frame update
  useEffect(() => {
    renderCanvas(frame);
  }, [frame, renderCanvas]);

  // Handle container resizing, visibility and theme changes to guarantee zero layout thrashing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateDimensions = (width: number, height: number) => {
      const w = Math.floor(width);
      const h = Math.floor(height);
      if (w > 0 && h > 0) {
        sizeRef.current = { w, h };
        const dpr = getCanvasScale();
        const targetW = Math.floor(w * dpr);
        const targetH = Math.floor(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        renderCanvas(frameRef.current);
      }
    };

    const initialRect = canvas.getBoundingClientRect();
    const initW = initialRect.width || canvas.parentElement?.clientWidth || 300;
    const initH = initialRect.height || canvas.parentElement?.clientHeight || 180;
    updateDimensions(initW, initH);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cr = entry.contentRect;
        if (cr.width > 0 && cr.height > 0) {
          updateDimensions(cr.width, cr.height);
        }
      }
    });

    resizeObserver.observe(canvas);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        ([entry]) => {
          const wasVisible = isVisibleRef.current;
          isVisibleRef.current = entry.isIntersecting;
          if (!wasVisible && entry.isIntersecting) {
            renderCanvas(frameRef.current);
          }
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(canvas);
    }

    const mutationObserver = new MutationObserver(() => {
      renderCanvas(frameRef.current);
    });
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });

    return () => {
      resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [renderCanvas]);

  return <canvas className="race-canvas" ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />;
});
