---
title: "Notes on build pipelines"
date: "2026-02-15"
excerpt: "Post 14 of 50: notes on build pipelines, with one measurement and one recommendation."
---

Most teams meet build pipelines for the first time when something is already slow. A change that helps a large site can cost a small one, so the size of the input belongs in every claim. An error that names the file and the field saves more time than a faster build ever will. When the numbers move, look for what changed in the input before blaming the tool. This is paragraph 1 of post 14.

The documentation on build pipelines tends to describe the happy path and stop there. The first measurement is usually a surprise, because the cost sits in a step nobody was watching. A change that helps a large site can cost a small one, so the size of the input belongs in every claim. Repeat the measurement after every upgrade, since the answer is allowed to change. This is paragraph 2 of post 14.

It is easy to treat build pipelines as a detail until the first production incident. What looks like one task is often three, and only one of them scales with the number of pages. Defaults carry most of the weight, so it pays to read them once and write down which ones matter. Leave the experiment in the repository so the next person starts from evidence. This is paragraph 3 of post 14.

There is a short list of decisions about build pipelines that are hard to change later. An error that names the file and the field saves more time than a faster build ever will. The work that repeats on every page is where a small saving turns into a visible one. Treat the conclusion as provisional until someone else reproduces it on another machine. This is paragraph 4 of post 14.
