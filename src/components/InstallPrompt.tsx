/**
 * InstallPrompt — PWA install card
 *
 * Shown as a floating bottom card after first login.
 * - Android/Chrome/Edge/Samsung: fires native install dialog in one tap
 * - iOS Safari: step-by-step guide
 * - In-app browsers: copy-link instructions
 * - Manual fallback (if opened from Profile before beforeinstallprompt fired): Chrome/Edge menu guide
 * - Already installed (standalone mode): hidden
 * - Dismissed: hidden for 7 days
 */

import React, { useEffect, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fonts, radius } from '../theme';
import { useI18n } from '../i18n';
import { Button, Icon, Logo } from './ui';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    __kartiInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

const DISMISS_KEY = 'karti_pwa_dismissed_at';
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

function isDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Number.isFinite(Number(raw)) && Date.now() - Number(raw) < SEVEN_DAYS;
  } catch {
    return false;
  }
}

function saveDismiss(): void {
  try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

function detectInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /FBAN|FBAV|Instagram|TikTok|BytedanceWebview|WhatsApp|Line\//i.test(
    navigator.userAgent ?? '',
  );
}

function detectIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) && !detectInAppBrowser();
}

type PromptMode = 'none' | 'prompt' | 'ios' | 'inapp' | 'manual';

