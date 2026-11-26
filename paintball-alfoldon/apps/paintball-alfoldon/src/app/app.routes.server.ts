import { RenderMode, ServerRoute } from '@angular/ssr';

const PRERENDERED_PATHS = [
  '',
  'rolunk',
  'gyik',
  'galeria',
  'foglalas',
  'kapcsolat',
  'szeged',
  'szeged-csarnok',
  'szentes',
  'szolnok',
  'kecskemet',
  'bekescsaba',
  'oroshaza',
];

export const serverRoutes: ServerRoute[] = [
  ...PRERENDERED_PATHS.map((path): ServerRoute => ({ path, renderMode: RenderMode.Prerender })),
  // Minden más ismeretlen URL: kérésenként renderelődik, így valódi 404-gyel tud válaszolni.
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
