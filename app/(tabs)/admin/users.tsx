import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../src/lib/auth';
import { useI18n } from '../../../src/i18n';
import { fmtDate, initials } from '../../../src/lib/format';
import { errText } from '../../../src/lib/net';
import { useAdminUsers, type ProfileRow } from '../../../src/hooks/useAdmin';
import { colors, fonts, radius } from '../../../src/theme';
import { Avatar, Button, Card, Icon, Skeleton } from '../../../src/components/ui';
import { AdminSubNav } from '../../../src/components/AdminSubNav';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { ErrorState } from '../../../src/components/ErrorState';
import { UserModal } from '../../../src/components/UserModal';
import { ConfirmSheet } from '../../../src/components/ConfirmSheet';

export default function AdminUsersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t, lang } = useI18n();

  const {
    users,
    isLoading,
    isRefetching,
    error,
    refetch,
    createUser,
    updateUser,
    softDeleteUser,
  } = useAdminUsers(false);

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProfileRow | null>(null);
  const [toDelete, setToDelete] = useState<ProfileRow | null>(null);
  const [delBusy, setDelBusy] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.full_name ?? '').toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q),
    );
  }, [users, search]);

  const adminCount = useMemo(
    () => users.filter((u) => u.role === 'admin').length,
    [users],
  );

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
          <Text style={styles.title}>{t('us.title')}</Text>
          <Button
            label={t('us.add')}
            variant="ink"
            size="md"
            leftIcon={<Icon name="plus" size={16} color={colors.onPrimary} />}
            onPress={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          />
        </View>

        <AdminSubNav active="users" />

        {actionErr ? <ErrorState message={actionErr} onRetry={() => setActionErr(null)} /> : null}

        <View style={styles.statsRow}>
          <Card variant="ink" style={styles.statCard}>
            <Text style={styles.statLabelDark}>{t('us.total')}</Text>
            <Text style={styles.statValDark}>{users.length}</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>{t('us.admins')}</Text>
            <Text style={styles.statVal}>{adminCount}</Text>
          </Card>
        </View>

        <View style={styles.searchBox}>
          <Icon name="search" size={18} color={colors.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('us.search')}
            placeholderTextColor={colors.textSecondary}
            style={styles.searchInput}
            accessibilityLabel={t('c.search')}
          />
        </View>

        {isLoading ? (
          <View style={styles.skelWrap}>
            <Skeleton height={110} borderRadius={radius.card} />
            <Skeleton height={110} borderRadius={radius.card} />
          </View>
        ) : error ? (
          <ErrorState message={errText(error, t)} onRetry={() => void refetch()} />
        ) : filtered.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>{t('us.empty')}</Text>
          </Card>
        ) : (
          filtered.map((u) => {
            const isSelf = u.id === user?.id;
            const isAd = u.role === 'admin';
            return (
              <Card
                key={u.id}
                style={isAd ? { ...styles.userCard, ...styles.userCardAdmin } : styles.userCard}
              >
                <View style={styles.userTop}>
                  <Avatar
                    text={initials(u.full_name, u.email)}
                    imageUrl={u.avatar_url}
                    size={48}
                    variant={isAd ? 'lime' : 'ink'}
                  />
                  <View style={styles.userInfo}>
                    <View style={styles.nameRow}>
                      <Text style={styles.userName} numberOfLines={1}>
                        {u.full_name || '—'}{isSelf ? ` (${t('c.you')})` : ''}
                      </Text>
                      {isAd ? (
                        <View style={styles.adminBadge}>
                          <Icon name="shield" size={10} color={colors.onAccent} />
                          <Text style={styles.adminBadgeText}>Admin</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.userEmail} numberOfLines={1}>
                      {u.email || '—'}
                    </Text>
                  </View>
                </View>

                <View style={styles.userBottom}>
                  <View style={styles.metaRow}>
                    <View
                      style={[
                        styles.rolePill,
                        { backgroundColor: isAd ? colors.primary : colors.surfaceSubtle },
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleText,
                          { color: isAd ? colors.onPrimary : colors.textPrimary },
                        ]}
                      >
                        {u.role}
                      </Text>
                    </View>
                    <Text style={styles.dateText}>{fmtDate(u.created_at, lang)}</Text>
                  </View>

                  <View style={styles.iconActions}>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/(tabs)/admin/all-data',
                          params: { userId: u.id },
                        })
                      }
                      accessibilityLabel={t('us.data')}
                      style={styles.iconBtn}
                    >
                      <Icon name="folder" size={18} color={colors.textPrimary} />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setEditing(u);
                        setModalOpen(true);
                      }}
                      accessibilityLabel={t('tx.edit')}
                      style={styles.iconBtn}
                    >
                      <Icon name="edit" size={18} color={colors.textPrimary} />
                    </Pressable>
                    <Pressable
                      disabled={isSelf}
                      onPress={() => setToDelete(u)}
                      accessibilityLabel={t('tx.delete')}
                      style={[styles.iconBtn, isSelf && styles.disabledBtn]}
                    >
                      <Icon name="trash" size={18} color={colors.expense} />
                    </Pressable>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      <UserModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        onCreate={createUser}
        onUpdate={updateUser}
      />

      <ConfirmSheet
        visible={!!toDelete}
        title={t('us.del.title')}
        message={t('us.del.text')}
        confirmLabel={t('us.del.confirm')}
        busy={delBusy}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          setDelBusy(true);
          setActionErr(null);
          try {
            await softDeleteUser(toDelete.id);
            setToDelete(null);
          } catch (e) {
            setActionErr(errText(e, t));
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    padding: 16,
  },
  statLabelDark: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textOnDarkMuted,
  },
  statValDark: {
    marginTop: 4,
    fontFamily: fonts.display,
    fontSize: 32,
    color: colors.onPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  statVal: {
    marginTop: 4,
    fontFamily: fonts.display,
    fontSize: 32,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  searchBox: {
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.textPrimary,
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
  userCard: {
    padding: 16,
  },
  userCardAdmin: {
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.accent,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  adminBadgeText: {
    fontFamily: fonts.sansSemi,
    fontSize: 10,
    color: colors.onAccent,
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
  userBottom: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rolePill: {
    paddingHorizontal: 10,
    height: 24,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  roleText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11,
  },
  dateText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  iconActions: {
    flexDirection: 'row',
    gap: 2,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.3,
  },
});
