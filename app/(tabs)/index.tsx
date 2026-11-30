import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { useUiStore } from '../../src/lib/ui-store';
import { fmtDate, initials, money, moneyCompact, type Period } from '../../src/lib/format';
import { errText } from '../../src/lib/net';
import { useDashboardData, type TransactionRow, type UnifiedItem } from '../../src/hooks/useTransactions';
import { colors, fonts, radius } from '../../src/theme';
import {
  Avatar,
  BarSticks,
  Button,
  Card,
  DashboardSkeleton,
  Icon,
  Logo,
  ProgressPill,
  TextTabs,
} from '../../src/components/ui';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { ErrorState } from '../../src/components/ErrorState';
import { TransactionSheet } from '../../src/components/TransactionSheet';
import { ConfirmSheet } from '../../src/components/ConfirmSheet';

export default function DashboardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ add?: string }>();
  const insets = useSafeAreaInsets();
  const { profile, user } = useAuth();
  const { t, lang } = useI18n();
  const { balanceHidden, toggleBalanceHidden } = useUiStore();

  const [period, setPeriod] = useState<Period>('month');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRow | null>(null);
  const [toDelete, setToDelete] = useState<UnifiedItem | null>(null);
  const [showAll, setShowAll] = useState(false);

  const {
    isLoading,
    isRefetching,
    error,
    refetch,
    income,
    expense,
    savings,
    balance,
    weeklyBars,
    items,
    goals,
    saveTransaction,
    deleteItem,
    deleting,
  } = useDashboardData(period);

  useEffect(() => {
    if (params.add === '1') {
      setEditingTx(null);
      setSheetOpen(true);
    }
  }, [params.add]);

  const displayName = profile?.full_name?.trim() || user?.email?.split('@')[0] || 'Karti';
  const avatarText = initials(profile?.full_name, user?.email ?? profile?.email);
  const avatarUrl: string | null =
    profile?.avatar_url ??
    ((user?.user_metadata as Record<string, unknown> | undefined)?.avatar_url as string | null | undefined) ??
    null;
  const expenseRatio = income > 0 ? Math.min(100, Math.round((expense / income) * 100)) : 0;
  const visibleItems = showAll ? items : items.slice(0, 8);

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

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Logo size={36} />
            <Text style={styles.brandText}>karti</Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => router.push('/(tabs)/profile')}
              accessibilityLabel={t('nav.profile')}
              style={styles.avatarBtn}
            >
              <Avatar text={avatarText} imageUrl={avatarUrl} size={44} variant="ink" />
            </Pressable>
          </View>
        </View>

        {/* Greeting */}
        <View style={styles.greet}>
          <Text style={styles.hello}>{t('dash.hello')}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {displayName}
          </Text>
        </View>

        {/* Period Tabs */}
        <TextTabs
          options={[
            { value: 'month' as const, label: t('dash.period.month') },
            { value: 'week' as const, label: t('dash.period.week') },
            { value: 'year' as const, label: t('dash.period.year') },
          ]}
          value={period}
          onChange={setPeriod}
        />

        {isLoading ? (
          <DashboardSkeleton />
        ) : error && items.length === 0 ? (
          <ErrorState message={errText(error, t)} onRetry={() => void refetch()} />
        ) : (
          <>
            {error ? (
              <ErrorState message={errText(error, t)} onRetry={() => void refetch()} />
            ) : null}

            {/* Hero Balance Card */}
            <Card variant="hero" style={styles.heroCard}>
              <View style={styles.heroTop}>
                <View style={styles.heroBalWrap}>
                  <Text style={styles.heroLabel}>{t('stat.balance')}</Text>
                  <View style={styles.balRow}>
                    <Text style={styles.heroBal} numberOfLines={1} adjustsFontSizeToFit>
                      {balanceHidden ? '$••••••' : money(balance)}
                    </Text>
                    <Pressable
                      onPress={toggleBalanceHidden}
                      accessibilityLabel="Toggle balance visibility"
                      style={styles.eyeBtn}
                    >
                      <Icon
                        name={balanceHidden ? 'eye-off' : 'eye'}
                        size={18}
                        color={colors.textOnDarkMuted}
                      />
                    </Pressable>
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    setEditingTx(null);
                    setSheetOpen(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('form.title')}
                  style={({ pressed }) => [
                    styles.addPill,
                    { opacity: pressed ? 0.9 : 1 },
                  ]}
                >
                  <Text style={styles.addPillText}>{t('add.btn')}</Text>
                  <Icon name="plus" size={16} color={colors.textPrimary} />
                </Pressable>
              </View>

              <View style={styles.progressRow}>
                <ProgressPill percent={expenseRatio} variant="onDark" />
                <Text style={styles.ratioText}>
                  {moneyCompact(expense)}{' '}
                  <Text style={styles.ratioMuted}>/ {moneyCompact(income)}</Text>
                </Text>
              </View>
              <Text style={styles.heroFoot}>{t('dash.planned')}</Text>
            </Card>

            {/* 2x2 Bento Grid */}
            <View style={styles.bentoGrid}>
              <Card style={styles.bentoTile}>
                <View style={[styles.tileIcon, { backgroundColor: colors.primary }]}>
                  <Icon name="down-left" size={16} color={colors.accent} />
                </View>
                <View>
                  <Text style={styles.tileLabel} numberOfLines={1}>
                    {t('stat.income')}
                  </Text>
                  <Text style={styles.tileValue} numberOfLines={1}>
                    {balanceHidden ? '$••••' : moneyCompact(income)}
                  </Text>
                </View>
              </Card>

              <Card style={styles.bentoTile}>
                <View style={[styles.tileIcon, { backgroundColor: colors.surfaceSubtle }]}>
                  <Icon name="up-right" size={16} color={colors.expense} />
                </View>
                <View>
                  <Text style={styles.tileLabel} numberOfLines={1}>
                    {t('stat.expense')}
                  </Text>
                  <Text style={styles.tileValue} numberOfLines={1}>
                    {balanceHidden ? '$••••' : moneyCompact(expense)}
                  </Text>
                </View>
              </Card>

              <Pressable
                onPress={() => router.push('/(tabs)/savings')}
                style={({ pressed }) => [
                  styles.bentoTile,
                  styles.limeTile,
                  { opacity: pressed ? 0.92 : 1 },
                ]}
              >
                <View style={[styles.tileIcon, { backgroundColor: colors.primary }]}>
                  <Icon name="target" size={16} color={colors.accent} />
                </View>
                <View>
                  <Text style={[styles.tileLabel, { color: colors.textPrimary }]} numberOfLines={1}>
                    {t('nav.savings')}
                  </Text>
                  <Text style={styles.tileValue} numberOfLines={1}>
                    {balanceHidden ? '$••••' : moneyCompact(savings)}
                  </Text>
                </View>
              </Pressable>

              <Card style={styles.bentoTile}>
                <Text style={styles.tileLabel} numberOfLines={1}>
                  {t('dash.thisweek')}
                </Text>
                <BarSticks values={weeklyBars} />
              </Card>
            </View>

            {/* Recent Transactions Header */}
            <View style={styles.secHeader}>
              <Text style={styles.secTitle}>{t('tx.title')}</Text>
              {items.length > 8 ? (
                <Pressable onPress={() => setShowAll((v) => !v)} style={styles.viewAllBtn}>
                  <Text style={styles.viewAllText}>
                    {showAll ? t('form.close') : t('dash.viewall')}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* Recent List */}
            {items.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>{t('tx.empty.title')}</Text>
                <Text style={styles.emptyText}>{t('tx.empty.text')}</Text>
                <Button
                  label={t('form.title')}
                  variant="lime"
                  size="md"
                  leftIcon={<Icon name="plus" size={16} color={colors.textPrimary} />}
                  onPress={() => {
                    setEditingTx(null);
                    setSheetOpen(true);
                  }}
                  style={styles.emptyBtn}
                />
              </Card>
            ) : (
              <View style={styles.list}>
                {visibleItems.map((item) => {
                  const iconName =
                    item.type === 'income'
                      ? 'down-left'
                      : item.type === 'expense'
                        ? 'up-right'
                        : 'target';
                  const amountColor =
                    item.type === 'income'
                      ? colors.income
                      : item.type === 'expense'
                        ? colors.expense
                        : colors.saving;
                  const typeLabel =
                    item.type === 'income'
                      ? t('form.income')
                      : item.type === 'expense'
                        ? t('form.expense')
                        : item.type === 'saving'
                          ? t('tx.saving')
                          : t('tx.saving.out');
                  const formattedAmt =
                    item.type === 'income'
                      ? money(item.amount, true)
                      : item.type === 'expense'
                        ? `-${money(item.amount)}`
                        : money(item.amount);

                  return (
                    <View key={`${item.kind}-${item.id}`} style={styles.txRow}>
                      <Pressable
                        onPress={() => {
                          if (item.kind === 'tx' && item.rawTx) {
                            setEditingTx(item.rawTx);
                            setSheetOpen(true);
                          }
                        }}
                        style={styles.txMain}
                      >
                        <View style={styles.txIcon}>
                          <Icon name={iconName} size={18} color={colors.textPrimary} />
                        </View>
                        <View style={styles.txInfo}>
                          <Text style={styles.txTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={styles.txMeta} numberOfLines={1}>
                            {fmtDate(item.date, lang)} · {typeLabel}
                          </Text>
                        </View>
                        <Text style={[styles.txAmt, { color: amountColor }]}>
                          {balanceHidden ? '$•••' : formattedAmt}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setToDelete(item)}
                        accessibilityLabel={t('tx.delete')}
                        style={styles.delBtn}
                      >
                        <Icon name="trash" size={16} color={colors.textSecondary} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <TransactionSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        editing={editingTx}
        goals={goals}
        onSave={saveTransaction}
        onCreateGoalPress={() => router.push('/(tabs)/savings')}
      />

      <ConfirmSheet
        visible={!!toDelete}
        title={t('del.title')}
        message={t('del.text')}
        busy={deleting}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteItem(toDelete);
          setToDelete(null);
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
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandText: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avatarBtn: {
    borderRadius: radius.pill,
  },
  greet: {
    gap: 2,
  },
  hello: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.textSecondary,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.textPrimary,
  },
  heroCard: {
    padding: 20,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroBalWrap: {
    flex: 1,
    minWidth: 0,
  },
  heroLabel: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textOnDarkMuted,
  },
  balRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroBal: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 40,
    color: colors.onPrimary,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  eyeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPill: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addPillText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.textPrimary,
  },
  progressRow: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ratioText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.onPrimary,
    fontVariant: ['tabular-nums'],
  },
  ratioMuted: {
    color: colors.textOnDarkMuted,
  },
  heroFoot: {
    marginTop: 8,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textOnDarkMuted,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  bentoTile: {
    width: '48%',
    flexGrow: 1,
    height: 116,
    padding: 16,
    borderRadius: radius.card,
    justifyContent: 'space-between',
  },
  limeTile: {
    backgroundColor: colors.accent,
  },
  tileIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  tileValue: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  secTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  viewAllBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  viewAllText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.textPrimary,
    textDecorationLine: 'underline',
  },
  emptyCard: {
    padding: 20,
    alignItems: 'flex-start',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.textPrimary,
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  emptyBtn: {
    marginTop: 6,
  },
  list: {
    gap: 10,
  },
  txRow: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.tile,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 6,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  txMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  txIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txInfo: {
    flex: 1,
    minWidth: 0,
  },
  txTitle: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    color: colors.textPrimary,
  },
  txMeta: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  txAmt: {
    fontFamily: fonts.display,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  delBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
