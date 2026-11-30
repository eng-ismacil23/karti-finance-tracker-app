import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, type ViewStyle } from 'react-native';
import { colors, radius } from '../../theme';

interface SkeletonProps {
  height?: number;
  width?: number | `${number}%`;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({
  height = 20,
  width = '100%',
  borderRadius = radius.tile,
  style,
}: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.85, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.base,
        { height, width, borderRadius, opacity },
        style,
      ]}
    />
  );
}

export function DashboardSkeleton() {
  return (
    <View style={styles.dashWrap}>
      <Skeleton height={180} borderRadius={radius.hero} />
      <View style={styles.grid}>
        <Skeleton height={116} borderRadius={radius.card} style={styles.half} />
        <Skeleton height={116} borderRadius={radius.card} style={styles.half} />
        <Skeleton height={116} borderRadius={radius.card} style={styles.half} />
        <Skeleton height={116} borderRadius={radius.card} style={styles.half} />
      </View>
      <Skeleton height={64} borderRadius={radius.tile} />
      <Skeleton height={64} borderRadius={radius.tile} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surfaceSubtle,
  },
  dashWrap: {
    gap: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  half: {
    width: '48%',
  },
});
