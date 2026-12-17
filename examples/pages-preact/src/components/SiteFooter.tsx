/** Short footer shared by every page. */
export function SiteFooter() {
  return (
    <footer class="border-t py-6 text-sm text-muted ex-footer">
      <div class="container cluster cluster-between">
        <span>© {new Date().getFullYear()} Tupik Pages</span>
        <span>Rendered with @tupik/pages and Tupik UI.</span>
      </div>
    </footer>
  );
}
