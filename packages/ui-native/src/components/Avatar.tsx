import { useState } from 'react';
import type { ReactNode } from 'react';
import { Image, View } from 'react-native';
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import { makeStyles } from '../theme.js';
import { Text } from './Text.js';

export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  /** Name of the person or of the company: the accessible name, and the source of the initials. */
  name: string;
  /** Picture. The initials are shown without it, and when it does not load. */
  source?: ImageSourcePropType;
  /** Side of the circle: 32, 40 or 56 dp. */
  size?: AvatarSize;
  /** Hides it from assistive technology. Turn it on when the name is written next to it. */
  decorative?: boolean;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, radius }) => ({
  avatar: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
  },
  sm: { width: 32, height: 32 },
  md: { width: 40, height: 40 },
  lg: { width: 56, height: 56 },
  image: { width: '100%', height: '100%' },
  initials: { color: colors.primarySoftFg },
}));

/** First letter of the first and of the last word. A letter outside the basic plane counts as one. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends.map((word) => Array.from(word ?? '')[0] ?? '').join('').toUpperCase();
}

/** Picture of a person or of a company, or its initials. */
export function Avatar({ name, source, size = 'md', decorative = false, style }: AvatarProps): ReactNode {
  const styles = useStyles();
  // The picture that failed, so another one is tried. The app often writes `{ uri }` inline: the address is what counts.
  const [failed, setFailed] = useState<string>();
  const key = JSON.stringify(source);
  return (
    <View
      {...(decorative ? { 'aria-hidden': true } : { accessible: true, role: 'img' as const, 'aria-label': name })}
      style={[styles.avatar, styles[size], style]}
    >
      {source === undefined || failed === key ? (
        // Decoration inside a circle of a fixed size: the accessible name says it in full.
        <Text
          aria-hidden
          allowFontScaling={false}
          variant={size === 'lg' ? 'title' : size === 'md' ? 'small' : 'caption'}
          weight="semibold"
          style={styles.initials}
        >
          {initialsOf(name)}
        </Text>
      ) : (
        <Image source={source} accessible={false} onError={() => setFailed(key)} style={styles.image} />
      )}
    </View>
  );
}
