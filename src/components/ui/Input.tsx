import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  type TextInputProps,
  type ViewStyle,
  Platform,
} from 'react-native';
import { colors, fonts, radius } from '../../theme';

interface InputProps extends TextInputProps {
  label: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  error?: string | null;
  containerStyle?: ViewStyle;
}

export function Input({
  label,
  leftIcon,
  rightElement,
  error,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={containerStyle}>
      <View
        style={[
          styles.well,
          focused && styles.wellFocused,
          !!error && styles.wellError,
        ]}
      >
        <Text style={[styles.label, focused && styles.labelFocused]}>{label}</Text>
        <View style={styles.row}>
          {leftIcon ? <View style={styles.left}>{leftIcon}</View> : null}
          <TextInput
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, style]}
            accessibilityLabel={label}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            {...props}
          />
          {rightElement ? <View style={styles.right}>{rightElement}</View> : null}
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  well: {
    borderRadius: radius.field,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 60,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  wellFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceCard,
  },
  wellError: {
    borderColor: colors.expense,
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  labelFocused: {
    color: colors.primary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  left: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.sansSemi,
    fontSize: 16,
    color: colors.textPrimary,
    paddingVertical: 2,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  right: {
    marginRight: -6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  error: {
    marginTop: 4,
    marginLeft: 4,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.expense,
  },
});
