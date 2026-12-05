---
"@tupik/ui": patch
"@tupik/ui-charts": patch
"@tupik/ui-motion": patch
---

Revisão dos pacotes de UI:

- `@tupik/ui`: `data-open` não chama `showModal()` num `<dialog>` que já está aberto (lançava `InvalidStateError`).
- `@tupik/ui-charts`: o valor do ponto focado pelo teclado é anunciado numa região `aria-live` (o tooltip visual segue `aria-hidden`).
- `@tupik/ui-motion`: `destroy()` cancela os quadros dos contadores (mostrando o valor final) e remove as cópias do marquee; cópias de `<svg>` ficam `inert` como as de HTML.
