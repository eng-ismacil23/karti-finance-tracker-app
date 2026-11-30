import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useOnline } from '../lib/net';
import { useI18n } from '../i18n';
import { colors, fonts, radius } from '../theme';
import { Icon } from './ui/Icon';

export function OfflineBanner() {
  const online = useOnline();
  const { t } = useI18n();

  if (online) return null;

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Icon name="wifi-off" size={16} color={colors.accent} />
      <Text style={styles.text} numberOfLines={2}>
        {t('net.banner')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.primary,
    borderRadius: radius.field,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  text: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.onPrimary,
  },
});
