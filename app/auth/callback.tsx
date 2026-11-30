import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { colors, fonts, radius } from '../../src/theme';
import { Button, Card, Input, Icon } from '../../src/components/ui';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string; type?: string }>();
  const { updatePassword } = useAuth();
  const { t, authError } = useI18n();

  const [status, setStatus] = useState<'busy' | 'recovery' | 'error'>('busy');
  const [newPw, setNewPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const run = async () => {
      try {
        if (params.code) {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(String(params.code));
          if (exErr) {
            setStatus('error');
            return;
          }
        }
        if (params.type === 'recovery') {
          setStatus('recovery');
          return;
        }
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          router.replace('/(tabs)');
        } else {
          router.replace('/(auth)/login');
        }
      } catch {
        setStatus('error');
      }
    };
    void run();
  }, [params.code, params.type, router]);

  const handleUpdate = async () => {
    setError(null);
    if (newPw.length < 8) {
      setError(t('err.pwshort'));
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await updatePassword(newPw);
      if (err) setError(authError(err));
      else router.replace('/(tabs)');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        {status === 'busy' ? (
          <View style={styles.busyBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.busyText}>{t('auth.callback.busy')}</Text>
          </View>
        ) : null}

        {status === 'error' ? (
          <Card variant="hero" style={styles.card}>
            <Text style={styles.title}>{t('auth.callback.err')}</Text>
            <Button
              label={t('auth.confirm.back')}
              onPress={() => router.replace('/(auth)/login')}
              style={styles.btn}
            />
          </Card>
        ) : null}

        {status === 'recovery' ? (
          <Card variant="hero" style={styles.card}>
            <Text style={styles.title}>{t('auth.reset.title')}</Text>
            {error ? <Text style={styles.errText}>{error}</Text> : null}
            <Input
              label={t('auth.reset.newpw')}
              value={newPw}
              onChangeText={setNewPw}
              secureTextEntry
              leftIcon={<Icon name="lock" size={18} color={colors.textSecondary} />}
              containerStyle={styles.field}
            />
            <Button
              label={t('auth.reset.update')}
              loading={busy}
              onPress={handleUpdate}
              style={styles.btn}
            />
          </Card>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  busyBox: {
    alignItems: 'center',
    gap: 12,
  },
  busyText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surfaceCard,
    padding: 20,
    borderRadius: radius.hero,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
  },
  errText: {
    marginTop: 8,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.expense,
  },
  field: {
    marginTop: 16,
  },
  btn: {
    marginTop: 20,
  },
});
