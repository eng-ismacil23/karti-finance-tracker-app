import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Rect, Line, Text as SvgText } from 'react-native-svg';
import { colors, fonts, radius } from '../theme';
import { moneyCompact, toNum } from '../lib/format';
import { useI18n } from '../i18n';
import type { UnifiedItem } from '../hooks/useTransactions';

export type ChartGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface Bucket {
  key: string;
  label: string;
  income: number;
  expense: number;
}

interface CashflowChartProps {
  items: UnifiedItem[];
  granularity: ChartGranularity;
}

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildBuckets(items: UnifiedItem[], granularity: ChartGranularity): Bucket[] {
  const now = new Date();

  if (granularity === 'daily') {
    const days: Bucket[] = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      days.push({
        key: isoDate(d),
        label: i === 0 ? 'Today' : dayNames[d.getDay()],
        income: 0,
        expense: 0,
      });
    }
    const map = new Map(days.map((b) => [b.key, b]));
    for (const it of items) {
      const b = map.get(it.date);
      if (!b) continue;
      if (it.type === 'income') b.income += toNum(it.amount);
      else if (it.type === 'expense') b.expense += toNum(it.amount);
    }
    return days;
  }

  if (granularity === 'weekly') {
    const weeks: { start: string; end: string; bucket: Bucket }[] = [];
    for (let w = 5; w >= 0; w--) {
      const endD = new Date(now.getFullYear(), now.getMonth(), now.getDate() - w * 7);
      const startD = new Date(now.getFullYear(), now.getMonth(), now.getDate() - w * 7 - 6);
      const label = w === 0 ? 'Now' : `W-${w}`;
      weeks.push({
        start: isoDate(startD),
        end: isoDate(endD),
        bucket: { key: `w${w}`, label, income: 0, expense: 0 },
      });
    }
    for (const it of items) {
      for (const w of weeks) {
        if (it.date >= w.start && it.date <= w.end) {
          if (it.type === 'income') w.bucket.income += toNum(it.amount);
          else if (it.type === 'expense') w.bucket.expense += toNum(it.amount);
          break;
        }
      }
    }
    return weeks.map((w) => w.bucket);
  }

  if (granularity === 'monthly') {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const months: Bucket[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({
        key,
        label: monthNames[d.getMonth()],
        income: 0,
        expense: 0,
      });
    }
    const map = new Map(months.map((m) => [m.key, m]));
    for (const it of items) {
      const ym = it.date.slice(0, 7);
      const b = map.get(ym);
      if (!b) continue;
      if (it.type === 'income') b.income += toNum(it.amount);
      else if (it.type === 'expense') b.expense += toNum(it.amount);
    }
    return months;
  }

  // yearly: last 4 years
  const years: Bucket[] = [];
  for (let i = 3; i >= 0; i--) {
    const y = String(now.getFullYear() - i);
    years.push({ key: y, label: y, income: 0, expense: 0 });
  }
  const map = new Map(years.map((y) => [y.key, y]));
  for (const it of items) {
    const y = it.date.slice(0, 4);
    const b = map.get(y);
    if (!b) continue;
    if (it.type === 'income') b.income += toNum(it.amount);
    else if (it.type === 'expense') b.expense += toNum(it.amount);
  }
  return years;
}

