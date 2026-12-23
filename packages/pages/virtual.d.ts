// The imports name the package: inside `declare module` a relative path is an error (TS2439), which `skipLibCheck`
// hides by turning the types into `any`.
declare module 'virtual:tupik-pages/assets' {
  import type { PageAssets } from '@tupik/pages';

  const assets: PageAssets;
  export default assets;
}

declare module 'virtual:tupik-pages/images' {
  import type { ImageManifest } from '@tupik/pages/images';

  const images: ImageManifest;
  export default images;
}
