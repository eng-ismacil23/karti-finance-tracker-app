import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { initials } from '../../src/lib/format';
import { colors, fonts, radius } from '../../src/theme';
import { Avatar, Card, Icon, Segmented } from '../../src/components/ui';
import { OfflineBanner } from '../../src/components/OfflineBanner';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, user, isAdmin, signOut } = useAuth();
  const { t, lang, setLang } = useI18n();

  const fullName = profile?.full_name?.trim() || user?.email?.split('@')[0] || 'Karti';
  const email = profile?.email ?? user?.email ?? '—';
  const roleLabel = isAdmin ? t('us.role.admin') : t('us.role.user');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 96 + Math.max(insets.bottom, 10) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <OfflineBanner />

        <View style={styles.hero}>
          <Avatar
            text={initials(profile?.full_name, email)}
            size={96}
            variant="lime"
            fontSize={36}
          />
          <Text style={styles.name}>{fullName}</Text>
          <Text style={styles.email}>{email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{profile?.role ?? 'user'}</Text>
          </View>
        </View>

        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('c.name')}</Text>
            <Text style={styles.infoVal} numberOfLines={1}>
              {fullName}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('c.email')}</Text>
            <Text style={styles.infoVal} numberOfLines={1}>
              {email}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('c.role')}</Text>
            <Text style={styles.infoVal}>{roleLabel}</Text>
          </View>
        </Card>

        <Card style={styles.langCard}>
          <Text style={styles.langLabel}>{t('prof.lang')}</Text>
          <Segmented
            options={[
              { value: 'so' as const, label: 'Soomaali' },
              { value: 'en' as const, label: 'English' },
            ]}
            value={lang}
            onChange={setLang}
            onCanvas
          />
        </Card>

        <View style={styles.menuCard}>
          <View style={styles.menuRow}>
            <View style={styles.menuIcon}>
              <Icon name="info" size={20} color={colors.textPrimary} />
            </View>
            <Text style={styles.menuTitle}>{t('prof.about')}</Text>
            <Text style={styles.menuMeta}>v1.0.0</Text>
          </View>

          <View style={styles.divider} />

          <Pressable
            onPress={() => void signOut()}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.menuRow,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.menuIcon}>
              <Icon name="logout" size={20} color={colors.expense} />
            </View>
            <Text style={[styles.menuTitle, { color: colors.expense }]}>
              {t('nav.logout')}
            </Text>
          </Pressable>
        </View>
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
    paddingTop: 24,
    gap: 16,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  hero: {
    alignItems: 'center',
  },
  name: {
    marginTop: 14,
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.textPrimary,
  },
  email: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.textSecondary,
  },
  roleBadge: {
    marginTop: 10,
    paddingHorizontal: 14,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    justifyContent: 'center',
  },
  roleText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.onPrimary,
  },
  infoCard: {
    padding: 16,
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  infoLabel: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.textSecondary,
  },
  infoVal: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  langCard: {
    padding: 16,
  },
  langLabel: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 10,
  },
  menuCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  menuRow: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    flex: 1,
    fontFamily: fonts.sansSemi,
    fontSize: 15,
    color: colors.textPrimary,
  },
  menuMeta: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
});
