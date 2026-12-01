import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { initials } from '../../src/lib/format';
import { colors, fonts, radius } from '../../src/theme';
import { Avatar, Button, Card, Icon, Logo, Segmented, Sheet } from '../../src/components/ui';
import { StickyHeader } from '../../src/components/PageHeader';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { isStandaloneMode } from '../../src/components/InstallPrompt';
import { supabase } from '../../src/lib/supabase';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, user, isAdmin, signOut, refreshProfile } = useAuth();
  const { t, lang, setLang } = useI18n();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [localAvatar, setLocalAvatar] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);

  const fullName = profile?.full_name?.trim() || user?.email?.split('@')[0] || 'Karti';
  const email = profile?.email ?? user?.email ?? '—';
  const roleLabel = isAdmin ? 'Admin' : 'User';
  const avatarUrl: string | null =
    localAvatar ??
    profile?.avatar_url ??
    ((user?.user_metadata as Record<string, unknown> | undefined)?.avatar_url as string | null | undefined) ??
    null;

  const compressToDataUrl = (uri: string, base64?: string | null): Promise<string> => {
    if (Platform.OS !== 'web') {
      return Promise.resolve(base64 ? `data:image/jpeg;base64,${base64}` : uri);
    }
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = uri;
    });
  };

  const handlePickPhoto = async () => {
    setAvatarError(null);
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('prof.photo.perm') || 'Permission needed', t('prof.photo.permText') || 'Allow photo access to upload a profile picture.');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const uid = user?.id;
    if (!uid) return;

    setAvatarLoading(true);
    try {
      const ext = asset.uri.split('.').pop()?.toLowerCase() ?? 'jpg';
      const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
      const fileName = `avatar_${uid}.${ext}`;
      const filePath = `avatars/${fileName}`;

      let finalUrl: string | null = null;

      try {
        if (Platform.OS === 'web') {
          const response = await fetch(asset.uri);
          const blob = await response.blob();
          const { error } = await supabase.storage
            .from('karti-avatars')
            .upload(filePath, blob, { upsert: true, contentType: mimeType });
          if (!error) {
            const { data: urlData } = supabase.storage
              .from('karti-avatars')
              .getPublicUrl(filePath);
            finalUrl = `${urlData.publicUrl}?t=${Date.now()}`;
          }
        } else {
          const { error } = await supabase.storage
            .from('karti-avatars')
            .upload(filePath, { uri: asset.uri, type: mimeType, name: fileName } as unknown as File, {
              upsert: true,
              contentType: mimeType,
            });
          if (!error) {
            const { data: urlData } = supabase.storage
              .from('karti-avatars')
              .getPublicUrl(filePath);
            finalUrl = `${urlData.publicUrl}?t=${Date.now()}`;
          }
        }
      } catch {
        // Storage bucket may not exist yet — fall back below
      }

      if (!finalUrl) {
        finalUrl = await compressToDataUrl(asset.uri, asset.base64);
      }

      setLocalAvatar(finalUrl);

      // Save to auth user_metadata (always available) AND profiles.avatar_url (if column exists)
      const { error: authErr } = await supabase.auth.updateUser({
        data: { avatar_url: finalUrl },
      });
      if (authErr) throw authErr;

      await supabase
        .from('profiles')
        .update({ avatar_url: finalUrl })
        .eq('id', uid)
        .then(() => {});

      await refreshProfile();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setAvatarError(msg);
    } finally {
      setAvatarLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StickyHeader
        title={t('nav.profile')}
        onProfilePress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
      />
      <ScrollView
        ref={scrollRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 96 + Math.max(insets.bottom, 10) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <OfflineBanner />

        <View style={styles.hero}>
          {/* Avatar with edit overlay */}
          <Pressable
            onPress={() => void handlePickPhoto()}
            accessibilityLabel={t('prof.photo.change') || 'Change photo'}
            style={styles.avatarWrap}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={styles.avatarImg}
                contentFit="cover"
                transition={200}
              />
            ) : (
              <Avatar
                text={initials(profile?.full_name, email)}
                size={96}
                variant={isAdmin ? 'lime' : 'ink'}
                fontSize={36}
              />
            )}

            {/* Edit overlay */}
            <View style={styles.avatarOverlay}>
              {avatarLoading ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Icon name="edit" size={16} color={colors.onPrimary} />
              )}
            </View>
          </Pressable>

          {avatarError ? (
            <Text style={styles.avatarErr}>{avatarError}</Text>
          ) : null}

          <Text style={styles.name}>{fullName}</Text>
          <Text style={styles.email}>{email}</Text>

          {/* Role badge — admin = lime, user = subtle */}
          <View
            style={[
              styles.roleBadge,
              isAdmin ? styles.roleBadgeAdmin : styles.roleBadgeUser,
            ]}
          >
            {isAdmin ? (
              <Icon name="shield" size={12} color={colors.onAccent} />
            ) : (
              <Icon name="person" size={12} color={colors.textPrimary} />
            )}
            <Text
              style={[
                styles.roleText,
                isAdmin ? styles.roleTextAdmin : styles.roleTextUser,
              ]}
            >
              {roleLabel}
            </Text>
          </View>
        </View>

        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('c.name')}</Text>
            <Text style={styles.infoVal} numberOfLines={1}>
              {fullName}
            </Text>
          </View>
          <View style={styles.separator} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('c.email')}</Text>
            <Text style={styles.infoVal} numberOfLines={1}>
              {email}
            </Text>
          </View>
          <View style={styles.separator} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('c.role')}</Text>
            <View
              style={[
                styles.inlineRole,
                isAdmin ? styles.inlineRoleAdmin : styles.inlineRoleUser,
              ]}
            >
              <Text
                style={[
                  styles.inlineRoleText,
                  isAdmin ? styles.inlineRoleTextAdmin : styles.inlineRoleTextUser,
                ]}
              >
                {roleLabel}
              </Text>
            </View>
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
          {Platform.OS === 'web' && !isStandaloneMode() ? (
            <>
              <Pressable
                onPress={() => {
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new Event('karti-open-install'));
                  }
                }}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.menuRow,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <View style={[styles.menuIcon, styles.menuIconLime]}>
                  <Icon name="download" size={20} color={colors.onAccent} />
                </View>
                <Text style={styles.menuTitle}>{t('prof.install')}</Text>
                <Icon name="chevron" size={18} color={colors.textSecondary} />
              </Pressable>
              <View style={styles.divider} />
            </>
          ) : null}

          <Pressable
            onPress={() => setAboutOpen(true)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.menuRow,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.menuIcon}>
              <Icon name="info" size={20} color={colors.textPrimary} />
            </View>
            <Text style={styles.menuTitle}>{t('prof.about')}</Text>
            <Text style={styles.menuMeta}>v1.0.0</Text>
            <Icon name="chevron" size={16} color={colors.textSecondary} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => void signOut()}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.menuRow,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={[styles.menuIcon, styles.menuIconDanger]}>
              <Icon name="logout" size={20} color={colors.expense} />
            </View>
            <Text style={[styles.menuTitle, { color: colors.expense }]}>
              {t('nav.logout')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <Sheet visible={aboutOpen} onClose={() => setAboutOpen(false)}>
        <View style={styles.aboutHeader}>
          <Logo size={48} />
          <View style={styles.aboutTitleWrap}>
            <Text style={styles.aboutTitle}>Karti</Text>
            <Text style={styles.aboutVersion}>Version 1.0.0</Text>
          </View>
        </View>
        <Text style={styles.aboutDesc}>{t('prof.about.desc')}</Text>
        <View style={styles.aboutList}>
          {(['prof.about.f1', 'prof.about.f2', 'prof.about.f3', 'prof.about.f4'] as const).map(
            (key) => (
              <View key={key} style={styles.aboutItem}>
                <View style={styles.aboutDot}>
                  <Icon name="check" size={12} color={colors.onAccent} />
                </View>
                <Text style={styles.aboutItemText}>{t(key)}</Text>
              </View>
            ),
          )}
        </View>
        <Button
          label={t('c.close')}
          variant="ink"
          onPress={() => setAboutOpen(false)}
          style={styles.aboutBtn}
        />
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 16,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  hero: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  avatarWrap: {
    position: 'relative',
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  avatarImg: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.surfaceSubtle,
  },
  avatarOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  avatarErr: {
    marginTop: 6,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: colors.expense,
    textAlign: 'center',
  },
  name: {
    marginTop: 14,
    fontFamily: 'SpaceGrotesk_600SemiBold',
    fontSize: 24,
    color: colors.textPrimary,
  },
  email: {
    marginTop: 2,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: colors.textSecondary,
  },
  // Admin = lime pill, User = subtle pill
  roleBadge: {
    marginTop: 10,
    paddingHorizontal: 14,
    height: 30,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  roleBadgeAdmin: {
    backgroundColor: colors.accent,
  },
  roleBadgeUser: {
    backgroundColor: colors.surfaceSubtle,
  },
  roleText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
  roleTextAdmin: {
    color: colors.onAccent,
  },
  roleTextUser: {
    color: colors.textSecondary,
  },
  infoCard: {
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
  separator: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: 8,
  },
  infoLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: colors.textSecondary,
  },
  infoVal: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  inlineRole: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
  },
  inlineRoleAdmin: {
    backgroundColor: colors.accent,
  },
  inlineRoleUser: {
    backgroundColor: colors.surfaceSubtle,
  },
  inlineRoleText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
  inlineRoleTextAdmin: {
    color: colors.onAccent,
  },
  inlineRoleTextUser: {
    color: colors.textSecondary,
  },
  langCard: {
    padding: 16,
  },
  langLabel: {
    fontFamily: 'Inter_400Regular',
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
    borderRadius: 99,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIconDanger: {
    backgroundColor: colors.expenseSoft,
  },
  menuIconLime: {
    backgroundColor: colors.accent,
  },
  menuTitle: {
    flex: 1,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    color: colors.textPrimary,
  },
  menuMeta: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: colors.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  aboutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  aboutTitleWrap: {
    flex: 1,
  },
  aboutTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
  },
  aboutVersion: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textSecondary,
  },
  aboutDesc: {
    marginTop: 14,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  aboutList: {
    marginTop: 16,
    backgroundColor: colors.background,
    borderRadius: radius.field,
    padding: 14,
    gap: 12,
  },
  aboutItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  aboutDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  aboutItemText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textPrimary,
  },
  aboutBtn: {
    marginTop: 20,
    width: '100%',
  },
});