export function CashflowChart({ items, granularity }: CashflowChartProps) {
  const { t } = useI18n();
  const buckets = useMemo(() => buildBuckets(items, granularity), [items, granularity]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const activeIdx =
    selectedIdx !== null && selectedIdx < buckets.length
      ? selectedIdx
      : buckets.length - 1;
  const active = buckets[activeIdx];

  const maxVal = useMemo(() => {
    let m = 0;
    for (const b of buckets) {
      if (b.income > m) m = b.income;
      if (b.expense > m) m = b.expense;
    }
    return m > 0 ? m : 100;
  }, [buckets]);

  const W = 320;
  const H = 148;
  const padLeft = 36;
  const padRight = 8;
  const padTop = 10;
  const padBottom = 24;
  const chartW = W - padLeft - padRight;
  const chartH = H - padTop - padBottom;
  const colW = chartW / buckets.length;
  const barW = Math.min(14, Math.max(8, colW * 0.28));

  return (
    <View style={styles.card}>
      {/* Top header + active bucket readout */}
      <View style={styles.topRow}>
        <View>
          <Text style={styles.title}>{t('tx.chart.title')}</Text>
          <Text style={styles.activeLabel}>{active?.label ?? ''}</Text>
        </View>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.accent }]} />
            <Text style={styles.legendText}>{t('form.income')}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#F87171' }]} />
            <Text style={styles.legendText}>{t('form.expense')}</Text>
          </View>
        </View>
      </View>

      {/* Active bar numbers */}
      <View style={styles.readoutRow}>
        <View style={styles.readoutPill}>
          <Text style={styles.readoutKey}>{t('form.income')}</Text>
          <Text style={[styles.readoutVal, { color: colors.accent }]}>
            {moneyCompact(active?.income ?? 0)}
          </Text>
        </View>
        <View style={styles.readoutPill}>
          <Text style={styles.readoutKey}>{t('form.expense')}</Text>
          <Text style={[styles.readoutVal, { color: '#F87171' }]}>
            {moneyCompact(active?.expense ?? 0)}
          </Text>
        </View>
        <View style={styles.readoutPill}>
          <Text style={styles.readoutKey}>{t('tx.chart.net')}</Text>
          <Text style={styles.readoutVal}>
            {moneyCompact((active?.income ?? 0) - (active?.expense ?? 0))}
          </Text>
        </View>
      </View>

      {/* SVG Chart */}
      <View style={styles.svgWrap}>
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Grid lines */}
          {[0, 0.5, 1].map((ratio, idx) => {
            const y = padTop + chartH * (1 - ratio);
            const labelVal = Math.round(maxVal * ratio);
            return (
              <React.Fragment key={idx}>
                <Line
                  x1={padLeft}
                  y1={y}
                  x2={W - padRight}
                  y2={y}
                  stroke={colors.inkLine}
                  strokeWidth={1}
                  strokeDasharray={ratio === 0 ? undefined : '3 3'}
                />
                <SvgText
                  x={padLeft - 6}
                  y={y + 3}
                  fontSize={9}
                  fill={colors.textOnDarkMuted}
                  textAnchor="end"
                >
                  {labelVal >= 1000 ? `${(labelVal / 1000).toFixed(1)}k` : `$${labelVal}`}
                </SvgText>
              </React.Fragment>
            );
          })}

          {/* Bars */}
          {buckets.map((b, i) => {
            const cx = padLeft + colW * i + colW / 2;
            const incH = Math.max(b.income > 0 ? 4 : 2, (b.income / maxVal) * chartH);
            const expH = Math.max(b.expense > 0 ? 4 : 2, (b.expense / maxVal) * chartH);
            const baseY = padTop + chartH;
            const isSel = i === activeIdx;

            return (
              <React.Fragment key={b.key}>
                {isSel ? (
                  <Rect
                    x={cx - barW - 4}
                    y={padTop}
                    width={barW * 2 + 8}
                    height={chartH}
                    rx={6}
                    fill="rgba(255,255,255,0.06)"
                  />
                ) : null}
                {/* Income bar */}
                <Rect
                  x={cx - barW - 1.5}
                  y={baseY - incH}
                  width={barW}
                  height={incH}
                  rx={4}
                  fill={b.income > 0 ? colors.accent : 'rgba(182, 242, 58, 0.18)'}
                />
                {/* Expense bar */}
                <Rect
                  x={cx + 1.5}
                  y={baseY - expH}
                  width={barW}
                  height={expH}
                  rx={4}
                  fill={b.expense > 0 ? '#F87171' : 'rgba(248, 113, 113, 0.18)'}
                />
                {/* X label */}
                <SvgText
                  x={cx}
                  y={H - 6}
                  fontSize={10}
                  fontWeight={isSel ? '700' : '400'}
                  fill={isSel ? colors.onPrimary : colors.textOnDarkMuted}
                  textAnchor="middle"
                >
                  {b.label}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>

        {/* Transparent tap targets over each column */}
        <View style={styles.tapRow} pointerEvents="box-none">
          <View style={{ width: '11%' }} />
          {buckets.map((b, i) => (
            <Pressable
              key={b.key}
              onPress={() => setSelectedIdx(i)}
              style={styles.tapCol}
              accessibilityLabel={b.label}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primary,
    borderRadius: radius.hero,
    padding: 18,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.onPrimary,
  },
  activeLabel: {
    marginTop: 2,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textOnDarkMuted,
  },
  legend: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.textOnDarkMuted,
  },
  readoutRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  readoutPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: radius.inset,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  readoutKey: {
    fontFamily: fonts.sans,
    fontSize: 10,
    color: colors.textOnDarkMuted,
  },
  readoutVal: {
    marginTop: 2,
    fontFamily: fonts.display,
    fontSize: 15,
    color: colors.onPrimary,
    fontVariant: ['tabular-nums'],
  },
  svgWrap: {
    marginTop: 14,
    position: 'relative',
  },
  tapRow: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
  },
  tapCol: {
    flex: 1,
    height: '100%',
  },
});
