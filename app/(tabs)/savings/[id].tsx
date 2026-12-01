import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useI18n } from '../../../src/i18n';
import { fmtDate, money, moneyCompact } from '../../../src/lib/format';
import { useSavings, type SavingsEntry } from '../../../src/hooks/useSavings';
import { colors, fonts, radius } from '../../../src/theme';
import { Button, Icon, Segmented, TickDial } from '../../../src/components/ui';
import { StickyHeader } from '../../../src/components/PageHeader';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { EntrySheet, GoalSheet } from '../../../src/components/SavingsSheets';
import { ConfirmSheet } from '../../../src/components/ConfirmSheet';

export default function GoalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();

  const {
    goals,
    saveGoal,
    deleteGoal,
    deletingGoal,
    saveEntry,
    deleteEntry,
    deletingEntry,
  } = useSavings();

  const goal = goals.find((g) => g.id === id);

  const [tab, setTab] = useState<'dial' | 'history'>('dial');
  const [entrySheet, setEntrySheet] = useState<{
    type: 'deposit' | 'withdraw';
    editing?: SavingsEntry | null;
  } | null>(null);
  const [editGoalOpen, setEditGoalOpen] = useState(false);
  const [confirmDelGoal, setConfirmDelGoal] = useState(false);
  const [confirmDelEntry, setConfirmDelEntry] = useState<SavingsEntry | null>(null);

  if (!goal) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <StickyHeader title={t('nav.savings')} />
        <View style={styles.center}>
          <Text style={styles.title}>{t('sv.empty.title')}</Text>
          <Button label={t('c.back')} variant="soft" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StickyHeader
        left={
          <View style={styles.topLeftRow}>
            <Pressable
              onPress={() => router.back()}
              accessibilityLabel={t('c.back')}
              style={styles.backBtn}
            >
              <Icon name="back" size={20} color={colors.textPrimary} />
            </Pressable>
            <View style={styles.topTitleWrap}>
              <Text style={styles.title} numberOfLines={1}>
                {goal.name}
              </Text>
              <Text style={styles.sub}>{t('sv.chip')}</Text>
            </View>
          </View>
        }
        rightExtra={
          <View style={styles.topActions}>
            <Pressable
              onPress={() => setEditGoalOpen(true)}
              accessibilityLabel={t('sv.goal.edit')}
              style={styles.iconBtn}
            >
              <Icon name="edit" size={18} color={colors.textPrimary} />
            </Pressable>
            <Pressable
              onPress={() => setConfirmDelGoal(true)}
              accessibilityLabel={t('tx.delete')}
              style={styles.iconBtn}
            >
              <Icon name="trash" size={18} color={colors.expense} />
            </Pressable>
          </View>
        }
      />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 96 + Math.max(insets.bottom, 10) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <OfflineBanner />

        <Segmented
          options={[
            { value: 'dial' as const, label: t('nav.savings') },
            { value: 'history' as const, label: t('sv.history') },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'dial' ? (
          <>
            <TickDial
              percent={goal.percent}
              topLabel={t('sv.saved')}
              centerTop={moneyCompact(goal.saved)}
              centerBottom={`${t('sv.of')} ${moneyCompact(goal.target)}`}
              minLabel="$0"
              maxLabel={moneyCompact(goal.target)}
            />

            <View style={styles.statsRow}>
              <View>
                <Text style={styles.statLabel}>{t('sv.remaining')}</Text>
                <Text style={styles.statBig}>{moneyCompact(goal.remaining)}</Text>
              </View>
              <View style={styles.statRight}>
                <Text style={styles.statLabel}>{t('sv.goal.date')}</Text>
                <Text style={styles.statDate}>
                  {goal.target_date ? fmtDate(goal.target_date, lang) : '—'}
                </Text>
              </View>
            </View>

            <View style={styles.actionRow}>
              <Pressable
                onPress={() => setTab('history')}
                style={styles.histTile}
              >
                <Icon name="clock" size={16} color={colors.textPrimary} />
                <Text style={styles.histTileText}>{t('sv.history')}</Text>
              </Pressable>
              <Pressable
                onPress={() => setEntrySheet({ type: 'withdraw' })}
                accessibilityLabel={t('sv.withdraw')}
                style={styles.squareBtn}
              >
                <Icon name="minus" size={20} color={colors.textPrimary} />
              </Pressable>
              <Pressable
                onPress={() => setEntrySheet({ type: 'deposit' })}
                accessibilityLabel={t('sv.deposit')}
                style={[styles.squareBtn, styles.limeSquare]}
              >
                <Icon name="plus" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>
          </>
        ) : null}

        {/* Entries list (latest 2 on dial tab, all on history tab) */}
        <View style={styles.entriesList}>
          {(tab === 'dial' ? goal.entries.slice(0, 2) : goal.entries).length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{t('sv.noentries')}</Text>
            </View>
          ) : (
            (tab === 'dial' ? goal.entries.slice(0, 2) : goal.entries).map((e) => {
              const isDep = e.type === 'deposit';
              return (
                <View key={e.id} style={styles.entryRow}>
                  <Pressable
                    onPress={() => setEntrySheet({ type: isDep ? 'deposit' : 'withdraw', editing: e })}
                    style={styles.entryMain}
                  >
                    <View
                      style={[
                        styles.entryIcon,
                        { backgroundColor: isDep ? colors.primary : colors.surfaceSubtle },
                      ]}
                    >
                      <Icon
                        name={isDep ? 'down-left' : 'up-right'}
                        size={16}
                        color={isDep ? colors.accent : colors.expense}
                      />
                    </View>
                    <View style={styles.entryInfo}>
                      <Text style={styles.entryTitle}>
                        {isDep ? t('sv.deposit.l') : t('sv.withdraw.l')}
                      </Text>
                      <Text style={styles.entryMeta} numberOfLines={1}>
                        {fmtDate(e.occurred_on, lang)}
                        {e.note ? ` · ${e.note}` : ''}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.entryAmt,
                        { color: isDep ? colors.textPrimary : colors.expense },
                      ]}
                    >
                      {isDep ? money(e.amount, true) : `-${money(e.amount)}`}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setConfirmDelEntry(e)}
                    accessibilityLabel={t('tx.delete')}
                    style={styles.delIconBtn}
                  >
                    <Icon name="trash" size={16} color={colors.textSecondary} />
                  </Pressable>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {entrySheet ? (
        <EntrySheet
          visible={!!entrySheet}
          onClose={() => setEntrySheet(null)}
          goalId={goal.id}
          goalSaved={goal.saved}
          initialType={entrySheet.type}
          editing={entrySheet.editing}
          onSave={saveEntry}
        />
      ) : null}

      <GoalSheet
        visible={editGoalOpen}
        onClose={() => setEditGoalOpen(false)}
        editing={goal}
        onSave={saveGoal}
      />

      <ConfirmSheet
        visible={confirmDelGoal}
        title={t('sv.del.goal')}
        message={t('sv.del.goal.text')}
        busy={deletingGoal}
        onClose={() => setConfirmDelGoal(false)}
        onConfirm={async () => {
          await deleteGoal(goal.id);
          setConfirmDelGoal(false);
          router.back();
        }}
      />

      <ConfirmSheet
        visible={!!confirmDelEntry}
        title={t('sv.del.entry')}
        message={t('del.text')}
        busy={deletingEntry}
        onClose={() => setConfirmDelEntry(null)}
        onConfirm={async () => {
          if (!confirmDelEntry) return;
          await deleteEntry(confirmDelEntry.id);
          setConfirmDelEntry(null);
        }}
      />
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
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 20,
  },
  scrollView: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 20,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  topLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.field,
    backgroundColor: colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  topActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitleWrap: {
    flex: 1,
    alignItems: 'flex-start',
    minWidth: 0,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
  },
  sub: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  statRight: {
    alignItems: 'flex-end',
  },
  statLabel: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  statBig: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statDate: {
    marginTop: 4,
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  histTile: {
    flex: 1,
    height: 56,
    borderRadius: radius.tile,
    backgroundColor: colors.surfaceCard,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  histTileText: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    color: colors.textPrimary,
  },
  squareBtn: {
    width: 56,
    height: 56,
    borderRadius: radius.tile,
    backgroundColor: colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limeSquare: {
    backgroundColor: colors.accent,
  },
  entriesList: {
    gap: 10,
  },
  emptyBox: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.tile,
    padding: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  entryRow: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.tile,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  entryMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  entryIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryInfo: {
    flex: 1,
    minWidth: 0,
  },
  entryTitle: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    color: colors.textPrimary,
  },
  entryMeta: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  entryAmt: {
    fontFamily: fonts.display,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  delIconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
