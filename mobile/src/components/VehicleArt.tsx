import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

// Hand-drawn side views of the KoveX truck classes (facing right).

export type VehicleKind = 'gazel' | 'medium' | 'fura' | 'reefer';

const Wheel = ({ x, y = 44, r = 6.5 }: { x: number; y?: number; r?: number }) => (
  <G>
    <Circle cx={x} cy={y} r={r} fill="#111111" />
    <Circle cx={x} cy={y} r={r * 0.52} fill="#D4D4D4" />
    <Circle cx={x} cy={y} r={r * 0.18} fill="#6B6B6B" />
  </G>
);

function Cab({ x, active, id }: { x: number; active: boolean; id: string }) {
  // Tractor cab: x is the back wall of the cab.
  return (
    <G>
      <Path d={`M${x} 14 h15 q5 0 7 5 l4 10 q1 2 1 4 v8 h-27 z`} fill={`url(#D4D4D4-${id})`} />
      <Path d={`M${x + 15} 17 h1.5 q3 0 4.5 3.5 l3 7 h-9 z`} fill={active ? '#F4F4F4' : '#EBEBEB'} />
      <Rect x={x + 24} y={35} width={3.5} height={2.5} rx={1} fill="#EBEBEB" />
      <Rect x={x + 3} y={20} width={8} height={2} rx={1} fill="#FFFFFF" opacity={0.35} />
    </G>
  );
}

export default function VehicleArt({ kind, active = false, width = 104 }: { kind: VehicleKind; active?: boolean; width?: number }) {
  const height = (width * 56) / 120;
  // Gradient ids must be unique on a web page that shows several trucks.
  const id = `${kind}${active ? 'a' : ''}`;
  return (
    <Svg width={width} height={height} viewBox="0 0 120 56">
      <Defs>
        <LinearGradient id={`cab-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={active ? '#2563EB' : '#2563EB'} />
          <Stop offset="1" stopColor="#111111" />
        </LinearGradient>
        <LinearGradient id={`box-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#EBEBEB" />
        </LinearGradient>
        <LinearGradient id={`tent-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#111111" />
          <Stop offset="1" stopColor="#111111" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={60} cy={51} rx={kind === 'gazel' ? 36 : 52} ry={3} fill="#111111" opacity={0.12} />

      {kind === 'gazel' && (
        <G>
          {/* one-piece van */}
          <Path d="M24 16 q0 -4 4 -4 h42 q5 0 8 4 l9 13 q2 2 2 5 v7 h-65 z" fill={`url(#D4D4D4-${id})`} />
          <Path d="M72 15 h1 q3 0 5 3 l7 10 h-13 z" fill={active ? '#F4F4F4' : '#EBEBEB'} />
          <Rect x={30} y={17} width={36} height={14} rx={3} fill="#FFFFFF" opacity={0.16} />
          <Rect x={30} y={33} width={56} height={2} rx={1} fill="#111111" />
          <Rect x={86} y={35} width={3.5} height={2.5} rx={1} fill="#EBEBEB" />
          <Wheel x={38} />
          <Wheel x={78} />
        </G>
      )}

      {kind === 'medium' && (
        <G>
          {/* box truck */}
          <Rect x={14} y={8} width={60} height={33} rx={3} fill={`url(#box-${id})`} stroke="#D4D4D4" strokeWidth={1} />
          <Rect x={14} y={30} width={60} height={3} fill="#2563EB" />
          <Path d="M20 16 h18" stroke="#111111" strokeWidth={3} strokeLinecap="round" />
          <Rect x={70} y={38} width={8} height={4} fill="#6B6B6B" />
          <Cab x={74} active={active} id={id} />
          <Wheel x={30} />
          <Wheel x={90} />
        </G>
      )}

      {kind === 'fura' && (
        <G>
          {/* tent semi-trailer */}
          <Rect x={2} y={8} width={76} height={30} rx={3} fill={`url(#tent-${id})`} />
          {[14, 26, 38, 50, 62].map((x) => <Rect key={x} x={x} y={9} width={1.6} height={28} fill="#FFFFFF" opacity={0.28} />)}
          <Rect x={2} y={36} width={76} height={4} fill="#6B6B6B" />
          <Rect x={78} y={36} width={10} height={4} fill="#6B6B6B" />
          <Cab x={88} active={active} id={id} />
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
          <Rect x={2} y={8} width={76} height={30} rx={3} fill={`url(#box-${id})`} stroke="#D4D4D4" strokeWidth={1} />
          <Rect x={78} y={12} width={6} height={18} rx={1.5} fill="#6B6B6B" />
          <Rect x={79.5} y={15} width={3} height={1.2} fill="#D4D4D4" />
          <Rect x={79.5} y={18} width={3} height={1.2} fill="#D4D4D4" />
          <Rect x={79.5} y={21} width={3} height={1.2} fill="#D4D4D4" />
          <Circle cx={40} cy={22} r={10} fill="#F4F4F4" />
          <G stroke="#2563EB" strokeWidth={1.8} strokeLinecap="round">
            <Path d="M40 15 v14" />
            <Path d="M34 18.5 l12 7" />
            <Path d="M34 25.5 l12 -7" />
          </G>
          <Rect x={2} y={36} width={76} height={4} fill="#6B6B6B" />
          <Rect x={78} y={36} width={10} height={4} fill="#6B6B6B" />
          <Cab x={88} active={active} id={id} />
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
