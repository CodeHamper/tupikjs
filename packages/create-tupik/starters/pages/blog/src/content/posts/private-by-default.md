---
title: Private by default
description: Every page declares who may open it, and which fields leave the server.
date: 2026-03-18
tags: [privacy, tutorial]
author: ana
cover: /covers/private-by-default.svg
coverAlt: A closed padlock drawn in soft blue lines over a grid of small squares.
draft: false
editorNotes: "DEMO_NOTE_NOT_PUBLIC: link the security post once it is published."
---

A page without an access rule should not compile. That is the whole idea behind this post, and the rest is detail. When the rule lives next to the page, a reviewer can see who may read it without tracing a router, a middleware chain and a config file.

## Two questions for every page

Before a page goes live, we ask two things. Who is allowed to open it? And which fields of its data leave the server?

The first question is the access rule. Public pages say so. Pages that need a signed-in person say so too, and the framework checks the rule before the loader runs.

The second question is the cut. Data often carries fields that the page needs for its own logic but that no reader should see. An editor's note, an internal id or a personal email belongs to the server only.

## Declaring the cut

We describe the props with a schema and mark the sensitive fields with a class. The class decides what happens: `pii` is rendered and remains auditable, and `secret` is removed before the component sees the data.

```ts
const PostProps = classify(PostDetailSchema, {
  authorEmail: 'pii',
  authorNote: 'secret',
});
```

The author note in the example never reaches the HTML. We check that with a test that requests the page and searches the response for the note text, which is a small test and a very useful one.

## What the reader sees

The reader sees the title, the body, the author name and the mail link. The reader does not see the editor's notes, the draft status or the internal fee that a guest writer agreed to, because those fields are not in the props at all.

- Public: the title, the description and the article body.
- Personal, rendered on purpose: the author's mail address, marked `pii`.
- Never rendered: the internal note, marked `secret`.

## Why this beats a checklist

A checklist works until the third person forgets it. A rule that the build enforces does not depend on memory. If a page omits its access rule, the project does not compile, and that feedback arrives in seconds on the developer's machine rather than in an incident review.

## A note on development

In development it is useful to fail loudly. When the dev mode is on, a secret field returned by a loader throws instead of being quietly cut, so the mistake shows up while the code is still open in the editor.

Keep the rule short, keep the cut explicit and test the response, not the component. The response is what the world receives.
