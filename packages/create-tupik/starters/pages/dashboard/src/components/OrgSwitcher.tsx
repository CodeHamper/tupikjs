import { WORKSPACES } from '../config.js';
import { Icon } from './Icon.js';

/** Workspace switcher: a native details menu, so it works before any script runs. */
export function OrgSwitcher() {
  const [current] = WORKSPACES;
  return (
    <details class="dropdown">
      <summary class="btn btn-ghost btn-block justify-between" aria-label={`Workspace: ${current.name}. Switch workspace`}>
        <span class="min-w-0 truncate">{current.name}</span>
        <Icon name="chevron-down" size="sm" />
      </summary>
      <div class="dropdown-menu" role="menu" aria-label="Workspaces">
        <p class="menu-label">Workspaces</p>
        {WORKSPACES.map((workspace) => (
          <a
            key={workspace.id}
            class="menu-item"
            role="menuitem"
            href="/"
            aria-current={workspace.id === current.id ? 'true' : undefined}
          >
            <Icon name="building" />
            {workspace.name}
            <span class="text-xs text-subtle ml-auto">{workspace.role}</span>
          </a>
        ))}
        <div class="menu-divider" />
        <a class="menu-item" role="menuitem" href="/settings">
          <Icon name="plus" />
          Create workspace
        </a>
      </div>
    </details>
  );
}
