import React from 'react';
import { ScrollView, Pressable, Text, View, StyleSheet } from 'react-native';
import { colors, fonts } from '../../theme';

export interface TextTabOption<T extends string> {
  value: T;
  label: string;
}

interface TextTabsProps<T extends string> {
  options: TextTabOption<T>[];
  value: T;
  onChange: (v: T) => void;
}

export function TextTabs<T extends string>({ options, value, onChange }: TextTabsProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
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
            style={styles.tab}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: active ? colors.textPrimary : colors.textSecondary,
                  fontFamily: active ? fonts.sansBold : fonts.sans,
                },
              ]}
            >
              {opt.label}
            </Text>
            {active ? <View style={styles.indicator} /> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 24,
    paddingRight: 20,
  },
  tab: {
    height: 44,
    justifyContent: 'center',
    position: 'relative',
  },
  label: {
    fontSize: 15,
  },
  indicator: {
    position: 'absolute',
    left: 0,
    bottom: 4,
    width: 16,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
