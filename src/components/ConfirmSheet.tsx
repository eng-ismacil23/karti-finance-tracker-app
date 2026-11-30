import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Button, Sheet } from './ui';
import { colors, fonts } from '../theme';
import { useI18n } from '../i18n';

interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel,
  busy = false,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  const { t } = useI18n();

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <View style={styles.actions}>
        <Button
          label={t('form.cancel')}
          variant="soft"
          onPress={onClose}
          disabled={busy}
          style={styles.cancel}
        />
        <Button
          label={busy ? t('del.busy') : (confirmLabel ?? t('del.confirm'))}
          variant="danger"
          loading={busy}
          onPress={onConfirm}
          style={styles.confirm}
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
  message: {
    marginTop: 8,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  cancel: {
    paddingHorizontal: 24,
  },
  confirm: {
    flex: 1,
  },
});
