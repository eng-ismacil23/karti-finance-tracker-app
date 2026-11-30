import React from 'react';
import { View, Text, TextInput, StyleSheet, type TextInputProps, type ViewStyle } from 'react-native';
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
  ...props
}: InputProps) {
  return (
    <View style={containerStyle}>
      <View style={styles.well}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.row}>
          {leftIcon ? <View style={styles.left}>{leftIcon}</View> : null}
          <TextInput
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, style]}
            accessibilityLabel={label}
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
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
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
    fontSize: 15,
    color: colors.textPrimary,
    paddingVertical: 2,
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
