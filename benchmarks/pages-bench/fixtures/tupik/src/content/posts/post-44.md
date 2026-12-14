---
title: "Measuring build pipelines"
date: "2026-08-01"
excerpt: "Post 44 of 50: measuring build pipelines, with one measurement and one recommendation."
---

There is a short list of decisions about build pipelines that are hard to change later. The first measurement is usually a surprise, because the cost sits in a step nobody was watching. A plain list of what runs, in order, is worth more than any diagram drawn from memory. When the numbers move, look for what changed in the input before blaming the tool. This is paragraph 1 of post 44.

Every project that grows past a few pages has to make up its mind about build pipelines. What looks like one task is often three, and only one of them scales with the number of pages. Numbers without the version they came from age badly and are hard to argue with later. Repeat the measurement after every upgrade, since the answer is allowed to change. This is paragraph 2 of post 44.

A small site is the best place to learn about build pipelines. An error that names the file and the field saves more time than a faster build ever will. The simplest version that works is a useful baseline, even when it will not be the final design. Leave the experiment in the repository so the next person starts from evidence. This is paragraph 3 of post 44.

People rarely budget time for build pipelines, and the schedule shows it. The simplest version that works is a useful baseline, even when it will not be the final design. The first measurement is usually a surprise, because the cost sits in a step nobody was watching. Treat the conclusion as provisional until someone else reproduces it on another machine. This is paragraph 4 of post 44.
