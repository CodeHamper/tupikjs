/**
 * Name of an island module from its file, the name `island()` must be given for the client to find the module.
 * A file directly in the `islands` folder is its name without the extension (`./islands/Counter.tsx` → `Counter`);
 * one in a subfolder is prefixed with its folders, joined by `-` (`./islands/admin/UserTable.tsx` →
 * `admin-UserTable`), so two files with the same name in different folders stay apart. The last folder called
 * `islands` in the path is the root; a path without one keeps only the file name.
 *
 * The result is always a valid island name: characters other than letters, digits, `_` and `-` are dropped
 * (`Chart.client.tsx` → `Chartclient`, `my widgets/` → `mywidgets`), and a name that would not start with a letter
 * is prefixed with `island-` (`./islands/3d/Viewer.tsx` → `island-3d-Viewer`).
 */
export function islandNameOf(file: string): string {
  const segments = file.split('/');
  const last = segments.length - 1;
  // Only a folder is the root: a file called `islands.tsx` is the last segment and keeps its extension here.
  const root = segments.lastIndexOf('islands', last - 1);
  const parts = (root === -1 ? segments.slice(last) : segments.slice(root + 1))
    .map((segment, index, all) => (index === all.length - 1 ? segment.replace(/\.[^.]+$/, '') : segment).replace(/[^\w-]/g, ''))
    .filter((segment) => segment !== '');
  const name = parts.join('-');
  return /^[A-Za-z]/.test(name) ? name : `island-${name}`;
}
