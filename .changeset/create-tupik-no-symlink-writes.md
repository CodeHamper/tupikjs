---
'create-tupik': patch
---

`create-tupik --force` does not write through a symbolic link inside the folder you chose: it stops with an error that names
the link. Every file is checked before the first one is written, so a refused folder is left as it was. The chosen folder
itself may be a link.
