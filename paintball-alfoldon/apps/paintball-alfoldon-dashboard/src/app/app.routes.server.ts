import { RenderMode, ServerRoute } from '@angular/ssr';

// Az admin bejelentkezés mögött van, és a tokent a localStorage-ból olvassa, ezért csak böngészőben renderelődik.
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Client,
  },
];
