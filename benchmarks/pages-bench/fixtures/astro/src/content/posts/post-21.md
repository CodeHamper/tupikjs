---
title: "Lessons from routing tables"
date: "2026-09-08"
excerpt: "Post 21 of 50: lessons from routing tables, with one measurement and one recommendation."
---

Most teams meet routing tables for the first time when something is already slow. The work that repeats on every page is where a small saving turns into a visible one. An error that names the file and the field saves more time than a faster build ever will. Repeat the measurement after every upgrade, since the answer is allowed to change. This is paragraph 1 of post 21.

The documentation on routing tables tends to describe the happy path and stop there. Two runs on the same machine disagree by a few percent, and that noise has to be part of the report. What looks like one task is often three, and only one of them scales with the number of pages. Leave the experiment in the repository so the next person starts from evidence. This is paragraph 2 of post 21.

It is easy to treat routing tables as a detail until the first production incident. Numbers without the version they came from age badly and are hard to argue with later. A plain list of what runs, in order, is worth more than any diagram drawn from memory. Treat the conclusion as provisional until someone else reproduces it on another machine. This is paragraph 3 of post 21.

There is a short list of decisions about routing tables that are hard to change later. Defaults carry most of the weight, so it pays to read them once and write down which ones matter. Numbers without the version they came from age badly and are hard to argue with later. Write the result down with the date, the versions and the command that produced it. This is paragraph 4 of post 21.
