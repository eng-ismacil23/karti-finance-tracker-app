import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius } from '../../theme';

interface BarSticksProps {
  values: number[]; // 7 values, oldest to newest (last is today)
}

export function BarSticks({ values }: BarSticksProps) {
  const padded = values.length === 7 ? values : Array(7).fill(0);
  const max = Math.max(...padded, 1);

  return (
    <View style={styles.row} accessibilityLabel="Weekly spending bars">
      {padded.map((v, idx) => {
        const isToday = idx === padded.length - 1;
        const height = v <= 0 ? 12 : Math.max(14, Math.round((v / max) * 52));
        return (
          <View
            key={idx}
            style={[
              styles.bar,
              {
                height,
                backgroundColor: isToday && v > 0 ? colors.primary : colors.track,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 56,
  },
  bar: {
    width: 7,
    borderRadius: radius.pill,
  },
});
