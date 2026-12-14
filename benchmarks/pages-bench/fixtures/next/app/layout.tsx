import type { ReactNode } from 'react';
import './site.css';

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <a className="brand" href="/">
            Pages Bench
          </a>
          <nav>
            <a href="/">Home</a>
            <a href="/sobre">About</a>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <p>Static build benchmark fixture.</p>
        </footer>
      </body>
    </html>
  );
}
