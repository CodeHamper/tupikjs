---
title: "Measuring routing tables"
date: "2026-05-08"
excerpt: "Post 41 of 50: measuring routing tables, with one measurement and one recommendation."
---

It is easy to treat routing tables as a detail until the first production incident. What looks like one task is often three, and only one of them scales with the number of pages. Two runs on the same machine disagree by a few percent, and that noise has to be part of the report. Treat the conclusion as provisional until someone else reproduces it on another machine. This is paragraph 1 of post 41.

There is a short list of decisions about routing tables that are hard to change later. An error that names the file and the field saves more time than a faster build ever will. The first measurement is usually a surprise, because the cost sits in a step nobody was watching. Write the result down with the date, the versions and the command that produced it. This is paragraph 2 of post 41.

Every project that grows past a few pages has to make up its mind about routing tables. The simplest version that works is a useful baseline, even when it will not be the final design. A change that helps a large site can cost a small one, so the size of the input belongs in every claim. Keep the example small enough that a reader can run it before finishing the page. This is paragraph 3 of post 41.

A small site is the best place to learn about routing tables. The work that repeats on every page is where a small saving turns into a visible one. Defaults carry most of the weight, so it pays to read them once and write down which ones matter. When the numbers move, look for what changed in the input before blaming the tool. This is paragraph 4 of post 41.
