import React from 'react';
import {
  Pressable,
  Text,
  View,
  StyleSheet,
  ActivityIndicator,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { colors, fonts, radius } from '../../theme';

type Variant = 'ink' | 'soft' | 'lime' | 'danger';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'lg' | 'md';
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightCircle?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  variant = 'ink',
  size = 'lg',
  loading = false,
  disabled = false,
  leftIcon,
  rightCircle,
  style,
  textStyle,
  accessibilityLabel,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const height = size === 'lg' ? 56 : 44;

  const bg =
    variant === 'ink'
      ? colors.primary
      : variant === 'lime'
        ? colors.accent
        : variant === 'danger'
          ? colors.expenseSoft
          : colors.surfaceSubtle;

  const fg =
    variant === 'ink'
      ? colors.onPrimary
      : variant === 'danger'
        ? colors.expense
        : colors.textPrimary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          backgroundColor: bg,
          opacity: isDisabled ? 0.4 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.98 : 1 }],
          justifyContent: rightCircle ? 'space-between' : 'center',
          paddingLeft: rightCircle ? 24 : 18,
          paddingRight: rightCircle ? 8 : 18,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          <View style={styles.row}>
            {leftIcon}
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                { color: fg, fontSize: size === 'lg' ? 15 : 13 },
                textStyle,
              ]}
            >
              {label}
            </Text>
          </View>
          {rightCircle ? <View style={styles.rightCircle}>{rightCircle}</View> : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  label: {
    fontFamily: fonts.sansSemi,
    fontWeight: '600',
  },
  rightCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
