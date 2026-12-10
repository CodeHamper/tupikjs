import 'preact';
import type { ComponentChildren } from 'preact';

// Custom elements of @tupik/ui-charts, typed for JSX. Their data comes from the table child, or from `values`.
declare module 'preact' {
  namespace JSX {
    interface IntrinsicElements {
      'tk-chart': {
        type?: 'line' | 'area' | 'bar' | 'donut' | 'pie' | 'gauge' | 'sparkline' | undefined;
        label?: string | undefined;
        height?: number | undefined;
        format?: 'number' | 'compact' | 'percent' | 'currency' | undefined;
        currency?: string | undefined;
        legend?: boolean | undefined;
        stacked?: boolean | undefined;
        layout?: 'vertical' | 'horizontal' | undefined;
        colors?: string | undefined;
        value?: number | undefined;
        min?: number | undefined;
        max?: number | undefined;
        children?: ComponentChildren;
        class?: string | undefined;
      };
      'tk-sparkline': { label?: string | undefined; values?: string | undefined; children?: ComponentChildren; class?: string | undefined };
    }
  }
}
