/**
 * SearchCanvas.tsx
 * High-performance HTML5 Canvas renderer for Searching Arena algorithms.
 * 
 * Performance Optimizations:
 * - Dimension caching prevents canvas re-allocations during simulation playback.
 * - Single-pass batched bar rendering without expensive runtime gradients or shadow convolutions.
 * - Hardware sub-pixel alignment for crisp target hit, probe, and search path highlights.
 */

import React, { useEffect, useRef, memo, useCallback } from 'react';
import type { SimulationFrame } from '../models/types';
import { getCanvasScale } from '../utils/canvasScale';
import { getCanvasPalette } from '../utils/canvasPalette';

interface SearchCanvasProps {
  frame?: SimulationFrame | null;
  algorithm?: string;
}

export const SearchCanvas = memo(function SearchCanvas({
  frame,
  algorithm,
}: SearchCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<SimulationFrame | null | undefined>(frame);
  const algoRef = useRef<string | undefined>(algorithm);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const isVisibleRef = useRef<boolean>(true);
  frameRef.current = frame;
  algoRef.current = algorithm;

  const renderCanvas = useCallback((targetFrame?: SimulationFrame | null, targetAlgo?: string) => {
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

    const palette = getCanvasPalette();
    const isLight = palette.isLight;

    // 1. Draw background
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Draw horizontal ambient grid lines
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 40; y < h; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    const currentFrame = targetFrame ?? frameRef.current;
    const currentAlgo = targetAlgo ?? algoRef.current;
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

    const isMultiBoundSearch =
      currentAlgo?.includes('Binary') ||
      currentAlgo?.includes('Exponential') ||
      currentAlgo?.includes('Interpolation');

    let activeProbe = -1;
    if (currentFrame.highlight && currentFrame.highlight.length === 3) {
      activeProbe = currentFrame.highlight[1];
    } else if (currentFrame.highlight && currentFrame.highlight.length === 1) {
      activeProbe = currentFrame.highlight[0];
    }

    const highlights = currentFrame.highlight || [];
    const searchPath = currentFrame.searchPath || [];
    const foundIndex = currentFrame.foundIndex;

    // 3. Single-pass bar rendering
    for (let index = 0; index < n; index++) {
      const value = arr[index];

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

      const isFound = index === foundIndex;
      const isCurrent = !isFound && highlights.includes(index) && (!isMultiBoundSearch || index === activeProbe);
      const isVisited = !isFound && !isCurrent && searchPath.includes(index);
      const isGlow = isFound || isCurrent;

      // Draw Bar Rect with rounded top corners and rich vertical gradient
      const radius = Math.min(4, Math.max(1, Math.floor(barW / 3)));
      const gradient = ctx.createLinearGradient(x, y, x, y + barH);

      if (isFound) {
        gradient.addColorStop(0, palette.sortedTop);
        gradient.addColorStop(1, palette.sortedBot);
      } else if (isCurrent) {
        gradient.addColorStop(0, palette.compareTop);
        gradient.addColorStop(1, palette.compareBot);
      } else if (isVisited) {
        gradient.addColorStop(0, palette.searchVisitTop);
        gradient.addColorStop(1, palette.searchVisitBot);
      } else {
        gradient.addColorStop(0, palette.barTop);
        gradient.addColorStop(1, palette.barBot);
      }

      ctx.fillStyle = gradient;
      if (typeof ctx.roundRect === 'function' && barH > 4 && barW > 2) {
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, [radius, radius, 0, 0]);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, barW, barH);
      }

      // Top glowing accent cap
      if (isGlow) {
        ctx.fillStyle = palette.specialCap;
        if (typeof ctx.roundRect === 'function' && barW > 2) {
          ctx.beginPath();
          ctx.roundRect(x, y, barW, 2, [radius, radius, 0, 0]);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, barW, 2);
        }
      } else if (barW >= 6) {
        // Subtle crisp 1px top highlight rim on inactive bars for tactile depth
        ctx.fillStyle = palette.barRim;
        ctx.fillRect(x + 1, y, Math.max(1, barW - 2), 1);
      }

      // Value label
      if (barW >= 8 || n <= 45) {
        ctx.fillStyle = isLight
          ? palette.labelDefault
          : isGlow
          ? palette.labelSpecial
          : palette.labelDefault;
        const fontSize = barW < 12 ? 8 : 10;
        ctx.font = `${isGlow ? '700 ' : ''}${fontSize}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(String(value), x + barW / 2, Math.max(10, y - 4));
      }
    }
  }, []);

  // Render on frame update
  useEffect(() => {
    renderCanvas(frame, algorithm);
  }, [frame, algorithm, renderCanvas]);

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
        renderCanvas(frameRef.current, algoRef.current);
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
            renderCanvas(frameRef.current, algoRef.current);
          }
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(canvas);
    }

    const mutationObserver = new MutationObserver(() => {
      renderCanvas(frameRef.current, algoRef.current);
    });
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-accessibility', 'class'],
    });

    return () => {
      resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [renderCanvas]);

  return <canvas className="race-canvas" ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />;
});
