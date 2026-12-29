// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readSource, readTable } from '../src/element/read.js';

/** @param {string} rows */
function table(rows) {
  const host = document.createElement('div');
  host.innerHTML = `<table>${rows}</table>`;
  return /** @type {HTMLTableElement} */ (host.querySelector('table'));
}
/** @param {string} rows */
const data = (rows) => readTable(table(rows)).data;

const JAN_FEB = { labels: ['Jan', 'Feb'], series: [{ name: '', values: [10, 20] }] };

describe('readTable with <thead>', () => {
  it('takes the names from the header and every body row as data', () => {
    const read = readTable(
      table('<caption>Visits</caption><thead><tr><th>Month</th><th>Visits</th></tr></thead><tbody><tr><td>Jan</td><td>10</td></tr><tr><td>Feb</td><td>20</td></tr></tbody>'),
    );
    expect(read).toEqual({ caption: 'Visits', data: { labels: ['Jan', 'Feb'], series: [{ name: 'Visits', values: [10, 20] }] } });
  });

  it('leaves the totals of <tfoot> out', () => {
    const head = '<thead><tr><th>Month</th><th>Visits</th></tr></thead>';
    expect(data(`${head}<tbody><tr><td>Jan</td><td>10</td></tr></tbody><tfoot><tr><td>Total</td><td>10</td></tr></tfoot>`).labels).toEqual(['Jan']);
  });
});

describe('readTable without <thead>', () => {
  it('keeps the first row when it is data', () => {
    expect(data('<tr><td>Jan</td><td>10</td></tr><tr><td>Feb</td><td>20</td></tr>')).toEqual(JAN_FEB);
    expect(data('<tr><th scope="row">Jan</th><td>10</td></tr><tr><th scope="row">Feb</th><td>20</td></tr>')).toEqual(JAN_FEB);
  });

  it('keeps a first row with a missing value, or with the number in data-value', () => {
    expect(data('<tr><td>Jan</td><td>—</td></tr><tr><td>Feb</td><td>20</td></tr>').series[0]?.values).toEqual([null, 20]);
    expect(data('<tr><td>Jan</td><td data-value="10">ten</td></tr><tr><td>Feb</td><td>20</td></tr>')).toEqual(JAN_FEB);
  });

  it('numbers the series when there is more than one, so the legend has names', () => {
    expect(data('<tr><td>Jan</td><td>1</td><td>2</td></tr><tr><td>Feb</td><td>3</td><td>4</td></tr>').series).toEqual([
      { name: '1', values: [1, 3] },
      { name: '2', values: [2, 4] },
    ]);
  });

  it('still reads a first row of <th>, or of text only, as the header', () => {
    const rows = '<tr><td>Jan</td><td>10</td></tr><tr><td>Feb</td><td>20</td></tr>';
    const named = { labels: ['Jan', 'Feb'], series: [{ name: 'Visits', values: [10, 20] }] };
    expect(data(`<tr><th>Month</th><th>Visits</th></tr>${rows}`)).toEqual(named);
    expect(data(`<tr><td>Month</td><td>Visits</td></tr>${rows}`)).toEqual(named);
    expect(data(`<tr><th>Month</th><th>2025</th></tr>${rows}`).series[0]?.name).toBe('2025');
  });

  it('treats an empty <thead> as no header, and leaves <tfoot> out', () => {
    expect(data('<thead></thead><tbody><tr><td>Jan</td><td>10</td></tr><tr><td>Feb</td><td>20</td></tr></tbody><tfoot><tr><td>Total</td><td>30</td></tr></tfoot>')).toEqual(JAN_FEB);
  });

  it('gives no data for an empty table', () => {
    expect(data('')).toEqual({ labels: [], series: [] });
  });

  it('reads per-series type, axis and dash from the header cells', () => {
    const read = data(
      '<thead><tr><th>Month</th><th>Revenue</th><th data-type="line" data-axis="right" data-dash="dashed">Rate</th><th data-dash>Trend</th></tr></thead>' +
        '<tbody><tr><td>Jan</td><td>10</td><td>0.2</td><td>2</td></tr><tr><td>Feb</td><td>20</td><td>0.4</td><td>3</td></tr></tbody>',
    );
    expect(read.series).toEqual([
      { name: 'Revenue', values: [10, 20] },
      { name: 'Rate', values: [0.2, 0.4], type: 'line', axis: 'right', dash: 'dashed' },
      { name: 'Trend', values: [2, 3], dash: 'dashed' },
    ]);
  });

  it('reads per-series attributes from a first header row without thead', () => {
    const read = data(
      '<tr><td>Month</td><td data-type="line" data-axis="right" data-dash="dotted">Rate</td></tr>' +
        '<tr><td>Jan</td><td>0.2</td></tr><tr><td>Feb</td><td>0.4</td></tr>',
    );
    expect(read.series).toEqual([{ name: 'Rate', values: [0.2, 0.4], type: 'line', axis: 'right', dash: 'dotted' }]);
  });
});

describe('readSource', () => {
  it('reads the child table', () => {
    const host = document.createElement('div');
    host.append(table('<tr><td>Jan</td><td>10</td></tr><tr><td>Feb</td><td>20</td></tr>'));
    expect(readSource(host, 'line')?.data).toEqual(JAN_FEB);
  });

  it('reads mixed series fields from JSON', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<script type="application/json">{"labels":["Jan","Feb"],"series":[{"name":"Revenue","values":[10,20]},{"name":"Rate","values":[0.2,0.4],"type":"line","axis":"right","dash":"dashed"}]}</script>';
    expect(readSource(host, 'bar')?.data.series[1]).toEqual({
      name: 'Rate',
      values: [0.2, 0.4],
      type: 'line',
      axis: 'right',
      dash: 'dashed',
    });
  });
});
