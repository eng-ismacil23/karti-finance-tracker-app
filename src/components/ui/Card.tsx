import React from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import { colors, radius } from '../../theme';

interface CardProps {
  children: React.ReactNode;
  variant?: 'surface' | 'ink' | 'lime' | 'hero';
  style?: ViewStyle;
}

export function Card({ children, variant = 'surface', style }: CardProps) {
  const bg =
    variant === 'ink' || variant === 'hero'
      ? colors.primary
      : variant === 'lime'
        ? colors.accent
        : colors.surfaceCard;

  const r = variant === 'hero' ? radius.hero : radius.card;

  return <View style={[styles.base, { backgroundColor: bg, borderRadius: r }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    padding: 16,
  },
});
