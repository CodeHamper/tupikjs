---
title: "A second look at form handling"
date: "2026-02-15"
excerpt: "Post 38 of 50: a second look at form handling, with one measurement and one recommendation."
---

The documentation on form handling tends to describe the happy path and stop there. An error that names the file and the field saves more time than a faster build ever will. What looks like one task is often three, and only one of them scales with the number of pages. When the numbers move, look for what changed in the input before blaming the tool. This is paragraph 1 of post 38.

It is easy to treat form handling as a detail until the first production incident. The simplest version that works is a useful baseline, even when it will not be the final design. A plain list of what runs, in order, is worth more than any diagram drawn from memory. Repeat the measurement after every upgrade, since the answer is allowed to change. This is paragraph 2 of post 38.

There is a short list of decisions about form handling that are hard to change later. The work that repeats on every page is where a small saving turns into a visible one. Numbers without the version they came from age badly and are hard to argue with later. Leave the experiment in the repository so the next person starts from evidence. This is paragraph 3 of post 38.

Every project that grows past a few pages has to make up its mind about form handling. Two runs on the same machine disagree by a few percent, and that noise has to be part of the report. The simplest version that works is a useful baseline, even when it will not be the final design. Treat the conclusion as provisional until someone else reproduces it on another machine. This is paragraph 4 of post 38.
