---
title: Installation
description: Create the starter, install its packages, run the dev server and build it for production.
section: Getting started
order: 2
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: add the Windows path notes once the create-tupik flow is confirmed there."
---

## Requirements

You need Node.js 22.12 or newer. Check the version with the command below.

```bash file=Terminal
node --version
```

## Create the project

Run the generator and choose the docs theme. The project name fills the brand in `src/config.ts`.

```bash file=Terminal
npx create-tupik my-docs --template pages --theme docs
cd my-docs
npm install
```

## Run the dev server

The dev server rebuilds pages as you edit them. Open the address it prints and keep it running while you write.

```bash file=Terminal
npm run dev
```

> [!NOTE]
> The dev server is Vite. Open the address it prints, not the one you may remember from another project.

## Build and start

The build writes the browser files to `dist/client` and the server bundle to `dist/server/server.mjs`. The start script serves
both from Node, so you can test the production output on your machine before you deploy it.

```bash file=Terminal
npm run build
npm start
```

## Run the tests

The starter includes a test suite that renders the home page, an article, the feeds and the not-found page.

```bash file=Terminal
npm run test
```

> [!WARNING]
> Set `origin` in `src/config.ts` to your real domain before you publish. The sitemap, canonical links and `llms.txt` use it.
