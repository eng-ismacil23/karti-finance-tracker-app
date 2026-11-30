import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { colors, fonts, radius } from '../../src/theme';
import { Button, Card, Icon, Input } from '../../src/components/ui';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { resetPassword } = useAuth();
  const { t, authError } = useI18n();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async () => {
    setError(null);
    if (!email.trim()) {
      setError(t('err.required'));
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await resetPassword(email);
      if (err) setError(authError(err));
      else setSent(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Button
          label={t('c.back')}
          variant="soft"
          size="md"
          leftIcon={<Icon name="back" size={16} color={colors.textPrimary} />}
          onPress={() => router.back()}
          style={styles.backBtn}
        />

        <Card variant="hero" style={styles.card}>
          <Text style={styles.title}>{t('auth.reset.title')}</Text>
          <Text style={styles.sub}>{sent ? t('auth.reset.sent') : t('auth.reset.sub')}</Text>

          {error ? (
            <View style={styles.alert}>
              <Text style={styles.alertText}>{error}</Text>
            </View>
          ) : null}

          {!sent ? (
            <>
              <Input
                label={t('f.email')}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder={t('f.email.ph')}
                leftIcon={<Icon name="mail" size={18} color={colors.textSecondary} />}
                containerStyle={styles.field}
              />
              <Button
                label={t('auth.reset.send')}
                loading={busy}
                onPress={handleSend}
                style={styles.btn}
              />
            </>
          ) : (
            <Button
              label={t('auth.confirm.back')}
              onPress={() => router.replace('/(auth)/login')}
              style={styles.btn}
            />
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 20,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    alignSelf: 'flex-start',
  },
  card: {
    backgroundColor: colors.surfaceCard,
    marginTop: 20,
    padding: 20,
    borderRadius: radius.hero,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.textPrimary,
  },
  sub: {
    marginTop: 6,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  alert: {
    marginTop: 14,
    backgroundColor: colors.expenseSoft,
    borderRadius: radius.inset,
    padding: 12,
  },
  alertText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.expense,
  },
  field: {
    marginTop: 20,
  },
  btn: {
    marginTop: 20,
  },
});
