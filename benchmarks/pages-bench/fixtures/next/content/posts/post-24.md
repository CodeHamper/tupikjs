---
title: "Lessons from build pipelines"
date: "2026-12-01"
excerpt: "Post 24 of 50: lessons from build pipelines, with one measurement and one recommendation."
---

The documentation on build pipelines tends to describe the happy path and stop there. The simplest version that works is a useful baseline, even when it will not be the final design. Reading the output folder file by file takes ten minutes and answers most of the open questions. Write the result down with the date, the versions and the command that produced it. This is paragraph 1 of post 24.

It is easy to treat build pipelines as a detail until the first production incident. The work that repeats on every page is where a small saving turns into a visible one. Two runs on the same machine disagree by a few percent, and that noise has to be part of the report. Keep the example small enough that a reader can run it before finishing the page. This is paragraph 2 of post 24.

There is a short list of decisions about build pipelines that are hard to change later. Two runs on the same machine disagree by a few percent, and that noise has to be part of the report. An error that names the file and the field saves more time than a faster build ever will. When the numbers move, look for what changed in the input before blaming the tool. This is paragraph 3 of post 24.

Every project that grows past a few pages has to make up its mind about build pipelines. Numbers without the version they came from age badly and are hard to argue with later. A change that helps a large site can cost a small one, so the size of the input belongs in every claim. Repeat the measurement after every upgrade, since the answer is allowed to change. This is paragraph 4 of post 24.
