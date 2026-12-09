---
title: Introduction
description: What this documentation starter gives you, and how its pages, Markdown and islands fit together.
section: Getting started
order: 1
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: check that the feature list still matches the starter after each Tupik release."
---

This site is a documentation starter built with Tupik Pages. The pages are rendered on the server, the Markdown is checked
when the build starts, and JavaScript runs only in the few places that need it: the search box and the feedback question.

## What is included

- A home page with a quick start and one card per section.
- Nine sample pages in three sections, written in Markdown with YAML frontmatter.
- Search over titles and headings, opened with Ctrl K (Cmd K on a Mac).
- A Markdown copy of every page, an `llms.txt` index and a sitemap.
- A light and a dark theme that follow the system until the reader picks one.

## How a page becomes a route

Every file under `src/pages` is a route. A file named `docs/[...path].tsx` answers every path under `/docs`, and the
documentation text lives in `src/content/docs` as Markdown. Each page declares who may open it with `access`, so there
is no page that is open by accident.

> [!TIP]
> Start with the installation guide, then read the guides in order. Each one builds on the page before it.

## Where to go next

Read [Installation](/docs/installation) to run the site on your machine. Then read [Writing pages](/docs/writing-pages)
and [Markdown content](/docs/markdown-content) to add your own material.
