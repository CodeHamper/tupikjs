import { Platform } from 'react-native';
import { createUpdates } from '@tupik/mobile';
import { UPDATES } from './config';

/**
 * Hook for over-the-air updates. It does nothing until `transport` (the update server), `verifier` (signature and
 * SHA-256) and `installer` (native side) are given, besides the address and the channel of the environment.
 */
export const updates = createUpdates({
  ...UPDATES,
  platform: Platform.OS === 'ios' ? 'ios' : 'android',
});
