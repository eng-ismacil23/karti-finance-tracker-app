import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius } from '../../theme';

interface ProgressPillProps {
  percent: number;
  variant?: 'onDark' | 'onLight';
}

export function ProgressPill({ percent, variant = 'onDark' }: ProgressPillProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const trackBg = variant === 'onDark' ? colors.inkLine : colors.surfaceSubtle;
  const fillBg = variant === 'onDark' ? colors.accent : colors.primary;
  const notchBg = variant === 'onDark' ? colors.primary : colors.accent;

  return (
    <View style={[styles.track, { backgroundColor: trackBg }]}>
      {clamped > 0 ? (
        <View
          style={[
            styles.fill,
            {
              width: `${Math.max(clamped, 10)}%`,
              backgroundColor: fillBg,
            },
          ]}
        >
          <View style={[styles.notch, { backgroundColor: notchBg }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 36,
    borderRadius: radius.pill,
    overflow: 'hidden',
    flex: 1,
    justifyContent: 'center',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 12,
  },
  notch: {
    width: 3,
    height: 16,
    borderRadius: radius.pill,
  },
});
