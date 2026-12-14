declare module 'virtual:tupik-pages/assets' {
  import type { PageAssets } from './dist/index.js';

  const assets: PageAssets;
  export default assets;
}

declare module 'virtual:tupik-pages/images' {
  import type { ImageManifest } from './dist/images.js';

  const images: ImageManifest;
  export default images;
}
