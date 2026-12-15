import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

// Hand-drawn side views of the KoveX truck classes (facing right).

export type VehicleKind = 'gazel' | 'medium' | 'fura' | 'reefer';

const Wheel = ({ x, y = 44, r = 6.5 }: { x: number; y?: number; r?: number }) => (
  <G>
    <Circle cx={x} cy={y} r={r} fill="#0F172A" />
    <Circle cx={x} cy={y} r={r * 0.52} fill="#CBD5E1" />
    <Circle cx={x} cy={y} r={r * 0.18} fill="#475569" />
  </G>
);

function Cab({ x, active, id }: { x: number; active: boolean; id: string }) {
  // Tractor cab: x is the back wall of the cab.
  return (
    <G>
      <Path d={`M${x} 14 h15 q5 0 7 5 l4 10 q1 2 1 4 v8 h-27 z`} fill={`url(#cab-${id})`} />
      <Path d={`M${x + 15} 17 h1.5 q3 0 4.5 3.5 l3 7 h-9 z`} fill={active ? '#E0F2FE' : '#BFDBFE'} />
      <Rect x={x + 24} y={35} width={3.5} height={2.5} rx={1} fill="#FDE68A" />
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
          <Stop offset="0" stopColor={active ? '#3B82F6' : '#2563EB'} />
          <Stop offset="1" stopColor="#1E3A8A" />
        </LinearGradient>
        <LinearGradient id={`box-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#E2E8F0" />
        </LinearGradient>
        <LinearGradient id={`tent-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FB923C" />
          <Stop offset="1" stopColor="#EA580C" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={60} cy={51} rx={kind === 'gazel' ? 36 : 52} ry={3} fill="#0F172A" opacity={0.12} />

      {kind === 'gazel' && (
        <G>
          {/* one-piece van */}
          <Path d="M24 16 q0 -4 4 -4 h42 q5 0 8 4 l9 13 q2 2 2 5 v7 h-65 z" fill={`url(#cab-${id})`} />
          <Path d="M72 15 h1 q3 0 5 3 l7 10 h-13 z" fill={active ? '#E0F2FE' : '#BFDBFE'} />
          <Rect x={30} y={17} width={36} height={14} rx={3} fill="#FFFFFF" opacity={0.16} />
          <Rect x={30} y={33} width={56} height={2} rx={1} fill="#F97316" />
          <Rect x={86} y={35} width={3.5} height={2.5} rx={1} fill="#FDE68A" />
          <Wheel x={38} />
          <Wheel x={78} />
        </G>
      )}

      {kind === 'medium' && (
        <G>
          {/* box truck */}
          <Rect x={14} y={8} width={60} height={33} rx={3} fill={`url(#box-${id})`} stroke="#CBD5E1" strokeWidth={1} />
          <Rect x={14} y={30} width={60} height={3} fill="#2563EB" />
          <Path d="M20 16 h18" stroke="#F97316" strokeWidth={3} strokeLinecap="round" />
          <Rect x={70} y={38} width={8} height={4} fill="#334155" />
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
          <Rect x={2} y={36} width={76} height={4} fill="#334155" />
          <Rect x={78} y={36} width={10} height={4} fill="#334155" />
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
          <Rect x={2} y={8} width={76} height={30} rx={3} fill={`url(#box-${id})`} stroke="#CBD5E1" strokeWidth={1} />
          <Rect x={78} y={12} width={6} height={18} rx={1.5} fill="#64748B" />
          <Rect x={79.5} y={15} width={3} height={1.2} fill="#CBD5E1" />
          <Rect x={79.5} y={18} width={3} height={1.2} fill="#CBD5E1" />
          <Rect x={79.5} y={21} width={3} height={1.2} fill="#CBD5E1" />
          <Circle cx={40} cy={22} r={10} fill="#E0F2FE" />
          <G stroke="#0284C7" strokeWidth={1.8} strokeLinecap="round">
            <Path d="M40 15 v14" />
            <Path d="M34 18.5 l12 7" />
            <Path d="M34 25.5 l12 -7" />
          </G>
          <Rect x={2} y={36} width={76} height={4} fill="#334155" />
          <Rect x={78} y={36} width={10} height={4} fill="#334155" />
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
