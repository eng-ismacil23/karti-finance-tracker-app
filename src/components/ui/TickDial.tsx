import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Line, Circle, Path } from 'react-native-svg';
import { colors, fonts } from '../../theme';

interface TickDialProps {
  percent: number;
  centerTop: string;
  centerBottom: string;
  minLabel: string;
  maxLabel: string;
  topLabel: string;
}

const TOTAL_TICKS = 49;
const START_DEG = 150; // bottom-left
const SWEEP_DEG = 240; // 240° arc to bottom-right
const CX = 150;
const CY = 150;
const OUTER_R = 144;
const INNER_R = 132;
const MAJOR_INNER_R = 126;

export function TickDial({
  percent,
  centerTop,
  centerBottom,
  minLabel,
  maxLabel,
  topLabel,
}: TickDialProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const activeTicks = Math.round((clamped / 100) * (TOTAL_TICKS - 1));
  const pointerAngleDeg = START_DEG + (clamped / 100) * SWEEP_DEG;
  const pointerRad = (pointerAngleDeg * Math.PI) / 180;
  const ptrR = 114;
  const px = CX + ptrR * Math.cos(pointerRad);
  const py = CY + ptrR * Math.sin(pointerRad);
  const ptrRot = pointerAngleDeg + 90;

  const ticks = Array.from({ length: TOTAL_TICKS }, (_, i) => {
    const deg = START_DEG + (i / (TOTAL_TICKS - 1)) * SWEEP_DEG;
    const rad = (deg * Math.PI) / 180;
    const isMajor = i % 6 === 0;
    const rIn = isMajor ? MAJOR_INNER_R : INNER_R;
    const x1 = CX + rIn * Math.cos(rad);
    const y1 = CY + rIn * Math.sin(rad);
    const x2 = CX + OUTER_R * Math.cos(rad);
    const y2 = CY + OUTER_R * Math.sin(rad);
    const active = i <= activeTicks && clamped > 0;
    return {
      key: i,
      x1,
      y1,
      x2,
      y2,
      stroke: active ? colors.primary : colors.tickInactive,
      strokeWidth: isMajor ? 3 : 2.2,
    };
  });

  return (
    <View style={styles.wrap} accessibilityLabel={`${Math.round(clamped)}%`}>
      <Text style={styles.topLabel}>{topLabel}</Text>
      <View style={styles.dialBox}>
        <Svg width={300} height={300} viewBox="0 0 300 300">
          {ticks.map((t) => (
            <Line
              key={t.key}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.stroke}
              strokeWidth={t.strokeWidth}
              strokeLinecap="round"
            />
          ))}
          <Path
            d="M0 -7 L7 5 L-7 5 Z"
            fill={colors.primary}
            transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${ptrRot.toFixed(1)})`}
          />
          <Circle cx={150} cy={156} r={92} fill={colors.surfaceCard} />
        </Svg>
        <View style={styles.centerDisc} pointerEvents="none">
          <Text style={styles.centerTop} numberOfLines={1} adjustsFontSizeToFit>
            {centerTop}
          </Text>
          <Text style={styles.centerBottom} numberOfLines={1}>
            {centerBottom}
          </Text>
        </View>
      </View>
      <View style={styles.minMaxRow}>
        <Text style={styles.minMax}>{minLabel}</Text>
        <Text style={styles.minMax}>{maxLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 300,
    alignSelf: 'center',
    alignItems: 'center',
  },
  topLabel: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  dialBox: {
    width: 300,
    height: 300,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerDisc: {
    position: 'absolute',
    width: 172,
    height: 172,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    shadowColor: '#0D1117',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 6,
  },
  centerTop: {
    fontFamily: fonts.display,
    fontSize: 42,
    lineHeight: 46,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  centerBottom: {
    marginTop: 4,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  minMaxRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -22,
    paddingHorizontal: 4,
  },
  minMax: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
