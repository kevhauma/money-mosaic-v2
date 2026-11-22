import type { Routes } from '@angular/router';

/** No `provideEchartsCore`: the recap is text and figures, so the chunk stays free of echarts. */
export const WRAPPED_ROUTES: Routes = [
  {
    path: '',
    title: 'Year wrapped',
    loadComponent: () =>
      import('./components/wrapped-page/wrapped-page.component').then(
        (m) => m.WrappedPageComponent,
      ),
  },
];
