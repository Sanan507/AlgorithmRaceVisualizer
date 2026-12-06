import { describe, expect, it } from 'vitest';
import { getCanvasPalette } from './canvasPalette';

describe('canvasPalette', () => {
  it('returns distinct accessible color tokens across all color vision modes', () => {
    const standard = getCanvasPalette('dark', 'default');
    const deuteranopia = getCanvasPalette('dark', 'deuteranopia');
    const protanopia = getCanvasPalette('dark', 'protanopia');
    const highContrast = getCanvasPalette('light', 'high-contrast');

    expect(standard.compareTop).not.toBe(deuteranopia.compareTop);
    expect(deuteranopia.sortedBot).not.toBe(standard.sortedBot);
    expect(protanopia.compareBot).not.toBe(deuteranopia.compareBot);
    expect(protanopia.sortedBot).not.toBe(standard.sortedBot);

    // High contrast must stay dark-background even if stored theme is light
    expect(highContrast.isLight).toBe(false);
    expect(highContrast.bg).toBe('#000000');
    expect(highContrast.compareTop).toBe('#ffff00');
    expect(highContrast.pivotTop).toBe('#ff00ff');
    expect(highContrast.sortedTop).toBe('#00ffff');

    // Light theme applies on non-high-contrast presets
    expect(getCanvasPalette('light', 'deuteranopia').isLight).toBe(true);
    expect(getCanvasPalette('light', 'protanopia').isLight).toBe(true);
  });
});
