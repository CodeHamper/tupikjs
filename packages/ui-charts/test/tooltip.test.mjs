import { describe, expect, it } from 'vitest';
import { announcementOf } from '../src/element/tooltip.js';

describe('announcementOf (texto da região viva do <tk-chart>)', () => {
  it('anuncia o título e um valor por série, na ordem do tooltip', () => {
    expect(
      announcementOf('Feb', [
        { cls: 's1', name: 'A', value: '40' },
        { cls: 's2', name: 'B', value: '–' },
      ]),
    ).toBe('Feb. A: 40. B: –');
  });

  it('funciona para fatia de rosca, que tem uma linha', () => {
    expect(announcementOf('Paid', [{ cls: 's1', name: 'Paid', value: '60%' }])).toBe('Paid. Paid: 60%');
  });

  it('não repete ponto quando o título está vazio', () => {
    expect(announcementOf('', [{ cls: 's1', name: 'A', value: '1' }])).toBe('A: 1');
  });
});
