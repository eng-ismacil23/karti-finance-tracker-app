import React from 'react';
import { View, Pressable, Text, StyleSheet, type ViewStyle } from 'react-native';
import { colors, fonts, radius } from '../../theme';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: (active: boolean) => React.ReactNode;
}

interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
  onCanvas?: boolean;
  style?: ViewStyle;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  onCanvas = false,
  style,
}: SegmentedProps<T>) {
  return (
    <View
      style={[
        styles.track,
        { backgroundColor: onCanvas ? colors.background : colors.surfaceCard },
        style,
      ]}
      accessibilityRole="tablist"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[
              styles.item,
              { backgroundColor: active ? colors.primary : 'transparent' },
            ]}
          >
            {opt.icon ? opt.icon(active) : null}
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                { color: active ? colors.onPrimary : colors.textPrimary },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radius.pill,
  },
  item: {
    flex: 1,
    height: 48,
    minHeight: 44,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  label: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    fontWeight: '600',
  },
});
