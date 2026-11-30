import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useI18n } from '../../../src/i18n';
import { fmtDate, money } from '../../../src/lib/format';
import { errText } from '../../../src/lib/net';
import { useAdminAllData, type AllDataTab } from '../../../src/hooks/useAdmin';
import { colors, fonts, radius } from '../../../src/theme';
import { Card, Icon, Segmented, Skeleton } from '../../../src/components/ui';
import { AdminSubNav } from '../../../src/components/AdminSubNav';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { ErrorState } from '../../../src/components/ErrorState';
import { ConfirmSheet } from '../../../src/components/ConfirmSheet';

export default function AdminAllDataScreen() {
  const params = useLocalSearchParams<{ userId?: string }>();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();

  const [tab, setTab] = useState<AllDataTab>('transactions');
  const [userFilter, setUserFilter] = useState(params.userId ?? '');
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [delBusy, setDelBusy] = useState(false);

  useEffect(() => {
    if (params.userId) setUserFilter(params.userId);
  }, [params.userId]);

  const { profiles, rows, isLoading, error, refetch, deleteRow } = useAdminAllData(
    tab,
    userFilter,
  );

  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 96 + Math.max(insets.bottom, 10) },
        ]}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={() => void refetch()} />
        }
        showsVerticalScrollIndicator={false}
      >
        <OfflineBanner />

        <View style={styles.header}>
          <Text style={styles.title}>{t('ad.title')}</Text>
          <Text style={styles.sub}>{t('ad.sub')}</Text>
        </View>

        <AdminSubNav active="all-data" />

        <Segmented
          options={[
            { value: 'transactions' as const, label: t('ad.tab.tx') },
            { value: 'savings_goals' as const, label: t('ad.tab.goals') },
            { value: 'savings_entries' as const, label: t('ad.tab.entries') },
          ]}
          value={tab}
          onChange={setTab}
        />

        {/* User filter pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setUserFilter('')}
            style={[
              styles.filterPill,
              { backgroundColor: userFilter === '' ? colors.primary : colors.surfaceCard },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                { color: userFilter === '' ? colors.onPrimary : colors.textPrimary },
              ]}
            >
              {t('ad.all')}
            </Text>
          </Pressable>
          {profiles.map((p) => {
            const active = userFilter === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => setUserFilter(p.id)}
                style={[
                  styles.filterPill,
                  { backgroundColor: active ? colors.primary : colors.surfaceCard },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? colors.onPrimary : colors.textPrimary },
                  ]}
                >
                  {p.full_name || p.email || p.id.slice(0, 6)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {isLoading ? (
          <View style={styles.skelWrap}>
            <Skeleton height={80} borderRadius={radius.tile} />
            <Skeleton height={80} borderRadius={radius.tile} />
          </View>
        ) : error ? (
          <ErrorState message={errText(error, t)} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>{t('au.empty')}</Text>
          </Card>
        ) : (
          rows.map((r) => {
            const owner = profileMap.get(r.user_id);
            const ownerLabel = owner?.full_name || owner?.email || r.user_id.slice(0, 8);
            const title =
              'description' in r
                ? r.description
                : 'name' in r
                  ? r.name
                  : r.note || t('tx.saving');
            const amt =
              'amount' in r ? money(r.amount) : money(r.target_amount);
            const date =
              'occurred_on' in r ? fmtDate(r.occurred_on, lang) : fmtDate(r.created_at, lang);

            return (
              <View key={r.id} style={styles.rowCard}>
                <View style={styles.rowInfo}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {ownerLabel} · {date}
                  </Text>
                </View>
                <Text style={styles.rowAmt}>{amt}</Text>
                <Pressable
                  onPress={() => setToDelete(r.id)}
                  accessibilityLabel={t('tx.delete')}
                  style={styles.delBtn}
                >
                  <Icon name="trash" size={16} color={colors.expense} />
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>

      <ConfirmSheet
        visible={!!toDelete}
        title={t('del.title')}
        message={t('del.text')}
        busy={delBusy}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          setDelBusy(true);
          try {
            await deleteRow(toDelete);
            setToDelete(null);
          } finally {
            setDelBusy(false);
          }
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
    paddingTop: 4,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.textPrimary,
  },
  sub: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  filterText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
  },
  skelWrap: {
    gap: 10,
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.textSecondary,
  },
  rowCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.tile,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowInfo: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    color: colors.textPrimary,
  },
  rowMeta: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  rowAmt: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: colors.textPrimary,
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
