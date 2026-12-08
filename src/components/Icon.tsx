import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName = 'home' | 'chat' | 'calendar' | 'settings' | 'back' | 'send' | 'globe' | 'lock' | 'download' | 'copy' | 'shield' | 'alert' | 'check' | 'person';

// Stroke icons from the mockup.
export function Icon({ name, size = 22, color = '#5E5878', width = 2 }: { name: IconName; size?: number; color?: string; width?: number }) {
  const p = { stroke: color, strokeWidth: width, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && <Path d="M4 11l8-7 8 7v9H4z" {...p} />}
      {name === 'chat' && <Path d="M4 5h16v11H8l-4 4z" {...p} />}
      {name === 'calendar' && (
        <>
          <Rect x={3} y={5} width={18} height={16} rx={3} {...p} />
          <Path d="M3 10h18M8 3v4M16 3v4" {...p} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle cx={12} cy={12} r={3} {...p} />
          <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" {...p} />
        </>
      )}
      {name === 'back' && <Path d="M15 5l-7 7 7 7" {...p} />}
      {name === 'send' && <Path d="M4 12l16-8-6 16-3-7z" {...p} />}
      {name === 'globe' && (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" {...p} />
        </>
      )}
      {name === 'lock' && (
        <>
          <Rect x={5} y={10} width={14} height={10} rx={2} {...p} />
          <Path d="M8 10V7a4 4 0 0 1 8 0v3" {...p} />
        </>
      )}
      {name === 'download' && <Path d="M12 4v11M7 10l5 5 5-5M5 20h14" {...p} />}
      {name === 'copy' && (
        <>
          <Rect x={8} y={8} width={12} height={12} rx={2} {...p} />
          <Path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" {...p} />
        </>
      )}
      {name === 'shield' && <Path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" {...p} />}
      {name === 'alert' && <Path d="M12 3l9 16H3zM12 10v4M12 17v.5" {...p} />}
      {name === 'check' && <Path d="M5 12l5 5L19 7" {...p} />}
      {name === 'person' && (
        <>
          <Circle cx={12} cy={8} r={4} {...p} />
          <Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" {...p} />
        </>
      )}
    </Svg>
  );
}
