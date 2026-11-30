import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { isNetworkError } from '../../src/lib/net';
import { colors, fonts, radius } from '../../src/theme';
import { Logo, Input, Button, Segmented, Icon, Card } from '../../src/components/ui';
import { InstallPrompt } from '../../src/components/InstallPrompt';

export default function LoginScreen() {
  const { signIn, disabled } = useAuth();
  const { t, lang, setLang, authError } = useI18n();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError(t('err.required'));
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await signIn(email, password);
      if (err) {
        setError(isNetworkError(err) ? t('err.offline') : authError(err));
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
            <Logo size={64} />
            <Text style={styles.wordmark}>karti</Text>
          </View>

          <Card variant="hero" style={styles.card}>
            <Text style={styles.title}>{t('login.title')}</Text>
            <Text style={styles.subtitle}>{t('login.subtitle')}</Text>

            {disabled ? (
              <View style={styles.alert}>
                <Text style={styles.alertText}>{t('login.disabled')}</Text>
              </View>
            ) : null}

            {error ? (
              <View style={styles.alert}>
                <Text style={styles.alertText}>{error}</Text>
              </View>
            ) : null}

            <Input
              label={t('f.email')}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder={t('f.email.ph')}
              leftIcon={<Icon name="mail" size={18} color={colors.textSecondary} />}
              containerStyle={styles.emailField}
            />

            <Input
              label={t('f.password')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
              autoComplete="password"
              placeholder="••••••••"
              leftIcon={<Icon name="lock" size={18} color={colors.textSecondary} />}
              rightElement={
                <Pressable
                  onPress={() => setShowPw((v) => !v)}
                  accessibilityLabel={showPw ? 'Hide password' : 'Show password'}
                  style={styles.eyeBtn}
                >
                  <Icon
                    name={showPw ? 'eye-off' : 'eye'}
                    size={18}
                    color={colors.textSecondary}
                  />
                </Pressable>
              }
              containerStyle={styles.pwField}
            />

            <View style={styles.forgotRow}>
              <Link href="/(auth)/forgot-password" style={styles.forgotLink}>
                {t('auth.forgot')}
              </Link>
            </View>

            <Button
              label={busy ? t('login.busy') : t('login.submit')}
              loading={busy}
              onPress={handleLogin}
              rightCircle={<Icon name="chevron" size={20} color={colors.textPrimary} />}
              style={styles.submitBtn}
            />
          </Card>

          <Text style={styles.footerText}>
            {t('login.noaccount')}{' '}
            <Link href="/(auth)/register" style={styles.footerLink}>
              {t('login.register')}
            </Link>
          </Text>

          <View style={styles.langWrap}>
            <Segmented
              options={[
                { value: 'so' as const, label: 'SO' },
                { value: 'en' as const, label: 'EN' },
              ]}
              value={lang}
              onChange={setLang}
              style={styles.langSeg}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <InstallPrompt />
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
    paddingTop: 48,
    paddingBottom: 32,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  brand: {
    alignItems: 'center',
    gap: 12,
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  card: {
    backgroundColor: colors.surfaceCard,
    marginTop: 40,
    padding: 20,
    borderRadius: radius.hero,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 26,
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
  emailField: {
    marginTop: 22,
  },
  pwField: {
    marginTop: 12,
  },
  eyeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgotRow: {
    marginTop: 10,
    alignItems: 'flex-end',
  },
  forgotLink: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  submitBtn: {
    marginTop: 20,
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
  langWrap: {
    marginTop: 'auto',
    paddingTop: 28,
    alignItems: 'center',
  },
  langSeg: {
    width: 176,
  },
});
