import React from 'react';
import Svg, { Path, Circle, Rect, Line } from 'react-native-svg';
import { colors } from '../../theme';

export type IconName =
  | 'menu'
  | 'bell'
  | 'eye'
  | 'eye-off'
  | 'home'
  | 'target'
  | 'shield'
  | 'user'
  | 'plus'
  | 'minus'
  | 'down-left'
  | 'up-right'
  | 'trash'
  | 'edit'
  | 'calendar'
  | 'clock'
  | 'check'
  | 'chevron'
  | 'globe'
  | 'info'
  | 'logout'
  | 'mail'
  | 'lock'
  | 'search'
  | 'back'
  | 'folder'
  | 'car'
  | 'key'
  | 'restore'
  | 'wallet'
  | 'wifi-off'
  | 'share'
  | 'copy'
  | 'download'
  | 'person'
  | 'close'
  | 'piggy'
  | 'receipt'
  | 'refresh';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
}

export function Icon({ name, size = 20, color = colors.textPrimary }: IconProps) {
  const strokeProps = {
    stroke: color,
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none' as const,
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'menu' && (
        <>
          <Path d="M4 9h12" {...strokeProps} />
          <Path d="M4 15h16" {...strokeProps} />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" {...strokeProps} />
          <Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" {...strokeProps} />
        </>
      )}
      {name === 'eye' && (
        <>
          <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" {...strokeProps} />
          <Circle cx={12} cy={12} r={3} {...strokeProps} />
        </>
      )}
      {name === 'eye-off' && (
        <>
          <Path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" {...strokeProps} />
          <Path
            d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"
            {...strokeProps}
          />
          <Path
            d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"
            {...strokeProps}
          />
          <Line x1={2} x2={22} y1={2} y2={22} {...strokeProps} />
        </>
      )}
      {name === 'home' && (
        <Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" {...strokeProps} />
      )}
      {name === 'target' && (
        <>
          <Circle cx={12} cy={12} r={9} {...strokeProps} />
          <Circle cx={12} cy={12} r={5} {...strokeProps} />
          <Circle cx={12} cy={12} r={1.2} {...strokeProps} />
        </>
      )}
      {name === 'shield' && (
        <Path
          d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
          {...strokeProps}
        />
      )}
      {name === 'user' && (
        <>
          <Circle cx={12} cy={8} r={4} {...strokeProps} />
          <Path d="M5 20a7 7 0 0 1 14 0" {...strokeProps} />
        </>
      )}
      {name === 'plus' && (
        <>
          <Path d="M5 12h14" {...strokeProps} />
          <Path d="M12 5v14" {...strokeProps} />
        </>
      )}
      {name === 'minus' && <Path d="M5 12h14" {...strokeProps} />}
      {name === 'down-left' && (
        <>
          <Path d="M17 7 7 17" {...strokeProps} />
          <Path d="M17 17H7V7" {...strokeProps} />
        </>
      )}
      {name === 'up-right' && (
        <>
          <Path d="M7 7h10v10" {...strokeProps} />
          <Path d="M7 17 17 7" {...strokeProps} />
        </>
      )}
      {name === 'trash' && (
        <>
          <Path d="M3 6h18" {...strokeProps} />
          <Path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" {...strokeProps} />
          <Path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" {...strokeProps} />
        </>
      )}
      {name === 'edit' && (
        <Path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" {...strokeProps} />
      )}
      {name === 'calendar' && (
        <>
          <Rect x={3} y={4} width={18} height={18} rx={2} {...strokeProps} />
          <Path d="M16 2v4" {...strokeProps} />
          <Path d="M8 2v4" {...strokeProps} />
          <Path d="M3 10h18" {...strokeProps} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx={12} cy={12} r={9} {...strokeProps} />
          <Path d="M12 7v5l3 2" {...strokeProps} />
        </>
      )}
      {name === 'check' && <Path d="M20 6 9 17l-5-5" {...strokeProps} />}
      {name === 'chevron' && <Path d="m9 18 6-6-6-6" {...strokeProps} />}
      {name === 'globe' && (
        <>
          <Circle cx={12} cy={12} r={9} {...strokeProps} />
          <Path d="M3 12h18" {...strokeProps} />
          <Path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z" {...strokeProps} />
        </>
      )}
      {name === 'info' && (
        <>
          <Circle cx={12} cy={12} r={9} {...strokeProps} />
          <Path d="M12 16v-4" {...strokeProps} />
          <Path d="M12 8h.01" {...strokeProps} />
        </>
      )}
      {name === 'logout' && (
        <>
          <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...strokeProps} />
          <Path d="m16 17 5-5-5-5" {...strokeProps} />
          <Path d="M21 12H9" {...strokeProps} />
        </>
      )}
      {name === 'mail' && (
        <>
          <Rect x={2} y={4} width={20} height={16} rx={3} {...strokeProps} />
          <Path d="m22 7-8.97 5.7a2 2 0 0 1-2.06 0L2 7" {...strokeProps} />
        </>
      )}
      {name === 'lock' && (
        <>
          <Rect x={3} y={11} width={18} height={10} rx={3} {...strokeProps} />
          <Path d="M7 11V7a5 5 0 0 1 10 0v4" {...strokeProps} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx={11} cy={11} r={7} {...strokeProps} />
          <Path d="m20 20-3.5-3.5" {...strokeProps} />
        </>
      )}
      {name === 'back' && (
        <>
          <Path d="M19 12H5" {...strokeProps} />
          <Path d="m11 18-6-6 6-6" {...strokeProps} />
        </>
      )}
      {name === 'folder' && (
        <Path
          d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9L9.6 3.9A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
          {...strokeProps}
        />
      )}
      {name === 'car' && (
        <>
          <Path
            d="M5 17H3a1 1 0 0 1-1-1v-3a3.7 3.7 0 0 1 .3-1.5l1.3-2.6A2 2 0 0 1 5.4 8h9.1a2 2 0 0 1 1.5.7L18 11l2.5.6A2 2 0 0 1 22 13.5V16a1 1 0 0 1-1 1h-2"
            {...strokeProps}
          />
          <Circle cx={7.5} cy={17} r={2} {...strokeProps} />
          <Circle cx={16.5} cy={17} r={2} {...strokeProps} />
          <Path d="M9.5 17h5" {...strokeProps} />
        </>
      )}
      {name === 'key' && (
        <>
          <Circle cx={8} cy={15} r={4} {...strokeProps} />
          <Path d="m11 12 9-9" {...strokeProps} />
          <Path d="m16 7 3 3" {...strokeProps} />
        </>
      )}
      {name === 'restore' && (
        <>
          <Path d="M3 12a9 9 0 1 0 3-6.7L3 8" {...strokeProps} />
          <Path d="M3 3v5h5" {...strokeProps} />
        </>
      )}
      {name === 'wallet' && (
        <>
          <Rect x={3} y={5} width={18} height={14} rx={3} {...strokeProps} />
          <Path d="M3 10h18" {...strokeProps} />
          <Circle cx={16.5} cy={14.5} r={1} {...strokeProps} />
        </>
      )}
      {name === 'wifi-off' && (
        <>
          <Line x1={2} x2={22} y1={2} y2={22} {...strokeProps} />
          <Path d="M8.5 16.5a5 5 0 0 1 7 0" {...strokeProps} />
          <Path d="M5 12.859a10 10 0 0 1 5.17-2.69" {...strokeProps} />
          <Path d="M10.71 5.05A16 16 0 0 1 22.58 9" {...strokeProps} />
          <Path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" {...strokeProps} />
          <Path d="M12 20h.01" {...strokeProps} />
        </>
      )}
      {name === 'share' && (
        <>
          <Path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" {...strokeProps} />
          <Path d="m16 6-4-4-4 4" {...strokeProps} />
          <Path d="M12 2v13" {...strokeProps} />
        </>
      )}
      {name === 'copy' && (
        <>
          <Rect x={9} y={9} width={13} height={13} rx={2} {...strokeProps} />
          <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" {...strokeProps} />
        </>
      )}
      {name === 'download' && (
        <>
          <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" {...strokeProps} />
          <Path d="m7 10 5 5 5-5" {...strokeProps} />
          <Path d="M12 15V3" {...strokeProps} />
        </>
      )}
      {name === 'person' && (
        <>
          <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" {...strokeProps} />
          <Circle cx={12} cy={7} r={4} {...strokeProps} />
        </>
      )}
      {name === 'close' && (
        <>
          <Path d="M18 6 6 18" {...strokeProps} />
          <Path d="m6 6 12 12" {...strokeProps} />
        </>
      )}
      {name === 'piggy' && (
        <>
          <Path
            d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"
            {...strokeProps}
          />
          <Path d="M2 9v1c0 1.1.9 2 2 2h1" {...strokeProps} />
          <Path d="M16 11h.01" {...strokeProps} />
        </>
      )}
      {name === 'receipt' && (
        <>
          <Path
            d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"
            {...strokeProps}
          />
          <Path d="M8 7h8" {...strokeProps} />
          <Path d="M8 11h8" {...strokeProps} />
          <Path d="M8 15h5" {...strokeProps} />
        </>
      )}
      {name === 'refresh' && (
        <>
          <Path d="M21.5 2v6h-6" {...strokeProps} />
          <Path d="M2.5 12A10 10 0 0 1 20 7.3l1.5 1.2" {...strokeProps} />
          <Path d="M2.5 22v-6h6" {...strokeProps} />
          <Path d="M22 12A10 10 0 0 1 4 16.7l-1.5-1.2" {...strokeProps} />
        </>
      )}
    </Svg>
  );
}
