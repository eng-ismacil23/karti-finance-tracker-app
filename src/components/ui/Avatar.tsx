import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { colors, fonts, radius } from '../../theme';

interface AvatarProps {
  text: string;
  imageUrl?: string | null;
  size?: number;
  variant?: 'ink' | 'lime';
  fontSize?: number;
}

export function Avatar({ text, imageUrl, size = 44, variant = 'ink', fontSize }: AvatarProps) {
  const bg = variant === 'lime' ? colors.accent : colors.primary;
  const fg = variant === 'lime' ? colors.textPrimary : colors.accent;
  const fs = fontSize ?? Math.round(size * 0.36);

  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={{
          width: size,
          height: size,
          borderRadius: radius.pill,
          backgroundColor: colors.surfaceSubtle,
          flexShrink: 0,
        }}
        contentFit="cover"
        transition={150}
      />
    );
  }

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: radius.pill,
          backgroundColor: bg,
        },
      ]}
    >
      <Text style={[styles.text, { color: fg, fontSize: fs }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  text: {
    fontFamily: fonts.display,
    fontWeight: '700',
  },
});
