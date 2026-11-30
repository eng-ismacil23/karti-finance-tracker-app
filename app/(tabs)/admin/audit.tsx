import React, { useState } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../../src/i18n';
import { fmtTimeOrDate, initials } from '../../../src/lib/format';
import { errText } from '../../../src/lib/net';
import { useAuditLogs } from '../../../src/hooks/useAdmin';
import { colors, fonts, radius } from '../../../src/theme';
import { Avatar, Button, Card, Segmented, Skeleton } from '../../../src/components/ui';
import { AdminSubNav } from '../../../src/components/AdminSubNav';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { ErrorState } from '../../../src/components/ErrorState';

function summarizeJson(obj: unknown): string {
  if (!obj || typeof obj !== 'object') return '—';
  const rec = obj as Record<string, unknown>;
  const keys = Object.keys(rec).filter((k) => !['id', 'user_id', 'created_at'].includes(k));
  if (keys.length === 0) return '—';
  const first = keys[0];
  return `${first}: ${String(rec[first] ?? 'null')}`;
}

export default function AdminAuditScreen() {
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<'all' | 'update' | 'delete'>('all');

  const { data, isLoading, isRefetching, error, refetch } = useAuditLogs(page, filter);
  const rows = data?.rows ?? [];
  const hasMore = data?.hasMore ?? false;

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
          <Text style={styles.title}>{t('au.title')}</Text>
          <Text style={styles.sub}>{t('au.sub')}</Text>
        </View>

        <AdminSubNav active="audit" />

        <Segmented
          options={[
            { value: 'all' as const, label: t('au.filter.all') },
            { value: 'update' as const, label: t('au.filter.update') },
            { value: 'delete' as const, label: t('au.filter.delete') },
          ]}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPage(0);
          }}
        />

        {isLoading ? (
          <View style={styles.skelWrap}>
            <Skeleton height={130} borderRadius={radius.card} />
            <Skeleton height={130} borderRadius={radius.card} />
          </View>
        ) : error ? (
          <ErrorState message={errText(error, t)} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>{t('au.empty')}</Text>
          </Card>
        ) : (
          <>
            {rows.map((row) => {
              const actor = row.actor_email || t('au.system');
              const target = row.target_email || t(`au.t.${row.table_name}`);
              const actionLabel = t(`au.a.${row.action}`);
              return (
                <Card key={row.id} style={styles.auditCard}>
                  <View style={styles.auditTop}>
                    <Avatar
                      text={initials(row.actor_email)}
                      size={40}
                      variant="ink"
                      fontSize={13}
                    />
                    <View style={styles.auditInfo}>
                      <Text style={styles.actorText} numberOfLines={1}>
                        {actor}
                      </Text>
                      <Text style={styles.targetText} numberOfLines={1}>
                        {target}
                      </Text>
                    </View>
                    <View style={styles.rightMeta}>
                      <View style={styles.actionPill}>
                        <Text style={styles.actionText}>{actionLabel}</Text>
                      </View>
                      <Text style={styles.timeText}>{fmtTimeOrDate(row.created_at, lang)}</Text>
                    </View>
                  </View>

                  <View style={styles.diffGrid}>
                    <View style={styles.diffBox}>
                      <Text style={styles.diffLabel}>{t('au.before')}</Text>
                      <Text style={styles.diffVal} numberOfLines={1}>
                        {summarizeJson(row.old_data)}
                      </Text>
                    </View>
                    <View style={styles.diffBox}>
                      <Text style={styles.diffLabel}>{t('au.after')}</Text>
                      <Text style={styles.diffVal} numberOfLines={1}>
                        {summarizeJson(row.new_data)}
                      </Text>
                    </View>
                  </View>
                </Card>
              );
            })}

            {hasMore ? (
              <Button
                label={t('c.loadmore')}
                variant="soft"
                onPress={() => setPage((p) => p + 1)}
              />
            ) : null}
          </>
        )}
      </ScrollView>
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
  skelWrap: {
    gap: 12,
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
  auditCard: {
    padding: 16,
  },
  auditTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  auditInfo: {
    flex: 1,
    minWidth: 0,
  },
  actorText: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    color: colors.textPrimary,
  },
  targetText: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  rightMeta: {
    alignItems: 'flex-end',
  },
  actionPill: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    height: 24,
    justifyContent: 'center',
  },
  actionText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11,
    color: colors.textPrimary,
  },
  timeText: {
    marginTop: 4,
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.textSecondary,
  },
  diffGrid: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
  },
  diffBox: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.inset,
    padding: 10,
  },
  diffLabel: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.textSecondary,
  },
  diffVal: {
    marginTop: 2,
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.textPrimary,
  },
});
