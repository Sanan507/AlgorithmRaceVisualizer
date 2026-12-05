import { formatDurationMs, type GridDimensions } from './performanceComparison';

export interface SnapshotLaneData {
  laneNumber?: number;
  name: string;
  complexity?: string;
  timeMs: number;
  opLabel: string;
  opValue: number;
  secLabel: string;
  secValue: number;
  comparisons?: number;
  swaps?: number;
  progressPct?: number;
  scanPct?: number;
  found?: boolean;
  foundIndex?: number | null;
  pathFound?: boolean;
  done: boolean;
  nodesVisited?: number;
  frontierSize?: number;
  pathLength?: number;
  pathCost?: number;
}

export interface SnapshotExportOptions {
  type: 'sorting' | 'searching' | 'pathfinding';
  datasetType?: string;
  datasetSize?: number;
  gridDimensions?: GridDimensions;
  isCompleted?: boolean;
  winner?: string | null;
  efficiencyText?: string;
  winnerExplanation?: string;
  laneData: SnapshotLaneData[];
}

export function exportComparisonSnapshot(options: SnapshotExportOptions) {
  const {
    type,
    isCompleted = false,
    winner,
    efficiencyText,
    winnerExplanation,
    laneData,
  } = options;

  const isLight = document.documentElement.dataset.theme === 'light';
  const palette = isLight
    ? {
        bg: '#f6f5f1',
        panel: '#ffffff',
        panelAlt: '#efeee9',
        canvasBg: '#f6f5f1',
        border: '#e2e0d8',
        borderStrong: '#cfcdc3',
        text: '#141518',
        muted: '#5b6069',
        accent: '#d4460f',
        accentTint: 'rgba(212, 70, 15, 0.08)',
        blue: '#0284c7',
        amber: '#b45309',
        emerald: '#059669',
        track: '#e2e0d8',
      }
    : {
        bg: '#0c0d10',
        panel: '#12141a',
        panelAlt: '#181b22',
        canvasBg: '#0c0d10',
        border: 'rgba(255, 255, 255, 0.09)',
        borderStrong: 'rgba(255, 255, 255, 0.16)',
        text: '#f3f2ee',
        muted: '#8b909c',
        accent: '#e04f16',
        accentTint: 'rgba(224, 79, 22, 0.12)',
        blue: '#38bdf8',
        amber: '#f59e0b',
        emerald: '#10b981',
        track: 'rgba(255, 255, 255, 0.08)',
      };

  const laneCanvasElements = Array.from(
    document.querySelectorAll<HTMLCanvasElement>('.lane-canvas-container canvas')
  );

  const baseWidth = 1400;
  const padding = 36;
  const headerHeight = 84;
  const gapBetweenCols = 24;
  const rightColWidth = 390;
  const leftColWidth = baseWidth - padding * 2 - rightColWidth - gapBetweenCols;

  const laneCols = Math.min(2, Math.max(1, laneData.length));
  const laneRows = Math.ceil(laneData.length / laneCols);
  const cardGap = 18;
  const cardWidth = (leftColWidth - (laneCols - 1) * cardGap) / laneCols;
  const cardHeaderHeight = 42;
  const cardCanvasHeight = 176;
  const cardStatsGridHeight = 104;
  const cardHeight = cardHeaderHeight + cardCanvasHeight + cardStatsGridHeight;

  const leftSectionHeight = laneRows * cardHeight + Math.max(0, laneRows - 1) * cardGap;
  const leaderboardH = Math.max(116, 56 + laneData.length * 48);
  const minWinnerPanelH = 220;
  const contentSectionHeight = Math.max(leftSectionHeight, leaderboardH + 16 + minWinnerPanelH);
  const footerHeight = 36;
  const totalHeight = padding + headerHeight + contentSectionHeight + footerHeight + padding;

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = baseWidth * scale;
  canvas.height = totalHeight * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  function drawRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string,
    stroke?: string,
    lineWidth = 1
  ) {
    ctx!.save();
    ctx!.fillStyle = fill;
    ctx!.beginPath();
    ctx!.roundRect(x, y, w, h, r);
    ctx!.fill();
    if (stroke) {
      ctx!.strokeStyle = stroke;
      ctx!.lineWidth = lineWidth;
      ctx!.stroke();
    }
    ctx!.restore();
  }

  function drawWrappedText(
    text: string,
    x: number,
    startY: number,
    maxWidth: number,
    lineHeight: number
  ): number {
    const words = text.split(/\s+/);
    let line = '';
    let y = startY;
    for (const word of words) {
      const testLine = line + word + ' ';
      if (ctx!.measureText(testLine).width > maxWidth && line.length > 0) {
        ctx!.fillText(line.trimEnd(), x, y);
        line = word + ' ';
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line.trim().length > 0) {
      ctx!.fillText(line.trimEnd(), x, y);
      y += lineHeight;
    }
    return y;
  }

  // 1. Matte Swiss Backdrop + 3px Signal Vermilion top rule
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, baseWidth, totalHeight);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, baseWidth, 3);

  const currentY = padding;

  // 2. Header: Geometric 3-bar emblem + Title + Metadata
  drawRect(padding, currentY + 6, 30, 30, 6, palette.panel, palette.borderStrong);
  ctx.fillStyle = palette.muted;
  ctx.fillRect(padding + 7, currentY + 22, 4, 8);
  ctx.fillRect(padding + 13, currentY + 17, 4, 13);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(padding + 19, currentY + 12, 4, 18);

  ctx.fillStyle = palette.text;
  ctx.font = '700 22px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(`AlgoRace — ${type.charAt(0).toUpperCase() + type.slice(1)} Arena Report`, padding + 42, currentY + 30);

  // Date tag on right
  const dateStr = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  ctx.font = '600 11px "JetBrains Mono", monospace';
  const dateW = ctx.measureText(dateStr).width + 24;
  drawRect(baseWidth - padding - dateW, currentY + 10, dateW, 28, 6, palette.panel, palette.border);
  ctx.fillStyle = palette.text;
  ctx.fillText(dateStr, baseWidth - padding - dateW + 12, currentY + 28);

  // Header hairline divider
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, currentY + 64);
  ctx.lineTo(baseWidth - padding, currentY + 64);
  ctx.stroke();

  const bodyY = currentY + headerHeight;

  // Compute maxima
  const maxNodesVisited = Math.max(1, ...laneData.map((l) => l.nodesVisited || 1));
  const maxFrontierSize = Math.max(1, ...laneData.map((l) => l.frontierSize || 1));
  const maxPathLength = Math.max(1, ...laneData.map((l) => l.pathLength || 1));
  const maxPathCost = Math.max(1, ...laneData.map((l) => l.pathCost || 1));
  const maxTime = Math.max(0.01, ...laneData.map((l) => l.timeMs || 0.01));
  const maxOps = Math.max(1, ...laneData.map((l) => l.comparisons ?? l.opValue ?? 1));
  const maxSwaps = Math.max(1, ...laneData.map((l) => l.swaps ?? l.secValue ?? 1));
  const maxTotalOps = Math.max(1, ...laneData.map((l) => (l.comparisons ?? l.opValue ?? 0) + (l.swaps ?? l.secValue ?? 0)));

  // Rank order for consistent winner identification
  const rankedLanes = laneData.toSorted((a, b) => {
    if (type === 'searching') {
      if (Boolean(a.found) !== Boolean(b.found)) return a.found ? -1 : 1;
      if ((a.comparisons ?? a.opValue) !== (b.comparisons ?? b.opValue)) {
        return (a.comparisons ?? a.opValue) - (b.comparisons ?? b.opValue);
      }
      return a.timeMs - b.timeMs;
    }
    if (type === 'pathfinding') {
      if (Boolean(a.pathFound) !== Boolean(b.pathFound)) return a.pathFound ? -1 : 1;
      if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
      return (a.pathCost ?? 0) - (b.pathCost ?? 0);
    }
    const scoreA = (a.comparisons ?? a.opValue) + (a.swaps ?? a.secValue) * 1.5;
    const scoreB = (b.comparisons ?? b.opValue) + (b.swaps ?? b.secValue) * 1.5;
    if (scoreA !== scoreB) return scoreA - scoreB;
    return a.timeMs - b.timeMs;
  });

  const winnerLaneNum =
    isCompleted && winner
      ? rankedLanes.find((l) => l.name === winner)?.laneNumber ?? rankedLanes[0]?.laneNumber
      : undefined;

  // 3. Left Column: Lane Cards
  const leftColX = padding;
  laneData.forEach((lane, index) => {
    const laneNum = lane.laneNumber ?? index + 1;
    const row = Math.floor(index / laneCols);
    const col = index % laneCols;
    const x = leftColX + col * (cardWidth + cardGap);
    const y = bodyY + row * (cardHeight + cardGap);
    const isWinnerCard = Boolean(
      isCompleted && winner && lane.name === winner && (winnerLaneNum === undefined || laneNum === winnerLaneNum)
    );

    drawRect(
      x,
      y,
      cardWidth,
      cardHeight,
      8,
      palette.panel,
      isWinnerCard ? palette.accent : palette.border,
      isWinnerCard ? 1.5 : 1
    );

    // Lane tag + algorithm name
    drawRect(x + 12, y + 11, 24, 20, 4, palette.panelAlt, palette.border);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText(`L${laneNum}`, x + 17, y + 25);

    ctx.fillStyle = palette.text;
    ctx.font = '700 14px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(lane.name, x + 44, y + 26);

    ctx.fillStyle = isWinnerCard ? palette.accent : palette.muted;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    const timeLabel = formatDurationMs(lane.timeMs);
    const timeW = ctx.measureText(timeLabel).width;
    ctx.fillText(timeLabel, x + cardWidth - timeW - 14, y + 25);

    // Header divider
    ctx.strokeStyle = palette.border;
    ctx.beginPath();
    ctx.moveTo(x, y + cardHeaderHeight);
    ctx.lineTo(x + cardWidth, y + cardHeaderHeight);
    ctx.stroke();

    // Embedded DOM Canvas
    const frameX = x + 10;
    const frameY = y + cardHeaderHeight + 8;
    const frameW = cardWidth - 20;
    const frameH = cardCanvasHeight - 16;
    drawRect(frameX, frameY, frameW, frameH, 6, palette.canvasBg, palette.border);

    const domCanvas = laneCanvasElements[index];
    if (domCanvas) {
      ctx.drawImage(domCanvas, frameX + 4, frameY + 4, frameW - 8, frameH - 8);
    }

    // Metrics divider
    const statsY = y + cardHeaderHeight + cardCanvasHeight;
    ctx.strokeStyle = palette.border;
    ctx.beginPath();
    ctx.moveTo(x, statsY);
    ctx.lineTo(x + cardWidth, statsY);
    ctx.stroke();

    let metricBars: Array<{ label: string; valStr: string; ratio: number; color: string }> = [];
    if (type === 'pathfinding') {
      metricBars = [
        {
          label: 'VISITED',
          valStr: String(lane.nodesVisited ?? 0),
          ratio: (lane.nodesVisited ?? 0) / maxNodesVisited,
          color: palette.accent,
        },
        {
          label: 'FRONTIER',
          valStr: String(lane.frontierSize ?? 0),
          ratio: (lane.frontierSize ?? 0) / maxFrontierSize,
          color: palette.blue,
        },
        {
          label: 'PATH STEPS',
          valStr: lane.pathLength ? String(lane.pathLength) : lane.done ? 'None' : '0',
          ratio: (lane.pathLength ?? 0) / maxPathLength,
          color: palette.amber,
        },
        {
          label: 'PATH COST',
          valStr: lane.pathCost ? String(lane.pathCost) : lane.done ? 'None' : '0',
          ratio: (lane.pathCost ?? 0) / maxPathCost,
          color: palette.emerald,
        },
      ];
    } else if (type === 'searching') {
      const cmp = lane.comparisons ?? lane.opValue;
      const scan = lane.scanPct ?? 0;
      const prog = lane.progressPct ?? (lane.done ? 100 : 0);
      metricBars = [
        { label: 'COMPARISONS', valStr: cmp.toLocaleString(), ratio: cmp / maxOps, color: palette.accent },
        { label: 'SCANNED', valStr: `${scan}%`, ratio: scan / 100, color: palette.blue },
        { label: 'TIME SHARE', valStr: formatDurationMs(lane.timeMs), ratio: lane.timeMs / maxTime, color: palette.amber },
        { label: 'PROGRESS', valStr: `${prog}%`, ratio: prog / 100, color: palette.emerald },
      ];
    } else {
      const cmp = lane.comparisons ?? lane.opValue;
      const swp = lane.swaps ?? lane.secValue;
      const totalOps = cmp + swp;
      const prog = lane.progressPct ?? (lane.done ? 100 : 0);
      metricBars = [
        { label: 'COMPARISONS', valStr: cmp.toLocaleString(), ratio: cmp / maxOps, color: palette.accent },
        { label: 'SWAPS', valStr: swp.toLocaleString(), ratio: maxSwaps > 0 ? swp / maxSwaps : 0, color: palette.blue },
        { label: 'TOTAL OPS', valStr: totalOps.toLocaleString(), ratio: maxTotalOps > 0 ? totalOps / maxTotalOps : 0, color: palette.amber },
        { label: 'PROGRESS', valStr: `${prog}%`, ratio: prog / 100, color: palette.emerald },
      ];
    }

    const subColWidth = (cardWidth - 36) / 2;
    metricBars.forEach((m, mIdx) => {
      const mRow = Math.floor(mIdx / 2);
      const mCol = mIdx % 2;
      const barX = x + 12 + mCol * (subColWidth + 12);
      const barY = statsY + 12 + mRow * 44;

      ctx.fillStyle = palette.muted;
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillText(m.label, barX, barY + 9);

      ctx.fillStyle = palette.text;
      ctx.font = '700 10px "JetBrains Mono", monospace';
      const valW = ctx.measureText(m.valStr).width;
      ctx.fillText(m.valStr, barX + subColWidth - valW, barY + 9);

      const trackY = barY + 16;
      const trackH = 6;
      drawRect(barX, trackY, subColWidth, trackH, 2, palette.track);
      const fillW = m.ratio > 0 ? Math.max(4, subColWidth * Math.min(1, m.ratio)) : 0;
      if (fillW > 0) {
        drawRect(barX, trackY, fillW, trackH, 2, m.color);
      }
    });
  });

  // 4. Right Column: Leaderboard + Insight Card
  const rightColX = baseWidth - padding - rightColWidth;
  let rightY = bodyY;

  drawRect(rightColX, rightY, rightColWidth, leaderboardH, 8, palette.panel, palette.border);
  ctx.fillStyle = palette.muted;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText('LEADERBOARD RANKING', rightColX + 16, rightY + 26);

  let itemY = rightY + 40;
  rankedLanes.forEach((lane, rankIdx) => {
    const laneNum = lane.laneNumber ?? rankIdx + 1;
    const isTop = rankIdx === 0 && isCompleted;
    drawRect(
      rightColX + 12,
      itemY,
      rightColWidth - 24,
      40,
      6,
      isTop ? palette.accentTint : palette.panelAlt,
      isTop ? palette.accent : palette.border
    );

    drawRect(
      rightColX + 20,
      itemY + 8,
      24,
      24,
      4,
      isTop ? palette.accent : palette.panel,
      isTop ? undefined : palette.border
    );
    ctx.fillStyle = isTop ? '#ffffff' : palette.text;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText(String(rankIdx + 1), rightColX + 28, itemY + 24);

    ctx.fillStyle = palette.text;
    ctx.font = '600 13px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(`L${laneNum} · ${lane.name}`, rightColX + 52, itemY + 20);

    ctx.fillStyle = palette.muted;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    const statusLabel = lane.done ? 'FINISHED' : lane.timeMs > 0 ? 'RUNNING' : 'READY';
    ctx.fillText(statusLabel, rightColX + 52, itemY + 33);

    ctx.fillStyle = isTop ? palette.accent : palette.text;
    ctx.font = '700 12px "JetBrains Mono", monospace';
    const timeStr = formatDurationMs(lane.timeMs);
    const timeW = ctx.measureText(timeStr).width;
    ctx.fillText(timeStr, rightColX + rightColWidth - 22 - timeW, itemY + 24);

    itemY += 48;
  });

  rightY += leaderboardH + 16;
  const insightH = contentSectionHeight - leaderboardH - 16;

  drawRect(
    rightColX,
    rightY,
    rightColWidth,
    insightH,
    8,
    palette.panel,
    isCompleted && winner ? palette.accent : palette.border,
    isCompleted && winner ? 1.5 : 1
  );

  ctx.fillStyle = palette.accent;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  const heading = isCompleted
    ? laneData.length === 1
      ? 'SOLO RUN SUMMARY'
      : winner
        ? 'BENCHMARK WINNER'
        : 'RUN COMPLETE'
    : 'LIVE TELEMETRY';
  ctx.fillText(heading, rightColX + 18, rightY + 28);

  ctx.fillStyle = palette.text;
  ctx.font = '700 20px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(
    winner || (laneData.length === 1 ? laneData[0].name : `${laneData.length} Parallel Lanes`),
    rightColX + 18,
    rightY + 56
  );

  let textY = rightY + 80;
  const maxTextW = rightColWidth - 36;
  if (efficiencyText) {
    ctx.fillStyle = palette.text;
    ctx.font = '600 12px "IBM Plex Sans", system-ui, sans-serif';
    textY = drawWrappedText(efficiencyText, rightColX + 18, textY, maxTextW, 18) + 8;
  }
  if (winnerExplanation) {
    ctx.fillStyle = palette.muted;
    ctx.font = '400 12px "IBM Plex Sans", system-ui, sans-serif';
    drawWrappedText(winnerExplanation, rightColX + 18, textY, maxTextW, 18);
  }

  // 5. Footer
  const footerY = bodyY + contentSectionHeight + 24;
  ctx.fillStyle = palette.muted;
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillText('ALGORACE BENCHMARK ENGINE  //  SWISS PRECISION TELEMETRY SNAPSHOT', padding, footerY);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `algorace_${type}_benchmark_${Date.now()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
