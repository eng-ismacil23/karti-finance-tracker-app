import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius } from '../../theme';

interface ProgressBarProps {
  percent: number;
  reached?: boolean;
}

export function ProgressBar({ percent, reached = false }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <View style={styles.track}>
      <View
        style={[
          styles.fill,
          {
            width: `${clamped}%`,
            backgroundColor: reached ? colors.accent : colors.primary,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.track,
    overflow: 'hidden',
    flex: 1,
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
