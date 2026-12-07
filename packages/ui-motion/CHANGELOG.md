# @tupik/ui-motion

## 0.1.2

No changes in this release.

## 0.1.1

No changes in this release.

## 0.1.0

### Minor Changes

- 26eb247: Tupik UI, first release: `@tupik/ui` (tokens, components, layout and utilities in one CSS file, with an optional script), `@tupik/ui-motion` (entrances, stagger, scroll and micro animations), `@tupik/ui-charts` (SVG charts as a web component), `@tupik/ui-icons` (stroke icon sprite) and `@tupik/ui-blocks` (ready sections and page templates). Docs at https://tupik.org/ui/.

### Patch Changes

- 26eb247: Revelação em salto de scroll: um elemento que passa do viewport para cima dele sem nunca intersectar (link com âncora, posição de scroll restaurada, tecla End ou toque rápido) ficava invisível para sempre. O IntersectionObserver não entrega entrada nesse salto, então o `motion.js` passou a revelar também o que já passou: na primeira entrada, quando ela chega com o retângulo acima da tela, e por uma varredura passiva de scroll/resize (no máximo uma por quadro), que também cobre a página aberta já rolada.
- 26eb247: Revisão dos pacotes de UI:
  
  - `@tupik/ui`: `data-open` não chama `showModal()` num `<dialog>` que já está aberto (lançava `InvalidStateError`).
  - `@tupik/ui-charts`: o valor do ponto focado pelo teclado é anunciado numa região `aria-live` (o tooltip visual segue `aria-hidden`).
  - `@tupik/ui-motion`: `destroy()` cancela os quadros dos contadores (mostrando o valor final) e remove as cópias do marquee; cópias de `<svg>` ficam `inert` como as de HTML.
