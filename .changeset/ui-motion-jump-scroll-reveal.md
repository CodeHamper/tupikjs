---
'@tupik/ui-motion': patch
---

Revelação em salto de scroll: um elemento que passa do viewport para cima dele sem nunca intersectar (link com âncora, posição de scroll restaurada, tecla End ou toque rápido) ficava invisível para sempre. O IntersectionObserver não entrega entrada nesse salto, então o `motion.js` passou a revelar também o que já passou: na primeira entrada, quando ela chega com o retângulo acima da tela, e por uma varredura passiva de scroll/resize (no máximo uma por quadro), que também cobre a página aberta já rolada.