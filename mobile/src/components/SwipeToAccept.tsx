import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { Text } from '../i18n';

// "Slide to accept": drag the knob to the right end. When it gets past 80%
// the track turns green, shows the done label and calls onAccept.

type Props = {
  label: string;
  doneLabel: string;
  onAccept: () => void;
  /** Called right when the slide completes, before onAccept. */
  onSlide?: () => void;
  disabled?: boolean;
  /** green: accept / go online; red: go offline. */
  tone?: 'green' | 'red';
  knobIcon?: keyof typeof MaterialCommunityIcons.glyphMap;
  doneIcon?: keyof typeof MaterialCommunityIcons.glyphMap;
  /** ms between the slide finishing and onAccept. */
  delay?: number;
};

const TONES = {
  green: { track: '#075C36', fill: '#0B7A48', done: '#0B7A48', knob: '#075C36' },
  red: { track: '#15211A', fill: '#DC2626', done: '#DC2626', knob: '#DC2626' },
};

const KNOB = 56;
const PAD = 4;

export default function SwipeToAccept({ label, doneLabel, onAccept, onSlide, disabled, tone = 'green', knobIcon = 'arrow-right', doneIcon = 'check-circle', delay = 650 }: Props) {
  const colors = TONES[tone];
  const [width, setWidth] = useState(0);
  const [done, setDone] = useState(false);
  const x = useRef(new Animated.Value(0)).current;
  const maxRef = useRef(0);
  const doneRef = useRef(false);
  const onSlideRef = useRef(onSlide);
  onSlideRef.current = onSlide;
  maxRef.current = Math.max(0, width - KNOB - PAD * 2);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    onSlideRef.current?.();
    Animated.timing(x, { toValue: maxRef.current, duration: 160, useNativeDriver: false }).start();
    setTimeout(onAccept, delay);
  };

  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => !doneRef.current,
    onMoveShouldSetPanResponder: () => !doneRef.current,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => {
      x.setValue(Math.min(maxRef.current, Math.max(0, g.dx)));
    },
    onPanResponderRelease: (_, g) => {
      if (maxRef.current > 0 && g.dx >= maxRef.current * 0.8) finish();
      else Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 8 }).start();
    },
    onPanResponderTerminate: () => {
      Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
    },
  })).current;

  const fill = x.interpolate({ inputRange: [0, Math.max(1, maxRef.current)], outputRange: [KNOB + PAD * 2, Math.max(KNOB + PAD * 2, width)], extrapolate: 'clamp' });
  const labelOpacity = x.interpolate({ inputRange: [0, Math.max(1, maxRef.current * 0.6)], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: done ? colors.done : colors.track }, disabled && styles.disabled]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={done ? doneLabel : label}
      accessibilityActions={[{ name: 'activate', label }]}
      onAccessibilityAction={() => { if (!disabled) finish(); }}
    >
      <Animated.View style={[styles.fill, { width: fill, backgroundColor: done ? colors.done : colors.fill }]} />
      {done ? (
        <View style={styles.doneRow}>
          <MaterialCommunityIcons name={doneIcon} size={22} color="#FFFFFF" />
          <Text style={styles.doneText}>{doneLabel}</Text>
        </View>
      ) : (
        <Animated.View style={[styles.labelWrap, { opacity: labelOpacity }]} pointerEvents="none">
          <Text style={styles.label}>{label}</Text>
          <MaterialCommunityIcons name="chevron-double-right" size={22} color="rgba(255,255,255,0.75)" />
        </Animated.View>
      )}
      {!done && (
        <Animated.View
          {...(disabled ? {} : responder.panHandlers)}
          style={[styles.knob, { transform: [{ translateX: x }] }]}
          testID="swipe-knob"
        >
          <MaterialCommunityIcons name={knobIcon} size={26} color={colors.knob} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: KNOB + PAD * 2, borderRadius: (KNOB + PAD * 2) / 2, backgroundColor: '#0B7A48', justifyContent: 'center', overflow: 'hidden', userSelect: 'none' } as object,
  disabled: { opacity: 0.5 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: (KNOB + PAD * 2) / 2, backgroundColor: '#0B7A48' },
  labelWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingLeft: KNOB },
  label: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', letterSpacing: 0.2 },
  knob: { position: 'absolute', left: PAD, top: PAD, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', cursor: 'grab', touchAction: 'none' } as object,
  doneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  doneText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
});
