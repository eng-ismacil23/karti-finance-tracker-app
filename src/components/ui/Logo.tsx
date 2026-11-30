import React from 'react';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { colors } from '../../theme';

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Karti logo">
      <Rect width={64} height={64} rx={16} fill={colors.primary} />
      <Rect
        x={1}
        y={1}
        width={62}
        height={62}
        rx={15}
        fill="none"
        stroke={colors.accent}
        strokeOpacity={0.18}
      />
      <Path
        d="M20 14v36M20 33l20-19M26 31l16 19"
        fill="none"
        stroke={colors.accent}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={46} cy={18} r={4} fill={colors.accent} />
    </Svg>
  );
}
