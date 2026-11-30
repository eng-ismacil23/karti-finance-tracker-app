import React from 'react';
import { Platform, View, Text, TextInput, StyleSheet } from 'react-native';
import { colors, fonts, radius } from '../theme';
import { Icon } from './ui/Icon';

interface DateFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

export function DateField({ label, value, onChange, placeholder = 'YYYY-MM-DD' }: DateFieldProps) {
  if (Platform.OS === 'web') {
    return (
      <View style={styles.well}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.row}>
          <input
            type="date"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={label}
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontFamily: 'Inter, system-ui, sans-serif',
              fontSize: 16,
              fontWeight: 600,
              color: colors.textPrimary,
              width: '100%',
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.well}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          style={styles.input}
          accessibilityLabel={label}
          maxLength={10}
        />
        <Icon name="calendar" size={18} color={colors.textSecondary} />
      </View>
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
    justifyContent: 'space-between',
    gap: 10,
  },
  input: {
    flex: 1,
    fontFamily: fonts.sansSemi,
    fontSize: 16,
    color: colors.textPrimary,
    paddingVertical: 2,
  },
});