export function InstallPrompt() {
  const { t } = useI18n();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [mode, setMode] = useState<PromptMode>('none');
  const [copied, setCopied] = useState(false);
  const [swWaiting, setSwWaiting] = useState<ServiceWorker | null>(null);
  const slideAnim = React.useRef(new Animated.Value(120)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  const show = (m: PromptMode) => {
    setMode(m);
    slideAnim.setValue(120);
    opacityAnim.setValue(0);
    Animated.parallel([
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 60, friction: 10 }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
    ]).start();
  };

  const hide = (callback?: () => void) => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 140, duration: 220, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      setMode('none');
      callback?.();
    });
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then((reg) => {
        if (reg.waiting) setSwWaiting(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setSwWaiting(installing);
            }
          });
        });
      }).catch(() => {});
    }

    if (isStandaloneMode()) return;

    const pickMode = (forceShow: boolean) => {
      if (detectInAppBrowser()) { show('inapp'); return; }
      if (detectIosSafari()) { show('ios'); return; }
      const captured = window.__kartiInstallPrompt;
      if (captured) {
        setDeferred(captured);
        show('prompt');
      } else if (forceShow) {
        show('manual');
      }
    };

    if (!isDismissedRecently()) {
      pickMode(false);
    }

    const onReady = () => {
      const captured = window.__kartiInstallPrompt;
      if (captured && !isDismissedRecently()) {
        setDeferred(captured);
        show('prompt');
      }
    };

    const onBefore = (e: Event) => {
      e.preventDefault();
      window.__kartiInstallPrompt = e as BeforeInstallPromptEvent;
      setDeferred(e as BeforeInstallPromptEvent);
      if (!isDismissedRecently()) show('prompt');
    };

    const onOpenManual = () => {
      if (detectInAppBrowser()) { show('inapp'); return; }
      if (detectIosSafari()) { show('ios'); return; }
      const captured = window.__kartiInstallPrompt;
      if (captured) {
        setDeferred(captured);
        void captured.prompt().then(() =>
          captured.userChoice.then(({ outcome }) => {
            if (outcome === 'accepted') {
              window.__kartiInstallPrompt = null;
              setDeferred(null);
              hide();
            }
          }).catch(() => {}),
        );
        return;
      }
      pickMode(true);
    };

    const onInstalled = () => {
      window.__kartiInstallPrompt = null;
      setDeferred(null);
      hide();
    };

    window.addEventListener('karti-install-ready', onReady);
    window.addEventListener('karti-open-install', onOpenManual);
    window.addEventListener('beforeinstallprompt', onBefore);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('karti-install-ready', onReady);
      window.removeEventListener('karti-open-install', onOpenManual);
      window.removeEventListener('beforeinstallprompt', onBefore);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (Platform.OS !== 'web') return null;

  const handleInstall = async () => {
    const ev = deferred ?? window.__kartiInstallPrompt;
    if (!ev) {
      show('manual');
      return;
    }
    await ev.prompt();
    const { outcome } = await ev.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    if (outcome === 'accepted') {
      window.__kartiInstallPrompt = null;
      setDeferred(null);
      hide();
    }
  };

  const handleDismiss = () => {
    saveDismiss();
    hide();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  const handleRefreshSw = () => {
    swWaiting?.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
  };

  const modeTitle: Record<PromptMode, string> = {
    prompt: t('pwa.install.title'),
    ios: t('pwa.ios.title'),
    inapp: t('pwa.inapp.title'),
    manual: t('pwa.manual.title'),
    none: '',
  };

  return (
    <>
      {swWaiting ? (
        <View style={styles.toast} pointerEvents="box-none">
          <View style={styles.toastInner}>
            <Text style={styles.toastText}>{t('pwa.update.text')}</Text>
            <Pressable onPress={handleRefreshSw} style={styles.toastBtn}>
              <Text style={styles.toastBtnText}>{t('pwa.update.btn')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {mode !== 'none' ? (
        <View style={styles.sheetWrap} pointerEvents="box-none">
          <Animated.View
            style={[
              styles.card,
              { transform: [{ translateY: slideAnim }], opacity: opacityAnim },
            ]}
            pointerEvents="auto"
          >
            <View style={styles.header}>
              <View style={styles.logoWrap}>
                <Logo size={36} />
              </View>
              <View style={styles.headerText}>
                <Text style={styles.title}>{modeTitle[mode]}</Text>
                <Text style={styles.sub}>
                  {mode === 'inapp'
                    ? t('pwa.inapp.text')
                    : mode === 'manual'
                      ? t('pwa.manual.text')
                      : t('pwa.install.sub')}
                </Text>
              </View>
              <Pressable
                onPress={handleDismiss}
                style={styles.dismissBtn}
                accessibilityLabel="Dismiss"
              >
                <Icon name="close" size={16} color={colors.textSecondary} />
              </Pressable>
            </View>

            {mode === 'ios' ? (
              <View style={styles.steps}>
                {[
                  { icon: 'share', text: t('pwa.ios.step1') },
                  { icon: 'plus', text: t('pwa.ios.step2') },
                  { icon: 'check', text: t('pwa.ios.step3') },
                ].map((step, i) => (
                  <View key={i} style={styles.stepRow}>
                    <View style={styles.stepIcon}>
                      <Icon name={step.icon as 'share'} size={14} color={colors.textPrimary} />
                    </View>
                    <Text style={styles.stepText}>{step.text}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.actions}>
              {mode === 'prompt' ? (
                <>
                  <Button
                    label={t('pwa.install.later')}
                    variant="soft"
                    size="md"
                    onPress={handleDismiss}
                  />
                  <Button
                    label={t('pwa.install.btn')}
                    variant="lime"
                    size="md"
                    leftIcon={<Icon name="download" size={16} color={colors.onAccent} />}
                    onPress={() => void handleInstall()}
                    style={styles.flex1}
                  />
                </>
              ) : mode === 'inapp' ? (
                <>
                  <Button label={t('pwa.install.later')} variant="soft" size="md" onPress={handleDismiss} />
                  <Button
                    label={copied ? t('pwa.inapp.copied') : t('pwa.inapp.copy')}
                    variant="ink"
                    size="md"
                    leftIcon={<Icon name="copy" size={16} color={colors.onPrimary} />}
                    onPress={() => void handleCopy()}
                    style={styles.flex1}
                  />
                </>
              ) : (
                <Button
                  label={t('pwa.install.later')}
                  variant="soft"
                  size="md"
                  onPress={handleDismiss}
                  style={styles.flex1}
                />
              )}
            </View>
          </Animated.View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  sheetWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 90,
    paddingHorizontal: 16,
    alignItems: 'center',
    zIndex: 80,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surfaceCard,
    borderRadius: 24,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.16,
    shadowRadius: 32,
    elevation: 12,
    borderTopWidth: 3,
    borderTopColor: colors.accent,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  logoWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  sub: {
    marginTop: 3,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  dismissBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  steps: {
    marginTop: 14,
    backgroundColor: colors.background,
    borderRadius: radius.field,
    padding: 12,
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textPrimary,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  flex1: { flex: 1 },
  toast: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 90,
    alignItems: 'center',
    paddingTop: 12,
  },
  toastInner: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingLeft: 18,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
  },
  toastText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.onPrimary,
  },
  toastBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  toastBtnText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.onAccent,
  },
});
