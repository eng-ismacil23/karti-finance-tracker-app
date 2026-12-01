import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';
import { initials } from '../lib/format';
import { colors, fonts, radius } from '../theme';
import { Avatar } from './ui/Avatar';

interface ProfileAvatarButtonProps {
  size?: number;
  onPress?: () => void;
}

/**
 * Reusable header avatar button showing the signed-in user's photo or initials.
 * Navigates to the Profile tab by default.
 */
export function ProfileAvatarButton({ size = 42, onPress }: ProfileAvatarButtonProps) {
  const router = useRouter();
  const { profile, user, isAdmin } = useAuth();
  const { t } = useI18n();

  const avatarText = initials(profile?.full_name, user?.email ?? profile?.email);
  const avatarUrl: string | null =
    profile?.avatar_url ??
    ((user?.user_metadata as Record<string, unknown> | undefined)?.avatar_url as
      | string
      | null
      | undefined) ??
    null;

  return (
    <Pressable
      onPress={onPress ?? (() => router.push('/(tabs)/profile'))}
      accessibilityRole="button"
      accessibilityLabel={t('nav.profile')}
      style={({ pressed }) => [styles.avatarBtn, { opacity: pressed ? 0.85 : 1 }]}
    >
      <Avatar
        text={avatarText}
        imageUrl={avatarUrl}
        size={size}
        variant={isAdmin ? 'lime' : 'ink'}
      />
    </Pressable>
  );
}

interface StickyHeaderProps {
  /** Custom left content (e.g. Logo + brand on Home, or Back button + title) */
  left?: React.ReactNode;
  /** Standard page title when `left` is omitted */
  title?: string;
  /** Optional subtitle below `title` */
  subtitle?: string;
  /** Extra action buttons placed just before the profile avatar icon */
  rightExtra?: React.ReactNode;
  /** Show profile avatar icon on the right (defaults to true) */
  showProfile?: boolean;
  /** Optional override when tapping the profile avatar icon */
  onProfilePress?: () => void;
}

/**
 * Fixed (non-scrolling) top header placed above <ScrollView> inside <SafeAreaView>.
 * Ensures the header and profile icon remain visible while scrolling on every page.
 */
export function StickyHeader({
  left,
  title,
  subtitle,
  rightExtra,
  showProfile = true,
  onProfilePress,
}: StickyHeaderProps) {
  return (
    <View style={styles.outer}>
      <View style={styles.inner}>
        <View style={styles.leftWrap}>
          {left ? (
            left
          ) : (
            <View style={styles.titleBlock}>
              {title ? (
                <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
                  {title}
                </Text>
              ) : null}
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          )}
        </View>
        <View style={styles.rightWrap}>
          {rightExtra}
          {showProfile ? <ProfileAvatarButton onPress={onProfilePress} /> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: '100%',
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    zIndex: 10,
  },
  inner: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  titleBlock: {
    minWidth: 0,
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 28,
    color: colors.textPrimary,
  },
  subtitle: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  rightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  avatarBtn: {
    borderRadius: radius.pill,
  },
});
