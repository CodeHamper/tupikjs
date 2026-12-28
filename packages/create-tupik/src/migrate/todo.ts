/** One checkbox of a playbook: the marker is searchable (`grep -n "TODO(migration)" MIGRATION.md`). */
export const todo = (text: string): string => `- [ ] TODO(migration): ${text}`;
