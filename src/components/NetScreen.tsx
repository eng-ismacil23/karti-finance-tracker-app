import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';
import { colors, fonts } from '../theme';
import { Button, Card, Icon } from './ui';

export function NetScreen() {
  const { retry, signOut } = useAuth();
  const { t } = useI18n();
  const [retrying, setRetrying] = useState(false);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await retry();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Card variant="hero" style={styles.card}>
          <View style={styles.iconWrap}>
            <Icon name="wifi-off" size={28} color={colors.accent} />
          </View>
          <Text style={styles.title}>{t('net.title')}</Text>
          <Text style={styles.text}>{t('net.text')}</Text>
          <Button
            label={retrying ? t('net.retrying') : t('net.retry')}
            variant="lime"
            loading={retrying}
            onPress={handleRetry}
            style={styles.btn}
          />
          <Button
            label={t('nav.logout')}
            variant="soft"
            size="md"
            onPress={() => void signOut(true)}
            style={styles.logoutBtn}
          />
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    padding: 24,
    alignItems: 'center',
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 9999,
    backgroundColor: colors.inkLine,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.onPrimary,
    textAlign: 'center',
  },
  text: {
    marginTop: 8,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textOnDarkMuted,
    textAlign: 'center',
  },
  btn: {
    width: '100%',
    marginTop: 24,
  },
  logoutBtn: {
    width: '100%',
    marginTop: 10,
  },
});
