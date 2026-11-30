import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { Sheet, Segmented, Input, Button, Icon } from './ui';
import { DateField } from './DateField';
import { colors, fonts, radius } from '../theme';
import { useI18n } from '../i18n';
import { todayISO } from '../lib/format';
import { errText } from '../lib/net';
import type { TransactionRow } from '../hooks/useTransactions';

interface TransactionSheetProps {
  visible: boolean;
  onClose: () => void;
  editing?: TransactionRow | null;
  goals: { id: string; name: string }[];
  onSave: (payload: {
    id?: string;
    mode: 'income' | 'expense' | 'saving';
    amount: number;
    description: string;
    occurred_on: string;
    goal_id?: string;
  }) => Promise<unknown>;
  onCreateGoalPress?: () => void;
}

export function TransactionSheet({
  visible,
  onClose,
  editing,
  goals,
  onSave,
  onCreateGoalPress,
}: TransactionSheetProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<'income' | 'expense' | 'saving'>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayISO());
  const [goalId, setGoalId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editing) {
      setMode(editing.type === 'income' ? 'income' : 'expense');
      setAmount(String(editing.amount));
      setDescription(editing.description);
      setDate(editing.occurred_on);
      setGoalId('');
    } else {
      setMode('income');
      setAmount('');
      setDescription('');
      setDate(todayISO());
      setGoalId(goals[0]?.id ?? '');
    }
  }, [visible, editing, goals]);

  const handleSubmit = async () => {
    setError(null);
    const num = Number(amount.replace(/,/g, '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError(t('err.required'));
      return;
    }
    if (mode !== 'saving' && !description.trim()) {
      setError(t('err.required'));
      return;
    }
    if (mode === 'saving' && !goalId) {
      setError(t('form.goal.none'));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError(t('err.required'));
      return;
    }

    setBusy(true);
    try {
      await onSave({
        id: editing?.id,
        mode,
        amount: Math.round(num * 100) / 100,
        description: description.trim(),
        occurred_on: date,
        goal_id: mode === 'saving' ? goalId : undefined,
      });
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      onClose();
    } catch (e) {
      setError(errText(e, t));
    } finally {
      setBusy(false);
    }
  };

  const segOptions = editing
    ? [
        {
          value: 'income' as const,
          label: t('form.income'),
          icon: (active: boolean) => (
            <Icon name="down-left" size={16} color={active ? colors.onPrimary : colors.textPrimary} />
          ),
        },
        {
          value: 'expense' as const,
          label: t('form.expense'),
          icon: (active: boolean) => (
            <Icon name="up-right" size={16} color={active ? colors.onPrimary : colors.textPrimary} />
          ),
        },
      ]
    : [
        {
          value: 'income' as const,
          label: t('form.income'),
          icon: (active: boolean) => (
            <Icon name="down-left" size={16} color={active ? colors.onPrimary : colors.textPrimary} />
          ),
        },
        {
          value: 'expense' as const,
          label: t('form.expense'),
          icon: (active: boolean) => (
            <Icon name="up-right" size={16} color={active ? colors.onPrimary : colors.textPrimary} />
          ),
        },
        {
          value: 'saving' as const,
          label: t('form.saving.type'),
          icon: (active: boolean) => (
            <Icon name="target" size={16} color={active ? colors.onPrimary : colors.textPrimary} />
          ),
        },
      ];

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>{editing ? t('form.edit.title') : t('form.title')}</Text>

      <Segmented
        options={segOptions}
        value={mode}
        onChange={setMode}
        onCanvas
        style={styles.seg}
      />

      <View style={styles.amountWrap}>
        <Text style={styles.amountLabel}>{t('form.amount')}</Text>
        <View style={styles.amountRow}>
          <Text style={styles.currency}>$</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.track}
            style={styles.amountInput}
            accessibilityLabel={t('form.amount')}
          />
        </View>
      </View>

      {mode === 'saving' ? (
        <View style={styles.goalSection}>
          <Text style={styles.goalLabel}>{t('form.goal')}</Text>
          {goals.length === 0 ? (
            <View style={styles.noGoalBox}>
              <Text style={styles.noGoalText}>{t('form.goal.none')}</Text>
              {onCreateGoalPress ? (
                <Button
                  label={t('form.goal.create')}
                  variant="lime"
                  size="md"
                  onPress={() => {
                    onClose();
                    onCreateGoalPress();
                  }}
                />
              ) : null}
            </View>
          ) : (
            <View style={styles.goalPills}>
              {goals.map((g) => {
                const active = g.id === goalId;
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => setGoalId(g.id)}
                    style={[
                      styles.goalPill,
                      { backgroundColor: active ? colors.primary : colors.background },
                    ]}
                  >
                    <Text
                      style={[
                        styles.goalPillText,
                        { color: active ? colors.onPrimary : colors.textPrimary },
                      ]}
                    >
                      {g.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      <Input
        label={mode === 'saving' ? t('sv.entry.note') : t('form.desc')}
        value={description}
        onChangeText={setDescription}
        placeholder={mode === 'saving' ? t('sv.entry.note.ph') : t('form.desc.ph')}
        maxLength={200}
        containerStyle={styles.fieldGap}
      />

      <View style={styles.fieldGap}>
        <DateField label={t('form.date')} value={date} onChange={setDate} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.actions}>
        <Button
          label={t('form.cancel')}
          variant="soft"
          onPress={onClose}
          disabled={busy}
          style={styles.cancelBtn}
        />
        <Button
          label={busy ? t('form.saving') : editing ? t('form.update') : t('form.save')}
          variant="ink"
          loading={busy}
          onPress={handleSubmit}
          style={styles.saveBtn}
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
  seg: {
    marginTop: 16,
  },
  amountWrap: {
    marginTop: 22,
    alignItems: 'center',
  },
  amountLabel: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  amountRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 4,
  },
  currency: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.textSecondary,
  },
  amountInput: {
    minWidth: 140,
    maxWidth: 260,
    textAlign: 'center',
    fontFamily: fonts.display,
    fontSize: 48,
    lineHeight: 54,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  goalSection: {
    marginTop: 16,
  },
  goalLabel: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  goalPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  goalPill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
    minHeight: 40,
    justifyContent: 'center',
  },
  goalPillText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
  },
  noGoalBox: {
    backgroundColor: colors.background,
    borderRadius: radius.field,
    padding: 12,
    gap: 10,
  },
  noGoalText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  fieldGap: {
    marginTop: 12,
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
  cancelBtn: {
    paddingHorizontal: 22,
  },
  saveBtn: {
    flex: 1,
  },
});
