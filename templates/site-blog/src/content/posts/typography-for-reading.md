---
title: Typography for long reading
description: A comfortable measure, a steady rhythm and code that does not shout.
date: 2026-05-30
tags: [writing, design]
author: ana
cover: /covers/typography-for-reading.svg
coverAlt: Four horizontal text lines of equal weight, with a wider gap after every second line.
draft: false
editorNotes: "DEMO_NOTE_NOT_PUBLIC: ask the designer about the dark theme contrast."
---

Reading a long article is a physical act, even on a screen. The eyes move along a line, return to the left edge, find the next line and keep their place. Most of the decisions in this post are about making that return easy, so the reader spends attention on the argument rather than on finding the words.

## The measure

The measure is the length of a line. Lines that run across a wide monitor are hard to return from, and lines that are too short break the sentence into pieces. A column of about seventy characters suits most readers, and the reading column here stays inside that range on a desktop screen.

> Good text is set in a column the eye can cross without effort.

On a phone the column is simply the width of the screen, minus the padding. The padding matters more than people expect, because text that touches the edge of the screen is tiring to read.

## The rhythm

Rhythm is the spacing that makes a page feel even. Paragraphs need a little air between them, headings need more air above than below so they attach to the text that follows, and lists need a small gap between items so each one can be scanned.

| Element | Space above | Space below |
| --- | :---: | :---: |
| Paragraph | 1.25 em | 0 |
| Heading, level two | 2.25 em | 0.6 em |
| List item | 0.4 em | 0 |

The values above are the ones the prose class uses, so you do not have to set them. What you do control is the order of the content: a heading should be followed by a paragraph that explains it, not by another heading.

## Size and line height

The body text is a little larger than the interface text, and its line height is generous. A line height near 1.75 gives the eye room to find the next line without a ruler. Headings get tighter line heights, because a heading is a short block and tight spacing keeps it together.

## Code that does not shout

Code is part of the argument, so it needs to stand out, but it should not compete with the prose. A code block gets its own surface, a small header with the language and a monospace face. The text inside stays readable on both the light and the dark theme.

```css
.article {
  max-width: 70ch;
  line-height: 1.75;
}
```

Keep examples short. A block of forty lines is a file, and readers who want a file will open the repository. Show the part that explains the point.

## Links and emphasis

Links should look like links, with an underline that stays visible on hover. Emphasis should be rare. If every third phrase is bold, the eye stops trusting the bold, and the one phrase that really matters is lost among the others.

## Images

An image in the middle of an article should have a width and height, so the page does not jump when it arrives. Give every image a description that says what it shows, and leave it empty only when the picture is pure decoration.

1. Give the image its intrinsic size.
2. Write a description for a reader who cannot see it.
3. Add a caption only when the caption says something the picture does not.

## Small details

Use real quotation marks and real apostrophes, keep numbers in the same format across the post, and write dates the same way every time. These details are invisible when they are right and very visible when they are wrong, which is why they are worth the minute they take.
