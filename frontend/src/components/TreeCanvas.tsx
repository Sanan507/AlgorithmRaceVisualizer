/**
 * TreeCanvas.tsx
 * High-performance HTML5 Canvas renderer for Binary Search Trees, AVL Trees, and Red-Black Trees.
 * 
 * Performance Optimizations:
 * - Dimension caching prevents canvas buffer thrashing on every tree insertion/rotation step.
 * - Single-pass recursive rendering with batched edge strokes and node rasterization.
 * - React.memo component wrapper to prevent redundant re-renders.
 */

import React, { useEffect, useRef, memo, useCallback } from 'react';
import { TreeNodeDto, TreeSimulationFrame } from '../models/types';
import { getCanvasScale } from '../utils/canvasScale';
import { getCanvasPalette } from '../utils/canvasPalette';

export interface TreeNode {
  val?: number;
  value?: number;
  left?: TreeNode | null;
  right?: TreeNode | null;
  height?: number;
  balanceFactor?: number;
  color?: 'RED' | 'BLACK';
}

export interface TreeStep {
  root: TreeNode | TreeNodeDto | null;
  activeNodeId?: number;
  activeNodeVal?: number;
  highlightNodes?: number[];
  rotationType?: string | null;
  eventType?: string;
  explanation: string;
  codeLine?: number;
}

interface TreeCanvasProps {
  step: TreeStep | TreeSimulationFrame | null;
  treeType: 'bst' | 'avl' | 'red_black';
}

export function getActiveNodeValue(step: TreeStep | TreeSimulationFrame | null): number | undefined {
  if (!step) return undefined;
  if ('activeNodeVal' in step && step.activeNodeVal !== null && step.activeNodeVal !== undefined) {
    return step.activeNodeVal;
  }
  if ('activeNodeId' in step && step.activeNodeId !== null && step.activeNodeId !== undefined) {
    return step.activeNodeId;
  }
  return undefined;
}

