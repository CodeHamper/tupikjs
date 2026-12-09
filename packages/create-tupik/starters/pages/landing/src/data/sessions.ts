import type { IconName } from './icons.js';

export interface Session {
  readonly device: string;
  readonly detail: string;
  readonly icon: IconName;
  readonly current: boolean;
}

export const SESSIONS: readonly Session[] = [
  { device: 'Chrome on Linux', detail: 'This browser, active now', icon: 'laptop', current: true },
  { device: 'Android app', detail: 'Last seen two days ago', icon: 'smartphone', current: false },
];
