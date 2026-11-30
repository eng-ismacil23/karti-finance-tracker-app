import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { isNetworkError } from '../../src/lib/net';
import { colors, fonts, radius } from '../../src/theme';
import { Logo, Input, Button, Icon, Card } from '../../src/components/ui';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const { t, authError } = useI18n();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  const handleRegister = async () => {
    setError(null);
    if (!fullName.trim() || !email.trim() || !password) {
      setError(t('err.required'));
      return;
    }
    if (password.length < 8) {
      setError(t('err.pwshort'));
      return;
    }
    if (password !== confirm) {
      setError(t('err.pwmismatch'));
      return;
    }

    setBusy(true);
    try {
      const { error: err, needsConfirm: confirmNeeded } = await signUp(
        email,
        password,
        fullName,
      );
      if (err) {
        setError(isNetworkError(err) ? t('err.offline') : authError(err));
        return;
      }
      if (confirmNeeded) {
        setNeedsConfirm(true);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brand}>
            <Logo size={52} />
            <Text style={styles.wordmark}>karti</Text>
          </View>

          <Card variant="hero" style={styles.card}>
            {needsConfirm ? (
              <View style={styles.confirmBox}>
                <View style={styles.confirmIcon}>
                  <Icon name="mail" size={28} color={colors.textPrimary} />
                </View>
                <Text style={styles.title}>{t('auth.confirm.title')}</Text>
                <Text style={styles.confirmText}>{t('auth.confirm.text')}</Text>
                <Button
                  label={t('auth.confirm.back')}
                  onPress={() => router.replace('/(auth)/login')}
                  style={styles.submitBtn}
                />
              </View>
            ) : (
              <>
                <Text style={styles.title}>{t('reg.title')}</Text>
                <Text style={styles.subtitle}>{t('reg.subtitle')}</Text>

                {error ? (
                  <View style={styles.alert}>
                    <Text style={styles.alertText}>{error}</Text>
                  </View>
                ) : null}

                <Input
                  label={t('reg.name')}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder={t('reg.name.ph')}
                  leftIcon={<Icon name="user" size={18} color={colors.textSecondary} />}
                  containerStyle={styles.gapTop}
                />

                <Input
                  label={t('f.email')}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder={t('f.email.ph')}
                  leftIcon={<Icon name="mail" size={18} color={colors.textSecondary} />}
                  containerStyle={styles.gap}
                />

                <Input
                  label={t('f.password')}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder={t('reg.pw.ph')}
                  leftIcon={<Icon name="lock" size={18} color={colors.textSecondary} />}
                  containerStyle={styles.gap}
                />

                <Input
                  label={t('reg.pw.confirm')}
                  value={confirm}
                  onChangeText={setConfirm}
                  secureTextEntry
                  placeholder={t('reg.pw.ph')}
                  leftIcon={<Icon name="lock" size={18} color={colors.textSecondary} />}
                  containerStyle={styles.gap}
                />

                <Button
                  label={busy ? t('reg.busy') : t('reg.submit')}
                  loading={busy}
                  onPress={handleRegister}
                  rightCircle={<Icon name="chevron" size={20} color={colors.textPrimary} />}
                  style={styles.submitBtn}
                />
              </>
            )}
          </Card>

          <Text style={styles.footerText}>
            {t('reg.have')}{' '}
            <Link href="/(auth)/login" style={styles.footerLink}>
              {t('reg.login')}
            </Link>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 32,
    paddingBottom: 32,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  brand: {
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.textPrimary,
  },
  card: {
    backgroundColor: colors.surfaceCard,
    marginTop: 28,
    padding: 20,
    borderRadius: radius.hero,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.textPrimary,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: fonts.sans,
    fontSize: 14,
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
  gapTop: {
    marginTop: 20,
  },
  gap: {
    marginTop: 12,
  },
  submitBtn: {
    marginTop: 22,
    width: '100%',
  },
  confirmBox: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  confirmIcon: {
    width: 56,
    height: 56,
    borderRadius: 9999,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  confirmText: {
    marginTop: 8,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  footerText: {
    marginTop: 20,
    textAlign: 'center',
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.textSecondary,
  },
  footerLink: {
    fontFamily: fonts.sansSemi,
    color: colors.textPrimary,
    textDecorationLine: 'underline',
  },
});
