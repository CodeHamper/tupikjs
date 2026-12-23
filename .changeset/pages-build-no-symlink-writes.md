---
'@tupik/pages': patch
---

The static build refuses to write a page or a build file through a symbolic link inside its output folder: the write
stops with an error that names the link, instead of going to the folder the link points to. The form reader also keeps
the body in one buffer that grows up to the form limit, so a form sent in very small chunks costs about its size in
memory.
