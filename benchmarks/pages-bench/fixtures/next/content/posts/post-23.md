---
title: "Lessons from cache headers"
date: "2026-11-22"
excerpt: "Post 23 of 50: lessons from cache headers, with one measurement and one recommendation."
---

There is a short list of decisions about cache headers that are hard to change later. Defaults carry most of the weight, so it pays to read them once and write down which ones matter. The simplest version that works is a useful baseline, even when it will not be the final design. Treat the conclusion as provisional until someone else reproduces it on another machine. This is paragraph 1 of post 23.

Every project that grows past a few pages has to make up its mind about cache headers. Reading the output folder file by file takes ten minutes and answers most of the open questions. The first measurement is usually a surprise, because the cost sits in a step nobody was watching. Write the result down with the date, the versions and the command that produced it. This is paragraph 2 of post 23.

A small site is the best place to learn about cache headers. A plain list of what runs, in order, is worth more than any diagram drawn from memory. Reading the output folder file by file takes ten minutes and answers most of the open questions. Keep the example small enough that a reader can run it before finishing the page. This is paragraph 3 of post 23.

People rarely budget time for cache headers, and the schedule shows it. A change that helps a large site can cost a small one, so the size of the input belongs in every claim. Two runs on the same machine disagree by a few percent, and that noise has to be part of the report. When the numbers move, look for what changed in the input before blaming the tool. This is paragraph 4 of post 23.
