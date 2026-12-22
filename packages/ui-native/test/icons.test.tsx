import { screen } from '@testing-library/react';
import { I18nManager } from 'react-native';
import { describe, expect, it, vi } from 'vitest';
import { absoluteStart, toPath } from '../scripts/icons.mjs';
import { Alert, Badge, Button, Icon, Sheet } from '../src/index.js';
import type { IconDrawing } from '../src/index.js';
import { iconNames, svgIcons } from '../src/icons.js';
import { colors } from '../src/tokens.js';
import { renderUi } from './helpers.js';

const pathOf = (container: Element): SVGPathElement => {
  const path = container.querySelector<SVGPathElement>('svg path');
  if (path === null) throw new Error('no path');
  return path;
};

describe('Icon with a renderer', () => {
  it('draws the shape of the set in a colour of the theme, hidden from assistive technology', () => {
    const { container } = renderUi(<Icon name="check" tone="danger" size="sm" />, { icons: svgIcons });
    const path = pathOf(container);
    expect(path.getAttribute('d')).toBe('M20 6 9 17l-5-5');
    expect(path.getAttribute('stroke')).toBe(colors.light.dangerFg);
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('16');
    expect(path.closest('[aria-hidden="true"]')).toBeTruthy();
  });

  it('with a label, is a named image', () => {
    renderUi(<Icon name="lock" size={30} color={colors.light.primary} label="Private" />, { icons: svgIcons });
    expect(screen.getByRole('img', { name: 'Private' }).querySelector('svg')?.getAttribute('height')).toBe('30');
  });

  it('mirrors what points to the side in a right-to-left language, and nothing else', () => {
    const before = I18nManager.isRTL;
    Object.assign(I18nManager, { isRTL: true });
    try {
      const { container } = renderUi(
        <>
          <Icon name="chevron-right" />
          <Icon name="search" />
        </>,
        { icons: svgIcons },
      );
      const [side, other] = [...container.querySelectorAll('svg')].map((svg) => svg.parentElement as HTMLElement);
      expect(getComputedStyle(side as HTMLElement).transform).toBe('scaleX(-1)');
      expect(getComputedStyle(other as HTMLElement).transform).not.toContain('scaleX');
    } finally {
      Object.assign(I18nManager, { isRTL: before });
    }
  });

  it('reaches the buttons, badges, alerts and sheets', () => {
    const drawn: string[] = [];
    const icons = ({ name }: IconDrawing): null => {
      drawn.push(name);
      return null;
    };
    renderUi(
      <>
        <Button label="Next" icon="calendar" iconRight="arrow-right" size="lg" />
        <Badge label="Paid" icon="check" />
        <Alert title="Late" tone="danger" />
        <Sheet open title="Filters" onClose={() => undefined} />
      </>,
      { icons },
    );
    expect(new Set(drawn)).toEqual(new Set(['calendar', 'arrow-right', 'check', 'alert-octagon', 'x']));
  });
});

describe('Icon without a renderer', () => {
  it('writes the mark of the icons the components need, and says once what to install for the others', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = renderUi(
      <>
        <Icon name="x" />
        <Icon name="rocket" />
        <Icon name="rocket" />
      </>,
    );
    expect(container.textContent).toBe('×');
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0]?.[0]).toMatch(/"rocket".*react-native-svg.*svgIcons/s);
  });
});

describe('the drawings', () => {
  it('has a path for every icon, with an absolute start', () => {
    expect(iconNames.length).toBeGreaterThan(250);
    for (const name of iconNames) {
      const element = svgIcons({ name, size: 24, color: 'black', strokeWidth: 1 }) as React.ReactElement<{ children: React.ReactElement<{ d: string }> }>;
      expect(element.props.children.props.d, name).toMatch(/^M[-\d.\s,a-zA-Z]+$/);
    }
  });

  it('keeps a leading relative move, and the lines after it, in place', () => {
    expect(absoluteStart('m20 20-3.5-3.5')).toBe('M20 20l-3.5-3.5');
    expect(absoluteStart('m12 3 9 5-9 5')).toBe('M12 3l9 5-9 5');
    expect(absoluteStart('m6 9h4')).toBe('M6 9h4');
    expect(absoluteStart('M4 7h16')).toBe('M4 7h16');
  });

  it('turns the other shapes into paths, and refuses one it does not know', () => {
    expect(toPath('<circle cx="12" cy="12" r="3"/>')).toBe('M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z');
    expect(toPath('<ellipse cx="12" cy="5" rx="8" ry="3"/>')).toBe('M4 5a8 3 0 1 0 16 0a8 3 0 1 0 -16 0Z');
    expect(toPath('<rect x="1" y="2" width="3" height="4"/>')).toBe('M1 2h3v4h-3Z');
    expect(toPath('<rect x="3" y="4" width="18" height="16" rx="2"/>')).toMatch(/^M5 4h14a2 2 0 0 1 2 2v12/);
    expect(() => toPath('<line x1="0" y1="0"/>')).toThrow(/no conversion for <line>/);
  });
});
