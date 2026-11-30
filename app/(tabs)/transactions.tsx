import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  RefreshControl,
  Platform,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useI18n } from '../../src/i18n';
import { useUiStore } from '../../src/lib/ui-store';
import { fmtDate, money, moneyCompact, todayISO, toNum } from '../../src/lib/format';
import { errText } from '../../src/lib/net';
import {
  useDashboardData,
  type TransactionRow,
  type UnifiedItem,
} from '../../src/hooks/useTransactions';
import { colors, fonts, radius } from '../../src/theme';
import {
  Button,
  Card,
  DashboardSkeleton,
  Icon,
  Segmented,
} from '../../src/components/ui';
import { CashflowChart, type ChartGranularity } from '../../src/components/CashflowChart';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { ErrorState } from '../../src/components/ErrorState';
import { TransactionSheet } from '../../src/components/TransactionSheet';
import { ConfirmSheet } from '../../src/components/ConfirmSheet';

type TypeFilter = 'all' | 'income' | 'expense' | 'saving';
type SortMode = 'newest' | 'highest';

function isWithinGranularity(dateStr: string, g: ChartGranularity, now = new Date()): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return false;

  if (g === 'daily') {
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    return d >= start && d <= end;
  }
  if (g === 'weekly') {
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 41, 0, 0, 0, 0);
    return d >= start && d <= end;
  }
  if (g === 'monthly') {
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);
    return d >= start;
  }
  // yearly: last 4 years
  return d.getFullYear() >= now.getFullYear() - 3;
}

