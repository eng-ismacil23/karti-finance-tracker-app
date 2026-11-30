import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { Sheet, Input, Button, Segmented, Icon } from './ui';
import { DateField } from './DateField';
import { colors, fonts } from '../theme';
import { useI18n } from '../i18n';
import { todayISO } from '../lib/format';
import { errText } from '../lib/net';
import type { SavingsEntry, SavingsGoal } from '../hooks/useSavings';

interface GoalSheetProps {
  visible: boolean;
  onClose: () => void;
  editing?: SavingsGoal | null;
  onSave: (p: {
    id?: string;
    name: string;
    target_amount: number;
    target_date?: string | null;
  }) => Promise<unknown>;
}

export function GoalSheet({ visible, onClose, editing, onSave }: GoalSheetProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editing) {
      setName(editing.name);
      setTarget(String(editing.target_amount));
      setTargetDate(editing.target_date ?? '');
    } else {
      setName('');
      setTarget('');
      setTargetDate('');
    }
  }, [visible, editing]);

  const handleSubmit = async () => {
    setError(null);
    const amt = Number(target.replace(/,/g, '.'));
    if (!name.trim() || !Number.isFinite(amt) || amt <= 0) {
      setError(t('err.required'));
      return;
    }
    setBusy(true);
    try {
      await onSave({
        id: editing?.id,
        name: name.trim(),
        target_amount: Math.round(amt * 100) / 100,
        target_date: targetDate.trim() || null,
      });
      onClose();
    } catch (e) {
      setError(errText(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>{editing ? t('sv.goal.edit') : t('sv.goal.title')}</Text>
      <Text style={styles.sub}>{t('sv.goal.sub')}</Text>

      <Input
        label={t('sv.goal.name')}
        value={name}
        onChangeText={setName}
        placeholder={t('sv.goal.name.ph')}
        maxLength={100}
        containerStyle={styles.gap}
      />
      <Input
        label={t('sv.goal.target')}
        value={target}
        onChangeText={setTarget}
        keyboardType="decimal-pad"
        placeholder="5000"
        containerStyle={styles.gap}
      />
      <View style={styles.gap}>
        <DateField label={t('sv.goal.date')} value={targetDate} onChange={setTargetDate} />
      </View>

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

interface EntrySheetProps {
  visible: boolean;
  onClose: () => void;
  goalId: string;
  goalSaved: number;
  initialType?: 'deposit' | 'withdraw';
  editing?: SavingsEntry | null;
  onSave: (p: {
    id?: string;
    goal_id: string;
    type: 'deposit' | 'withdraw';
    amount: number;
    note?: string | null;
    occurred_on: string;
  }) => Promise<unknown>;
}

export function EntrySheet({
  visible,
  onClose,
  goalId,
  goalSaved,
  initialType = 'deposit',
  editing,
  onSave,
}: EntrySheetProps) {
  const { t } = useI18n();
  const [type, setType] = useState<'deposit' | 'withdraw'>(initialType);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editing) {
      setType(editing.type === 'withdraw' ? 'withdraw' : 'deposit');
      setAmount(String(editing.amount));
      setNote(editing.note ?? '');
      setDate(editing.occurred_on);
    } else {
      setType(initialType);
      setAmount('');
      setNote('');
      setDate(todayISO());
    }
  }, [visible, initialType, editing]);

  const handleSubmit = async () => {
    setError(null);
    const amt = Number(amount.replace(/,/g, '.'));
    if (!Number.isFinite(amt) || amt <= 0) {
      setError(t('err.required'));
      return;
    }
    const effectiveSaved = editing
      ? goalSaved - (editing.type === 'deposit' ? Number(editing.amount) : -Number(editing.amount))
      : goalSaved;
    if (type === 'withdraw' && amt > effectiveSaved) {
      setError(t('sv.err.insufficient'));
      return;
    }
    setBusy(true);
    try {
      await onSave({
        id: editing?.id,
        goal_id: goalId,
        type,
        amount: Math.round(amt * 100) / 100,
        note: note.trim() || null,
        occurred_on: date,
      });
      onClose();
    } catch (e) {
      setError(errText(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>
        {editing
          ? t('sv.entry.edit')
          : type === 'deposit'
            ? t('sv.entry.deposit')
            : t('sv.entry.withdraw')}
      </Text>

      <Segmented
        options={[
          {
            value: 'deposit' as const,
            label: t('sv.deposit'),
            icon: (a) => <Icon name="plus" size={16} color={a ? colors.onPrimary : colors.textPrimary} />,
          },
          {
            value: 'withdraw' as const,
            label: t('sv.withdraw'),
            icon: (a) => <Icon name="minus" size={16} color={a ? colors.onPrimary : colors.textPrimary} />,
          },
        ]}
        value={type}
        onChange={setType}
        onCanvas
        style={styles.gap}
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

      <Input
        label={t('sv.entry.note')}
        value={note}
        onChangeText={setNote}
        placeholder={t('sv.entry.note.ph')}
        maxLength={200}
        containerStyle={styles.gap}
      />

      <View style={styles.gap}>
        <DateField label={t('sv.date')} value={date} onChange={setDate} />
      </View>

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
    marginTop: 14,
  },
  amountWrap: {
    marginTop: 20,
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
