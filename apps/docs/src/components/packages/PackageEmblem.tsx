import { versionLabel } from '@site-data/packages';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface PackageEmblemProps {
  /** Nome no npm, mostrado na barra da janela. */
  readonly name: string;
  /** Ícone do pacote, no centro. */
  readonly icon: string;
  /** Ícones dos diferenciais, um por nó em volta do centro. */
  readonly parts: readonly string[];
}

const MAX_PARTS = 8;

/** Posição de cada nó numa elipse em volta do centro, em porcentagem do palco. */
function orbit(count: number): readonly { readonly x: number; readonly y: number }[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * 2 * Math.PI - Math.PI / 2 + Math.PI / count;
    return { x: Math.round((50 + 39 * Math.cos(angle)) * 100) / 100, y: Math.round((50 + 36 * Math.sin(angle)) * 100) / 100 };
  });
}

/**
 * Emblema decorativo do herói de um pacote: o ícone do pacote no centro, ligado aos ícones dos
 * próprios diferenciais. Tudo vem dos dados da landing; fica fora da árvore de acessibilidade.
 */
export function PackageEmblem({ name, icon, parts }: PackageEmblemProps) {
  const shown = parts.slice(0, MAX_PARTS);
  const nodes = orbit(shown.length);
  const version = versionLabel(name);
  return (
    <div class="pkg-emblem" aria-hidden="true">
      <div class="pkg-emblem__bar">
        <i />
        <i />
        <i />
        <span class="pkg-emblem__name">{name}</span>
        <span class="pkg-emblem__version">
          <T en={version.en} pt={version.pt} />
        </span>
      </div>
      <div class="pkg-emblem__stage">
        <svg class="pkg-emblem__links" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
          {nodes.map(({ x, y }, index) => (
            <line x1="50" y1="50" x2={x} y2={y} key={index} />
          ))}
        </svg>
        <span class="pkg-emblem__ring" />
        <span class="pkg-emblem__ring pkg-emblem__ring-outer" />
        {nodes.map(({ x, y }, index) => (
          <span class="pkg-emblem__node" style={`left: ${x}%; top: ${y}%`} key={index}>
            <Icon name={shown[index]!} class="icon icon-sm" />
          </span>
        ))}
        <span class="pkg-emblem__core">
          <Icon name={icon} class="icon" />
        </span>
      </div>
    </div>
  );
}
