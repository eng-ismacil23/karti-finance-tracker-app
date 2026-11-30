import React, { useState } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../../src/i18n';
import { fmtDate, initials } from '../../../src/lib/format';
import { errText } from '../../../src/lib/net';
import { useAdminUsers, type ProfileRow } from '../../../src/hooks/useAdmin';
import { colors, fonts, radius } from '../../../src/theme';
import { Avatar, Button, Card, Icon, Skeleton } from '../../../src/components/ui';
import { AdminSubNav } from '../../../src/components/AdminSubNav';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { ErrorState } from '../../../src/components/ErrorState';
import { ConfirmSheet } from '../../../src/components/ConfirmSheet';

export default function AdminRecycleBinScreen() {
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const { users, isLoading, isRefetching, error, refetch, restoreUser, purgeUser } =
    useAdminUsers(true);

  const [toPurge, setToPurge] = useState<ProfileRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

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
          <Text style={styles.title}>{t('rb.title')}</Text>
          <Text style={styles.sub}>{t('rb.sub')}</Text>
        </View>

        <AdminSubNav active="recycle-bin" />

        {actionErr ? <ErrorState message={actionErr} onRetry={() => setActionErr(null)} /> : null}

        {isLoading ? (
          <View style={styles.skelWrap}>
            <Skeleton height={120} borderRadius={radius.card} />
          </View>
        ) : error ? (
          <ErrorState message={errText(error, t)} onRetry={() => void refetch()} />
        ) : users.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{t('rb.empty.title')}</Text>
            <Text style={styles.emptyText}>{t('rb.empty.text')}</Text>
          </Card>
        ) : (
          users.map((u) => (
            <Card key={u.id} style={styles.userCard}>
              <View style={styles.userTop}>
                <Avatar text={initials(u.full_name, u.email)} size={48} variant="ink" />
                <View style={styles.userInfo}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {u.full_name || '—'}
                  </Text>
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {u.email || '—'}
                  </Text>
                  <Text style={styles.delDate}>
                    {t('rb.when')}: {fmtDate(u.deleted_at, lang)}
                  </Text>
                </View>
              </View>

              <View style={styles.actions}>
                <Button
                  label={t('rb.restore')}
                  variant="ink"
                  size="md"
                  loading={busyId === u.id}
                  leftIcon={<Icon name="restore" size={16} color={colors.onPrimary} />}
                  onPress={async () => {
                    setBusyId(u.id);
                    setActionErr(null);
                    try {
                      await restoreUser(u.id);
                    } catch (e) {
                      setActionErr(errText(e, t));
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  style={styles.flex1}
                />
                <Button
                  label={t('rb.purge')}
                  variant="danger"
                  size="md"
                  leftIcon={<Icon name="trash" size={16} color={colors.expense} />}
                  onPress={() => setToPurge(u)}
                  style={styles.flex1}
                />
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      <ConfirmSheet
        visible={!!toPurge}
        title={t('rb.purge.title')}
        message={t('rb.purge.text')}
        confirmLabel={t('rb.purge.confirm')}
        busy={!!busyId}
        onClose={() => setToPurge(null)}
        onConfirm={async () => {
          if (!toPurge) return;
          setBusyId(toPurge.id);
          setActionErr(null);
          try {
            await purgeUser(toPurge.id);
            setToPurge(null);
          } catch (e) {
            setActionErr(errText(e, t));
            setToPurge(null);
          } finally {
            setBusyId(null);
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
  skelWrap: {
    gap: 12,
  },
  emptyCard: {
    padding: 20,
    gap: 6,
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
  userCard: {
    padding: 16,
    gap: 14,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    fontFamily: fonts.sansSemi,
    fontSize: 15,
    color: colors.textPrimary,
  },
  userEmail: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  delDate: {
    marginTop: 4,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
});
