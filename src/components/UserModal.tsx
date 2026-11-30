import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Sheet, Input, Segmented, Button } from './ui';
import { colors, fonts } from '../theme';
import { useI18n } from '../i18n';
import { errText } from '../lib/net';
import type { ProfileRow } from '../hooks/useAdmin';

interface UserModalProps {
  visible: boolean;
  onClose: () => void;
  editing?: ProfileRow | null;
  onCreate: (p: { email: string; password: string; full_name: string; role: 'user' | 'admin' }) => Promise<unknown>;
  onUpdate: (p: {
    user_id: string;
    full_name?: string;
    email?: string;
    role?: 'user' | 'admin';
    password?: string;
  }) => Promise<unknown>;
}

export function UserModal({ visible, onClose, editing, onCreate, onUpdate }: UserModalProps) {
  const { t } = useI18n();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editing) {
      setFullName(editing.full_name ?? '');
      setEmail(editing.email ?? '');
      setRole(editing.role === 'admin' ? 'admin' : 'user');
      setPassword('');
    } else {
      setFullName('');
      setEmail('');
      setRole('user');
      setPassword('');
    }
  }, [visible, editing]);

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim()) {
      setError(t('err.required'));
      return;
    }
    if (!editing && password.length < 8) {
      setError(t('err.pwshort'));
      return;
    }
    if (editing && password && password.length < 8) {
      setError(t('err.pwshort'));
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await onUpdate({
          user_id: editing.id,
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          role,
          password: password || undefined,
        });
      } else {
        await onCreate({
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
        });
      }
      onClose();
    } catch (e) {
      setError(errText(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>{editing ? t('us.edit.title') : t('us.create.title')}</Text>
      <Text style={styles.sub}>{t('us.form.sub')}</Text>

      <Input
        label={t('reg.name')}
        value={fullName}
        onChangeText={setFullName}
        placeholder={t('reg.name.ph')}
        containerStyle={styles.gap}
      />
      <Input
        label={t('f.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder={t('f.email.ph')}
        containerStyle={styles.gap}
      />
      <Input
        label={editing ? t('us.pw.new') : t('f.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder={editing ? t('us.pw.keep') : t('reg.pw.ph')}
        containerStyle={styles.gap}
      />

      <Text style={styles.roleLabel}>{t('c.role')}</Text>
      <Segmented
        options={[
          { value: 'user' as const, label: t('us.role.user') },
          { value: 'admin' as const, label: t('us.role.admin') },
        ]}
        value={role}
        onChange={setRole}
        onCanvas
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.actions}>
        <Button label={t('form.cancel')} variant="soft" onPress={onClose} style={styles.cancel} />
        <Button
          label={busy ? t('c.saving') : t('c.save')}
          variant="ink"
          loading={busy}
          onPress={handleSubmit}
          style={styles.save}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
  },
  sub: {
    marginTop: 4,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  gap: {
    marginTop: 12,
  },
  roleLabel: {
    marginTop: 14,
    marginBottom: 8,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  error: {
    marginTop: 12,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.expense,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 22,
  },
  cancel: {
    paddingHorizontal: 22,
  },
  save: {
    flex: 1,
  },
});
