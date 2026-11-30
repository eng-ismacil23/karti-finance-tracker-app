import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useI18n } from '../../../src/i18n';
import { moneyCompact } from '../../../src/lib/format';
import { errText } from '../../../src/lib/net';
import { useSavings, type GoalWithStats } from '../../../src/hooks/useSavings';
import { colors, fonts, radius } from '../../../src/theme';
import {
  Button,
  Card,
  Icon,
  ProgressBar,
  ProgressPill,
  Skeleton,
} from '../../../src/components/ui';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { ErrorState } from '../../../src/components/ErrorState';
import { GoalSheet, EntrySheet } from '../../../src/components/SavingsSheets';

export default function SavingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();

  const {
    goals,
    totalSaved,
    totalTarget,
    overallPercent,
    isLoading,
    isRefetching,
    error,
    refetch,
    saveGoal,
    saveEntry,
  } = useSavings();

  const [goalSheetOpen, setGoalSheetOpen] = useState(false);
  const [entryModal, setEntryModal] = useState<{
    goal: GoalWithStats;
    type: 'deposit' | 'withdraw';
  } | null>(null);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 96 + Math.max(insets.bottom, 10) },
        ]}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
        }
        showsVerticalScrollIndicator={false}
      >
        <OfflineBanner />

        <View style={styles.header}>
          <Text style={styles.title}>{t('sv.title')}</Text>
          <Button
            label={t('sv.add')}
            variant="ink"
            size="md"
            leftIcon={<Icon name="plus" size={16} color={colors.onPrimary} />}
            onPress={() => setGoalSheetOpen(true)}
          />
        </View>

        {isLoading ? (
          <View style={styles.skelWrap}>
            <Skeleton height={160} borderRadius={radius.hero} />
            <Skeleton height={180} borderRadius={radius.card} />
          </View>
        ) : error && goals.length === 0 ? (
          <ErrorState message={errText(error, t)} onRetry={() => void refetch()} />
        ) : (
          <>
            <Card variant="hero" style={styles.summaryCard}>
              <View style={styles.pillsRow}>
                <View style={styles.pillDark}>
                  <Text style={styles.pillDarkText}>
                    {t('sv.total')} {moneyCompact(totalSaved)}
                  </Text>
                </View>
                <View style={styles.pillSoft}>
                  <Text style={styles.pillSoftText}>
                    {t('sv.target')} {moneyCompact(totalTarget)}
                  </Text>
                </View>
              </View>

              <View style={styles.pctRow}>
                <Text style={styles.pctBig}>{overallPercent}%</Text>
                <Text style={styles.pctSub}>{t('sv.progress')}</Text>
              </View>

              <View style={styles.pillBarWrap}>
                <ProgressPill percent={overallPercent} variant="onLight" />
              </View>
            </Card>

            {goals.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>{t('sv.empty.title')}</Text>
                <Text style={styles.emptyText}>{t('sv.empty.text')}</Text>
                <Button
                  label={t('sv.add')}
                  variant="lime"
                  size="md"
                  leftIcon={<Icon name="plus" size={16} color={colors.textPrimary} />}
                  onPress={() => setGoalSheetOpen(true)}
                  style={styles.emptyBtn}
                />
              </Card>
            ) : (
              goals.map((g) => (
                <Card key={g.id} style={styles.goalCard}>
                  <Pressable
                    onPress={() => router.push(`/(tabs)/savings/${g.id}`)}
                    style={styles.goalTop}
                  >
                    <View style={styles.goalIcon}>
                      <Icon name="target" size={22} color={colors.textPrimary} />
                    </View>
                    <View style={styles.goalMeta}>
                      <Text style={styles.goalName} numberOfLines={1}>
                        {g.name}
                      </Text>
                      <Text style={styles.goalNums}>
                        {moneyCompact(g.saved)} / {moneyCompact(g.target)}
                      </Text>
                    </View>
                    <Text style={styles.goalPct}>{g.percent}%</Text>
                  </Pressable>

                  <View style={styles.barRow}>
                    <ProgressBar percent={g.percent} reached={g.reached} />
                  </View>

                  <View style={styles.statusRow}>
                    {g.reached ? (
                      <View style={styles.reachedBadge}>
                        <Icon name="check" size={14} color={colors.textPrimary} />
                        <Text style={styles.reachedText}>{t('sv.reached')}</Text>
                      </View>
                    ) : (
                      <Text style={styles.leftText}>
                        {moneyCompact(g.remaining)} {t('sv.left')}
                      </Text>
                    )}
                  </View>

                  <View style={styles.actionsRow}>
                    <Button
                      label={t('sv.deposit')}
                      variant="ink"
                      size="md"
                      leftIcon={<Icon name="plus" size={16} color={colors.onPrimary} />}
                      onPress={() => setEntryModal({ goal: g, type: 'deposit' })}
                      style={styles.flex1}
                    />
                    <Button
                      label={t('sv.withdraw')}
                      variant="soft"
                      size="md"
                      leftIcon={<Icon name="minus" size={16} color={colors.textPrimary} />}
                      onPress={() => setEntryModal({ goal: g, type: 'withdraw' })}
                      style={styles.flex1}
                    />
                    <Pressable
                      onPress={() => router.push(`/(tabs)/savings/${g.id}`)}
                      accessibilityLabel={t('sv.history')}
                      style={styles.histBtn}
                    >
                      <Icon name="clock" size={18} color={colors.textPrimary} />
                    </Pressable>
                  </View>
                </Card>
              ))
            )}
          </>
        )}
      </ScrollView>

      <GoalSheet
        visible={goalSheetOpen}
        onClose={() => setGoalSheetOpen(false)}
        onSave={saveGoal}
      />

      {entryModal ? (
        <EntrySheet
          visible={!!entryModal}
          onClose={() => setEntryModal(null)}
          goalId={entryModal.goal.id}
          goalSaved={entryModal.goal.saved}
          initialType={entryModal.type}
          onSave={saveEntry}
        />
      ) : null}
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
    paddingTop: 12,
    gap: 16,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.textPrimary,
  },
  skelWrap: {
    gap: 16,
  },
  summaryCard: {
    backgroundColor: colors.surfaceCard,
    padding: 20,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  pillDark: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    height: 36,
    justifyContent: 'center',
  },
  pillDarkText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.onPrimary,
    fontVariant: ['tabular-nums'],
  },
  pillSoft: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    height: 36,
    justifyContent: 'center',
  },
  pillSoftText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  pctRow: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  pctBig: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 42,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  pctSub: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
    paddingBottom: 4,
  },
  pillBarWrap: {
    marginTop: 12,
    height: 36,
  },
  emptyCard: {
    padding: 20,
    gap: 8,
    alignItems: 'flex-start',
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.textPrimary,
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  emptyBtn: {
    marginTop: 6,
  },
  goalCard: {
    padding: 16,
  },
  goalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
  },
  goalIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.inset,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalMeta: {
    flex: 1,
    minWidth: 0,
  },
  goalName: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.textPrimary,
  },
  goalNums: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  goalPct: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  barRow: {
    marginTop: 16,
    height: 10,
  },
  statusRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  leftText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  reachedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    height: 30,
    borderRadius: radius.pill,
  },
  reachedText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.textPrimary,
  },
  actionsRow: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  histBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
