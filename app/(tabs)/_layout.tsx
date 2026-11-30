import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Redirect, Tabs, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { OfflineSyncProvider, useOfflineSyncContext } from '../../src/hooks/useOfflineSync';
import { colors, fonts, radius } from '../../src/theme';
import { Icon, type IconName } from '../../src/components/ui';
import { InstallPrompt } from '../../src/components/InstallPrompt';

interface TabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  emitter?: {
    emit: (options: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab?: (routeKey: string) => void;
}

const TAB_CONFIG: Record<string, { icon: IconName; labelKey: string }> = {
  index: { icon: 'home', labelKey: 'nav.dashboard' },
  transactions: { icon: 'receipt', labelKey: 'nav.transactions' },
  savings: { icon: 'piggy', labelKey: 'nav.savings' },
  admin: { icon: 'shield', labelKey: 'nav.admin' },
  profile: { icon: 'user', labelKey: 'nav.profile' },
};

function KartiTabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { isAdmin } = useAuth();
  const { t } = useI18n();
  const { pendingCount } = useOfflineSyncContext();

  const visibleRoutes = state.routes.filter((r) => {
    if (r.name === 'admin' && !isAdmin) return false;
    return r.name in TAB_CONFIG;
  });

  return (
    <View style={styles.barOuter} pointerEvents="box-none">
      <View
        style={[
          styles.bar,
          {
            paddingBottom: Math.max(insets.bottom, 10),
            height: 66 + Math.max(insets.bottom, 10),
          },
        ]}
      >
        {visibleRoutes.map((route) => {
          const cfg = TAB_CONFIG[route.name];
          const routeIndex = state.routes.findIndex((r) => r.key === route.key);
          const focused = state.index === routeIndex;
          const label = t(cfg.labelKey);

          const onPress = () => {
            const event = emitter?.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event?.defaultPrevented) {
              navigateToTab?.(route.key);
            }
          };

          const showBadge = route.name === 'transactions' && pendingCount > 0;

          if (focused) {
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: true }}
                accessibilityLabel={label}
                style={styles.activePill}
              >
                <Icon name={cfg.icon} size={20} color={colors.onPrimary} />
                <Text numberOfLines={1} style={styles.activeLabel}>
                  {label}
                </Text>
                {showBadge ? (
                  <View style={styles.badgeActive}>
                    <Text style={styles.badgeActiveText}>{pendingCount}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          }

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: false }}
              accessibilityLabel={label}
              style={styles.inactiveBtn}
            >
              <Icon name={cfg.icon} size={20} color={colors.tabInactive} />
              {showBadge ? (
                <View style={styles.badgeDot}>
                  <Text style={styles.badgeDotText}>{pendingCount}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { session, loading } = useAuth();

  if (!loading && !session) {
    return <Redirect href={'/(auth)/login' as Href} />;
  }

  return (
    <OfflineSyncProvider>
      <View style={styles.tabsRoot}>
        <Tabs
          screenOptions={{ headerShown: false }}
          tabBar={(props) => <KartiTabBar {...props} />}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="transactions" />
          <Tabs.Screen name="savings" />
          <Tabs.Screen name="admin" />
          <Tabs.Screen name="profile" />
        </Tabs>
        <InstallPrompt />
      </View>
    </OfflineSyncProvider>
  );
}

const styles = StyleSheet.create({
  tabsRoot: {
    flex: 1,
  },
  barOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    paddingHorizontal: 20,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activePill: {
    height: 44,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeLabel: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.onPrimary,
  },
  inactiveBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeDotText: {
    fontFamily: fonts.sansSemi,
    fontSize: 10,
    color: colors.primary,
  },
  badgeActive: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeActiveText: {
    fontFamily: fonts.sansSemi,
    fontSize: 10,
    color: colors.primary,
  },
});