export default function TransactionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const { balanceHidden } = useUiStore();

  const [granularity, setGranularity] = useState<ChartGranularity>('daily');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [search, setSearch] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRow | null>(null);
  const [toDelete, setToDelete] = useState<UnifiedItem | null>(null);

  const {
    isLoading,
    isRefetching,
    error,
    refetch,
    allItems,
    goals,
    saveTransaction,
    deleteItem,
    deleting,
  } = useDashboardData('year');

  const periodItems = useMemo(
    () => allItems.filter((it) => isWithinGranularity(it.date, granularity)),
    [allItems, granularity],
  );

  const stats = useMemo(() => {
    let inc = 0;
    let exp = 0;
    let sav = 0;
    for (const it of periodItems) {
      if (it.type === 'income') inc += toNum(it.amount);
      else if (it.type === 'expense') exp += toNum(it.amount);
      else if (it.type === 'saving') sav += toNum(it.amount);
      else if (it.type === 'saving_out') sav -= toNum(it.amount);
    }
    return { inc, exp, sav, net: inc - exp };
  }, [periodItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = periodItems.filter((it) => {
      if (typeFilter === 'income' && it.type !== 'income') return false;
      if (typeFilter === 'expense' && it.type !== 'expense') return false;
      if (typeFilter === 'saving' && it.type !== 'saving' && it.type !== 'saving_out') return false;
      if (q && !it.title.toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortMode === 'highest') {
      list = [...list].sort((a, b) => b.amount - a.amount);
    }
    return list;
  }, [periodItems, typeFilter, search, sortMode]);

  const today = todayISO();
  const yesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  }, []);

  const grouped = useMemo(() => {
    if (sortMode === 'highest') {
      return [{ date: 'all', label: t('tx.sort.highest'), items: filtered }];
    }
    const groups: { date: string; label: string; items: UnifiedItem[] }[] = [];
    const map = new Map<string, UnifiedItem[]>();
    for (const it of filtered) {
      const arr = map.get(it.date) ?? [];
      arr.push(it);
      map.set(it.date, arr);
    }
    for (const [date, items] of map.entries()) {
      const label =
        date === today
          ? t('dash.today')
          : date === yesterday
            ? t('dash.yesterday')
            : fmtDate(date, lang);
      groups.push({ date, label, items });
    }
    return groups;
  }, [filtered, sortMode, today, yesterday, lang, t]);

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
          <Text style={styles.title}>{t('tx.page.title')}</Text>
          <Button
            label={t('add.btn')}
            variant="lime"
            size="md"
            leftIcon={<Icon name="plus" size={16} color={colors.onAccent} />}
            onPress={() => {
              setEditingTx(null);
              setSheetOpen(true);
            }}
          />
        </View>

        {/* Timeframe Selector: Daily / Weekly / Monthly / Yearly */}
        <Segmented
          options={[
            { value: 'daily' as const, label: t('tx.period.daily') },
            { value: 'weekly' as const, label: t('tx.period.weekly') },
            { value: 'monthly' as const, label: t('tx.period.monthly') },
            { value: 'yearly' as const, label: t('tx.period.yearly') },
          ]}
          value={granularity}
          onChange={setGranularity}
          onCanvas
        />

        {isLoading ? (
          <DashboardSkeleton />
        ) : error ? (
          <ErrorState message={errText(error, t)} onRetry={() => void refetch()} />
        ) : (
          <>
            {/* Real-Data Cashflow Graph */}
            <CashflowChart items={allItems} granularity={granularity} />

            {/* Summary Strip */}
            <View style={styles.summaryRow}>
              <Card style={styles.summaryCard}>
                <Text style={styles.summaryLabel} numberOfLines={1}>
                  {t('form.income')}
                </Text>
                <Text style={[styles.summaryVal, { color: colors.textPrimary }]} numberOfLines={1}>
                  {balanceHidden ? '$••' : moneyCompact(stats.inc)}
                </Text>
              </Card>
              <Card style={styles.summaryCard}>
                <Text style={styles.summaryLabel} numberOfLines={1}>
                  {t('form.expense')}
                </Text>
                <Text style={[styles.summaryVal, { color: colors.expense }]} numberOfLines={1}>
                  {balanceHidden ? '$••' : moneyCompact(stats.exp)}
                </Text>
              </Card>
              <Card style={styles.summaryCard}>
                <Text style={styles.summaryLabel} numberOfLines={1}>
                  {t('tx.chart.net')}
                </Text>
                <Text
                  style={[
                    styles.summaryVal,
                    { color: stats.net >= 0 ? colors.textPrimary : colors.expense },
                  ]}
                  numberOfLines={1}
                >
                  {balanceHidden ? '$••' : moneyCompact(stats.net)}
                </Text>
              </Card>
            </View>

            {/* Search & Sort Row */}
            <View style={styles.controlsRow}>
              <View style={styles.searchBox}>
                <Icon name="search" size={16} color={colors.textSecondary} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={t('tx.search.ph')}
                  placeholderTextColor={colors.textSecondary}
                  style={styles.searchInput}
                  accessibilityLabel={t('c.search')}
                />
              </View>
              <Pressable
                onPress={() => setSortMode((s) => (s === 'newest' ? 'highest' : 'newest'))}
                style={styles.sortBtn}
              >
                <Text style={styles.sortBtnText}>
                  {sortMode === 'newest' ? t('tx.sort.newest') : t('tx.sort.highest')}
                </Text>
              </Pressable>
            </View>

            {/* Type Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterPills}
            >
              {(
                [
                  { key: 'all', label: t('tx.filter.all') },
                  { key: 'income', label: t('tx.filter.income') },
                  { key: 'expense', label: t('tx.filter.expense') },
                  { key: 'saving', label: t('tx.filter.saving') },
                ] as const
              ).map((f) => {
                const active = typeFilter === f.key;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => setTypeFilter(f.key)}
                    style={[
                      styles.filterPill,
                      active ? styles.filterPillActive : styles.filterPillIdle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        active ? styles.filterPillTextActive : styles.filterPillTextIdle,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* List */}
            {filtered.length === 0 ? (
              <Card style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Icon name="receipt" size={24} color={colors.textSecondary} />
                </View>
                <Text style={styles.emptyTitle}>{t('tx.empty.title')}</Text>
                <Text style={styles.emptyText}>{t('tx.empty.text')}</Text>
              </Card>
            ) : (
              grouped.map((g) => (
                <View key={g.date} style={styles.group}>
                  <View style={styles.groupHeader}>
                    <Text style={styles.groupLabel}>{g.label}</Text>
                    <Text style={styles.groupCount}>
                      {g.items.length} {t('tx.count')}
                    </Text>
                  </View>
                  <Card style={styles.listCard}>
                    {g.items.map((item, idx) => {
                      const isInc = item.type === 'income';
                      const isExp = item.type === 'expense';
                      const isSav = item.type === 'saving' || item.type === 'saving_out';
                      const iconBg = isInc
                        ? colors.primary
                        : isExp
                          ? colors.expenseSoft
                          : colors.accent;
                      const iconName = isInc
                        ? 'down-left'
                        : isExp
                          ? 'up-right'
                          : 'piggy';
                      const iconColor = isInc
                        ? colors.accent
                        : isExp
                          ? colors.expense
                          : colors.textPrimary;
                      const sign = isInc || item.type === 'saving_out' ? '+' : '-';

                      return (
                        <React.Fragment key={`${item.kind}-${item.id}`}>
                          {idx > 0 ? <View style={styles.divider} /> : null}
                          <Pressable
                            onPress={() => {
                              if (item.kind === 'tx' && item.rawTx) {
                                setEditingTx(item.rawTx);
                                setSheetOpen(true);
                              } else if (item.rawEntry) {
                                router.push(`/(tabs)/savings/${item.rawEntry.goal_id}`);
                              }
                            }}
                            style={({ pressed }) => [
                              styles.txRow,
                              { opacity: pressed ? 0.75 : 1 },
                            ]}
                          >
                            <View style={[styles.txIcon, { backgroundColor: iconBg }]}>
                              <Icon name={iconName} size={18} color={iconColor} />
                            </View>
                            <View style={styles.txBody}>
                              <Text style={styles.txTitle} numberOfLines={1}>
                                {item.title}
                              </Text>
                              <Text style={styles.txDate}>
                                {fmtDate(item.date, lang)}
                                {isSav ? ` • ${t('tx.saving')}` : ''}
                                {item.pending ? ` • ${t('offline.pending')}` : ''}
                              </Text>
                            </View>
                            <Text
                              style={[
                                styles.txAmt,
                                {
                                  color: isExp
                                    ? colors.expense
                                    : isInc
                                      ? colors.textPrimary
                                      : colors.saving,
                                },
                              ]}
                            >
                              {balanceHidden ? '$••' : `${sign}${money(item.amount)}`}
                            </Text>
                            <Pressable
                              onPress={() => setToDelete(item)}
                              accessibilityLabel={t('tx.delete')}
                              style={styles.delBtn}
                            >
                              <Icon name="trash" size={16} color={colors.textSecondary} />
                            </Pressable>
                          </Pressable>
                        </React.Fragment>
                      );
                    })}
                  </Card>
                </View>
              ))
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
        confirmLabel={t('del.confirm')}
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
    gap: 14,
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
    fontSize: 26,
    color: colors.textPrimary,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    padding: 12,
  },
  summaryLabel: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.textSecondary,
  },
  summaryVal: {
    marginTop: 4,
    fontFamily: fonts.display,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  sortBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortBtnText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.textPrimary,
  },
  filterPills: {
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: colors.primary,
  },
  filterPillIdle: {
    backgroundColor: colors.surfaceCard,
  },
  filterPillText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
  },
  filterPillTextActive: {
    color: colors.onPrimary,
  },
  filterPillTextIdle: {
    color: colors.textSecondary,
  },
  emptyCard: {
    padding: 28,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.textPrimary,
  },
  emptyText: {
    marginTop: 6,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  group: {
    gap: 8,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  groupLabel: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.textSecondary,
  },
  groupCount: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.textSecondary,
  },
  listCard: {
    paddingVertical: 4,
    paddingHorizontal: 14,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  txRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  txBody: {
    flex: 1,
    minWidth: 0,
  },
  txTitle: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    color: colors.textPrimary,
  },
  txDate: {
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
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
