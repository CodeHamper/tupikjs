---
'@tupik/pages': minor
---

`tupikPages({ timings: true })` prints one line after the build with the time of each phase: `client` and `server` (the Vite builds), and `prerender` with its steps `import` (the server entry is loaded and the pages listed), `render` (each page is rendered and written as it is done), `write` (the files that follow the pages: llms and links) and `audit` (the audit manifest, the bytes and the budgets). The line goes through the Vite logger. Off by default: nothing is measured or printed without the option.