export const TreeCanvas = memo(function TreeCanvas({
  step,
  treeType,
}: TreeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepRef = useRef<TreeStep | TreeSimulationFrame | null | undefined>(step);
  const treeTypeRef = useRef<string | undefined>(treeType);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const isVisibleRef = useRef<boolean>(true);
  stepRef.current = step;
  treeTypeRef.current = treeType;

  const renderCanvas = useCallback((targetStep?: TreeStep | TreeSimulationFrame | null, targetTreeType?: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) {
      w = canvas.parentElement?.clientWidth || 800;
      h = canvas.clientHeight || (typeof window !== 'undefined' && window.innerWidth <= 768 ? 360 : 460);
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

    const currentW = w;
    const currentH = h;

    const palette = getCanvasPalette();

    // Clear canvas
    ctx.clearRect(0, 0, currentW, currentH);

    // Draw subtle grid lines in a single path batch
    ctx.strokeStyle = palette.treeGrid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < currentW; x += 40) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, currentH);
    }
    for (let y = 0; y < currentH; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(currentW, y);
    }
    ctx.stroke();

    const currentStep = targetStep ?? stepRef.current;
    const currentTreeType = targetTreeType ?? treeTypeRef.current ?? treeType;

    if (!currentStep || !currentStep.root) {
      ctx.fillStyle = palette.treeEmptyText;
      ctx.font = currentW < 480
        ? '500 13px "Inter", -apple-system, BlinkMacSystemFont, sans-serif'
        : '500 14px "Inter", -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const emptyText = 'Tree canvas is empty. Enter a value above and click Insert or select a Preset.';
      if (currentW < 520) {
        const words = emptyText.split(' ');
        const lines: string[] = [];
        let line = '';
        const maxLineW = Math.max(180, currentW - 32);
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxLineW && line) {
            lines.push(line);
            line = word;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        const lineHeight = 20;
        const startTextY = currentH / 2 - ((lines.length - 1) * lineHeight) / 2;
        lines.forEach((l, idx) => ctx.fillText(l, currentW / 2, startTextY + idx * lineHeight));
      } else {
        ctx.fillText(emptyText, currentW / 2, currentH / 2);
      }
      return;
    }

    const root = currentStep.root;
    const activeVal = getActiveNodeValue(currentStep);
    const highlightVals = currentStep.highlightNodes || [];

    const getNodeVal = (node: TreeNode | TreeNodeDto): number => {
      if ('val' in node && node.val !== undefined) return node.val;
      if ('value' in node && node.value !== undefined) return node.value;
      return 0;
    };

    const getTreeDepth = (node: TreeNode | TreeNodeDto | null | undefined): number => {
      if (!node) return 0;
      return 1 + Math.max(getTreeDepth(node.left), getTreeDepth(node.right));
    };

    const maxDepth = getTreeDepth(root);
    const isNarrow = currentW < 480;
    const nodeRadius = isNarrow ? 17 : 21;
    const minBranchOffset = isNarrow ? 21 : 28;
    const vGap = Math.max(46, Math.min(68, (currentH - 90) / Math.max(maxDepth, 3)));

    const drawNode = (node: TreeNode | TreeNodeDto, x: number, y: number, offset: number, depth: number) => {
      const nodeVal = getNodeVal(node);

      // Left branch
      if (node.left) {
        const nextX = x - offset;
        const nextY = y + vGap;
        ctx.beginPath();
        ctx.moveTo(x, y + nodeRadius - 1);
        ctx.lineTo(nextX, nextY - (nodeRadius - 1));
        ctx.strokeStyle = palette.treeEdge;
        ctx.lineWidth = 2;
        ctx.stroke();
        drawNode(node.left, nextX, nextY, Math.max(offset / 1.95, minBranchOffset), depth + 1);
      }

      // Right branch
      if (node.right) {
        const nextX = x + offset;
        const nextY = y + vGap;
        ctx.beginPath();
        ctx.moveTo(x, y + nodeRadius - 1);
        ctx.lineTo(nextX, nextY - (nodeRadius - 1));
        ctx.strokeStyle = palette.treeEdge;
        ctx.lineWidth = 2;
        ctx.stroke();
        drawNode(node.right, nextX, nextY, Math.max(offset / 1.95, minBranchOffset), depth + 1);
      }

      // Active / Highlight states
      const isActive = activeVal === nodeVal;
      const isHighlighted = highlightVals.includes(nodeVal);

      ctx.beginPath();
      ctx.arc(x, y, nodeRadius, 0, 2 * Math.PI);

      if (currentTreeType === 'red_black') {
        const isRed = node.color === 'RED';
        ctx.fillStyle = isRed ? palette.treeRed : palette.treeBlack;
        ctx.strokeStyle = isActive
          ? palette.treeActiveStroke
          : isHighlighted
          ? palette.treeHighlightStroke
          : isRed
          ? palette.treeRedStroke
          : palette.treeBlackStroke;
        ctx.lineWidth = isActive ? 4 : 2;
      } else {
        if (isActive) ctx.fillStyle = palette.treeActive;
        else if (isHighlighted) ctx.fillStyle = palette.treeHighlight;
        else ctx.fillStyle = palette.treeNode;
        ctx.strokeStyle = isActive
          ? palette.treeActiveStroke
          : isHighlighted
          ? palette.treeHighlightStroke
          : palette.treeNodeStroke;
        ctx.lineWidth = isActive ? 3 : 2;
      }

      ctx.fill();
      ctx.stroke();

      // Text value
      ctx.fillStyle = palette.treeNodeText;
      ctx.font = isNarrow
        ? 'bold 11.5px "JetBrains Mono", monospace'
        : 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${nodeVal}`, x, y);

      // AVL Balance Factor tag
      if (currentTreeType === 'avl' && node.balanceFactor !== undefined) {
        const bf = node.balanceFactor;
        const isUnbalanced = Math.abs(bf) > 1;
        ctx.fillStyle = isUnbalanced ? palette.treeBalanceWarn : palette.treeBalanceOk;
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(`BF: ${bf}`, x, y - (nodeRadius + 6));
      }
    };

    const hasChildren = !!(root.left || root.right);
    const startY = hasChildren ? 48 : currentH / 2;
    drawNode(root, currentW / 2, startY, isNarrow ? currentW / 4.4 : currentW / 4.2, 1);
  }, [treeType]);

  // Render on step or treeType update
  useEffect(() => {
    renderCanvas(step, treeType);
  }, [step, treeType, renderCanvas]);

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
        renderCanvas(stepRef.current, treeTypeRef.current);
      }
    };

    const initialRect = canvas.getBoundingClientRect();
    const initW = initialRect.width || canvas.parentElement?.clientWidth || 800;
    const initH = initialRect.height || (window.innerWidth <= 768 ? 360 : 460);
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
            renderCanvas(stepRef.current, treeTypeRef.current);
          }
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(canvas);
    }

    const mutationObserver = new MutationObserver(() => {
      renderCanvas(stepRef.current, treeTypeRef.current);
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

  const rotation = step?.rotationType;
  const eventType = step?.eventType;

  return (
    <div className="tree-canvas-wrapper" style={{ position: 'relative', width: '100%' }}>
      {rotation && (
        <div className="rotation-banner" style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          background: 'rgba(245, 158, 11, 0.15)',
          border: '1px solid rgba(245, 158, 11, 0.4)',
          borderRadius: '8px',
          padding: '5px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backdropFilter: 'blur(4px)',
          zIndex: 10
        }}>
          <span style={{
            fontSize: '11px',
            fontWeight: 700,
            textTransform: 'uppercase',
            background: '#f59e0b',
            color: '#0f172a',
            padding: '2px 6px',
            borderRadius: '4px'
          }}>Rotation</span>
          <strong style={{ fontSize: '12px', color: '#fef08a' }}>{rotation} Rotation Executed</strong>
        </div>
      )}

      {eventType === 'RECOLOR' && (
        <div className="rotation-banner" style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          background: 'rgba(239, 68, 68, 0.15)',
          border: '1px solid rgba(239, 68, 68, 0.4)',
          borderRadius: '8px',
          padding: '5px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backdropFilter: 'blur(4px)',
          zIndex: 10
        }}>
          <span style={{
            fontSize: '11px',
            fontWeight: 700,
            textTransform: 'uppercase',
            background: '#ef4444',
            color: '#ffffff',
            padding: '2px 6px',
            borderRadius: '4px'
          }}>Recolor</span>
          <strong style={{ fontSize: '12px', color: '#fca5a5' }}>Red-Black Recolor Event</strong>
        </div>
      )}

      <canvas ref={canvasRef} className="tree-canvas" style={{ width: '100%', height: '460px', display: 'block' }} />
    </div>
  );
});
