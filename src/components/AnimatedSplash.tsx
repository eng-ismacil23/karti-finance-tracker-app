import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, AccessibilityInfo } from 'react-native';
import { colors, fonts } from '../theme';
import { Logo } from './ui/Logo';

interface AnimatedSplashProps {
  ready: boolean;
  onFinish: () => void;
}

export function AnimatedSplash({ ready, onFinish }: AnimatedSplashProps) {
  const logoY = useRef(new Animated.Value(40)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;
  const wordX = useRef(new Animated.Value(12)).current;
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const minTimePassed = useRef(false);
  const finished = useRef(false);

  const tryExit = useRef(() => {
    if (finished.current) return;
    finished.current = true;
    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => onFinish());
  }).current;

  useEffect(() => {
    let reduceMotion = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        reduceMotion = v;
      })
      .catch(() => {});

    if (reduceMotion) {
      logoY.setValue(0);
      wordOpacity.setValue(1);
      wordX.setValue(0);
    } else {
      Animated.spring(logoY, {
        toValue: 0,
        damping: 14,
        stiffness: 140,
        useNativeDriver: true,
      }).start();

      setTimeout(() => {
        Animated.parallel([
          Animated.timing(wordOpacity, { toValue: 1, duration: 240, useNativeDriver: true }),
          Animated.timing(wordX, { toValue: 0, duration: 240, useNativeDriver: true }),
        ]).start();
      }, 200);
    }

    const t = setTimeout(() => {
      minTimePassed.current = true;
      if (ready) tryExit();
    }, 600);

    return () => clearTimeout(t);
  }, [logoY, wordOpacity, wordX, ready, tryExit]);

  useEffect(() => {
    if (ready && minTimePassed.current) {
      tryExit();
    }
  }, [ready, tryExit]);

  return (
    <Animated.View style={[styles.container, { opacity: containerOpacity }]}>
      <Animated.View style={[styles.row, { transform: [{ translateY: logoY }] }]}>
        <Logo size={64} />
        <Animated.View style={{ opacity: wordOpacity, transform: [{ translateX: wordX }] }}>
          <Text style={styles.wordmark}>karti</Text>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    alignItems: 'center',
    gap: 14,
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 32,
    color: colors.onPrimary,
    letterSpacing: -0.5,
  },
});
