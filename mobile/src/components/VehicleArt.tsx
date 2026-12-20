import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

// Hand-drawn side views of the KoveX truck classes (facing right).
// The drawing never changes with selection: the card around it shows that.

export type VehicleKind = 'gazel' | 'medium' | 'fura' | 'reefer';

const INK = '#15211A';
const WINDOW = '#DCE7F7';
const STEEL = '#5D6A62';
const ACCENT = '#0B7A48';

const Wheel = ({ x, y = 44, r = 6 }: { x: number; y?: number; r?: number }) => (
  <G>
    <Circle cx={x} cy={y} r={r} fill={INK} />
    <Circle cx={x} cy={y} r={r * 0.55} fill="#E5E5E5" />
    <Circle cx={x} cy={y} r={r * 0.2} fill={STEEL} />
  </G>
);

/** Tractor cab; x is the cab's back wall. */
function Cab({ x, id }: { x: number; id: string }) {
  return (
    <G>
      <Path d={`M${x} 13 h15 q5 0 7 5 l4.5 10.5 q1 2 1 4 v8.5 h-27.5 z`} fill={`url(#cab-${id})`} />
      <Path d={`M${x + 15} 16.5 h1.5 q3 0 4.5 3.5 l3.2 7.5 h-9.2 z`} fill={WINDOW} />
      <Rect x={x + 24.5} y={34.5} width={3.5} height={2.5} rx={1} fill="#FCD34D" />
      <Rect x={x + 3} y={18} width={8} height={1.8} rx={0.9} fill="#FFFFFF" opacity={0.25} />
    </G>
  );
}

export default function VehicleArt({ kind, width = 104 }: { kind: VehicleKind; width?: number }) {
  const height = (width * 56) / 120;
  // Gradient ids must be unique on a web page that shows several trucks.
  const id = kind;
  return (
    <Svg width={width} height={height} viewBox="0 0 120 56">
      <Defs>
        <LinearGradient id={`cab-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#14915A" />
          <Stop offset="1" stopColor="#075C36" />
        </LinearGradient>
        <LinearGradient id={`box-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#EDEDED" />
        </LinearGradient>
        <LinearGradient id={`tent-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#52525B" />
          <Stop offset="1" stopColor="#3F3F46" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={60} cy={51} rx={kind === 'gazel' ? 36 : 52} ry={2.6} fill={INK} opacity={0.1} />

      {kind === 'gazel' && (
        <G>
          {/* one-piece van */}
          <Path d="M22 16 q0 -4 4 -4 h44 q5 0 8 4 l9.5 13 q2 2 2 5 v7.5 h-67.5 z" fill={`url(#cab-${id})`} />
          <Path d="M72 15.5 h1 q3 0 5 3 l7 10 h-13 z" fill={WINDOW} />
          <Rect x={28} y={18} width={38} height={1.8} rx={0.9} fill="#FFFFFF" opacity={0.25} />
          <Rect x={22} y={33} width={67} height={1.6} fill="#FFFFFF" opacity={0.35} />
          <Rect x={86} y={35.5} width={3.5} height={2.5} rx={1} fill="#FCD34D" />
          <Wheel x={37} />
          <Wheel x={77} />
        </G>
      )}

      {kind === 'medium' && (
        <G>
          {/* box truck */}
          <Rect x={12} y={8} width={62} height={33} rx={3} fill={`url(#box-${id})`} stroke="#CCD6CF" strokeWidth={1} />
          <Rect x={12.5} y={30} width={61} height={2.4} fill={ACCENT} />
          <Rect x={70} y={37} width={8} height={4} fill={STEEL} />
          <Cab x={74} id={id} />
          <Wheel x={28} />
          <Wheel x={90} />
        </G>
      )}

      {kind === 'fura' && (
        <G>
          {/* tent semi-trailer */}
          <Rect x={2} y={8} width={76} height={30} rx={3} fill={`url(#tent-${id})`} />
          {[14, 26, 38, 50, 62].map((x) => <Rect key={x} x={x} y={9.5} width={1.4} height={27} fill="#FFFFFF" opacity={0.18} />)}
          <Rect x={2} y={36} width={76} height={3.5} fill={STEEL} />
          <Rect x={78} y={36} width={10} height={3.5} fill={STEEL} />
          <Cab x={88} id={id} />
          <Wheel x={12} r={5.5} />
          <Wheel x={25} r={5.5} />
          <Wheel x={38} r={5.5} />
          <Wheel x={92} r={5.5} />
          <Wheel x={106} r={5.5} />
        </G>
      )}

      {kind === 'reefer' && (
        <G>
          {/* refrigerated semi-trailer */}
          <Rect x={2} y={8} width={76} height={30} rx={3} fill={`url(#box-${id})`} stroke="#CCD6CF" strokeWidth={1} />
          <Rect x={78} y={12} width={6} height={18} rx={1.5} fill={STEEL} />
          {[15, 18, 21, 24].map((y) => <Rect key={y} x={79.5} y={y} width={3} height={1.1} fill="#CCD6CF" />)}
          <G stroke="#2F7BC0" strokeWidth={1.9} strokeLinecap="round">
            <Path d="M40 14.5 v15" />
            <Path d="M33.5 18.25 l13 7.5" />
            <Path d="M33.5 25.75 l13 -7.5" />
          </G>
          <Rect x={2} y={36} width={76} height={3.5} fill={STEEL} />
          <Rect x={78} y={36} width={10} height={3.5} fill={STEEL} />
          <Cab x={88} id={id} />
          <Wheel x={12} r={5.5} />
          <Wheel x={25} r={5.5} />
          <Wheel x={38} r={5.5} />
          <Wheel x={92} r={5.5} />
          <Wheel x={106} r={5.5} />
        </G>
      )}
    </Svg>
  );
}
