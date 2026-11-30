import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, fonts } from '../theme';
import { Button, Card, Icon } from './ui';
import { useI18n } from '../i18n';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const { t } = useI18n();

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.iconCircle}>
          <Icon name="info" size={20} color={colors.expense} />
        </View>
        <Text style={styles.msg}>{message}</Text>
      </View>
      {onRetry ? (
        <Button label={t('c.retry')} variant="soft" size="md" onPress={onRetry} style={styles.btn} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 9999,
    backgroundColor: colors.expenseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msg: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.textPrimary,
  },
  btn: {
    alignSelf: 'flex-start',
  },
});
