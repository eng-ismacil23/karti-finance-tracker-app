import React, { useEffect, useState } from 'react';
import { Platform, View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, fonts, radius } from '../theme';
import { useI18n } from '../i18n';
import { Button, Icon, Logo } from './ui';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'karti_pwa_dismissed_at';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function isDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < SEVEN_DAYS_MS;
  } catch {
    return false;
  }
}

function saveDismiss(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore storage quota / private mode
  }
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

function detectInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|TikTok|BytedanceWebview|WhatsApp|Line\//i.test(ua);
}

function detectIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/i.test(ua) && !detectInAppBrowser();
}

export function InstallPrompt() {
  const { t } = useI18n();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [mode, setMode] = useState<'none' | 'prompt' | 'ios' | 'inapp'>('none');
  const [copied, setCopied] = useState(false);
  const [swWaiting, setSwWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    // Register service worker on web
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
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
        })
        .catch(() => {});
    }

    if (isStandaloneMode() || isDismissedRecently()) return;

    if (detectInAppBrowser()) {
      setMode('inapp');
      return;
    }

    if (detectIosSafari()) {
      setMode('ios');
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode('prompt');
    };

    const onInstalled = () => {
      setDeferred(null);
      setMode('none');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (Platform.OS !== 'web') return null;

  const handleInstall = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    if (outcome === 'accepted') {
      setMode('none');
      setDeferred(null);
    }
  };

  const handleDismiss = () => {
    saveDismiss();
    setMode('none');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRefreshSw = () => {
    if (swWaiting) {
      swWaiting.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  };

  return (
    <>
      {swWaiting ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{t('pwa.update.text')}</Text>
          <Pressable onPress={handleRefreshSw} style={styles.toastBtn}>
            <Text style={styles.toastBtnText}>{t('pwa.update.btn')}</Text>
          </Pressable>
        </View>
      ) : null}

      {mode !== 'none' ? (
        <View style={styles.sheetWrap} pointerEvents="box-none">
          <View style={styles.card}>
            <View style={styles.header}>
              <Logo size={40} />
              <View style={styles.headerText}>
                <Text style={styles.title}>
                  {mode === 'ios'
                    ? t('pwa.ios.title')
                    : mode === 'inapp'
                      ? t('pwa.inapp.title')
                      : t('pwa.install.title')}
                </Text>
                <Text style={styles.sub}>
                  {mode === 'inapp' ? t('pwa.inapp.text') : t('pwa.install.sub')}
                </Text>
              </View>
            </View>

            {mode === 'ios' ? (
              <View style={styles.steps}>
                <View style={styles.stepRow}>
                  <Icon name="share" size={16} color={colors.textPrimary} />
                  <Text style={styles.stepText}>{t('pwa.ios.step1')}</Text>
                </View>
                <View style={styles.stepRow}>
                  <Icon name="plus" size={16} color={colors.textPrimary} />
                  <Text style={styles.stepText}>{t('pwa.ios.step2')}</Text>
                </View>
                <View style={styles.stepRow}>
                  <Icon name="check" size={16} color={colors.textPrimary} />
                  <Text style={styles.stepText}>{t('pwa.ios.step3')}</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.actions}>
              <Button
                label={t('pwa.install.later')}
                variant="soft"
                size="md"
                onPress={handleDismiss}
              />
              {mode === 'prompt' ? (
                <Button
                  label={t('pwa.install.btn')}
                  variant="lime"
                  size="md"
                  onPress={handleInstall}
                  style={styles.flex1}
                />
              ) : null}
              {mode === 'inapp' ? (
                <Button
                  label={copied ? t('pwa.inapp.copied') : t('pwa.inapp.copy')}
                  variant="ink"
                  size="md"
                  leftIcon={<Icon name="copy" size={16} color={colors.onPrimary} />}
                  onPress={handleCopy}
                  style={styles.flex1}
                />
              ) : null}
            </View>
          </View>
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
    bottom: 88,
    paddingHorizontal: 16,
    alignItems: 'center',
    zIndex: 80,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.hero,
    padding: 16,
    shadowColor: '#0D1117',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.textPrimary,
  },
  sub: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
  },
  steps: {
    marginTop: 12,
    backgroundColor: colors.background,
    borderRadius: radius.field,
    padding: 12,
    gap: 8,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.textPrimary,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  flex1: {
    flex: 1,
  },
  toast: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingLeft: 16,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 90,
  },
  toastText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.onPrimary,
  },
  toastBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toastBtnText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.textPrimary,
  },
});
