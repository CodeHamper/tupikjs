---
title: Feeds and llms.txt for a small site
description: A draft about the feed readers and language models that read our posts, still being written.
date: 2026-06-10
tags: [feeds]
author: bruno
cover: /covers/feeds-and-llms.svg
coverAlt: Concentric arcs in soft blue radiating from the lower left corner of the frame.
draft: true
editorNotes: "DEMO_NOTE_NOT_PUBLIC: this draft stays out of the feed until the numbers are checked."
---

This is a draft, so the build leaves it out of the list, the feed and the static pages. It shows how a work in progress sits in the repository without reaching a reader before it is ready.

## What we want to explain

Feed readers still matter for people who follow many sites. A feed with the full summary of each post, a clear title and a stable link is enough for most of them.

Language models read the site through llms.txt, a short file with a summary and one link per post. It helps only when the summaries are accurate, so the descriptions in the frontmatter should say what the post actually argues.

## Open questions

- Should the feed carry the whole body, or only the summary?
- Does the llms.txt need the tags as well as the titles?
- How often should the files be rebuilt when a post is only edited?

When these questions are answered, the draft becomes a post and the flag changes to false.
