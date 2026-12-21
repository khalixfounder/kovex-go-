import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../i18n';

type VoiceMessageProps = {
  uri: string;
  durationSeconds: number;
  isUser: boolean;
};

const bars = [7, 12, 17, 10, 21, 14, 8, 18, 12, 22, 9, 15, 20, 11, 7, 17, 13, 22, 9, 16, 11, 19, 8, 14];

export default function VoiceMessage({ uri, durationSeconds, isUser }: VoiceMessageProps) {
  const player = useAudioPlayer(uri, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const safeDuration = Number.isFinite(durationSeconds) ? Math.max(0, durationSeconds) : 0;
  const playerDuration = Number.isFinite(status.duration) ? Math.max(0, status.duration) : 0;
  const duration = Math.max(playerDuration, safeDuration);
  const currentTime = Number.isFinite(status.currentTime) ? Math.max(0, status.currentTime) : 0;
  const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;
  const foreground = isUser ? '#FFFFFF' : '#0B7A48';
  const muted = isUser ? 'rgba(255,255,255,0.42)' : '#CCD6CF';

  const togglePlayback = async () => {
    try {
      if (status.didJustFinish) await player.seekTo(0);
      if (status.playing) player.pause();
      else player.play();
    } catch (playbackError) {
      console.error('Voice message playback failed:', playbackError);
    }
  };

  const formatTime = (seconds: number) => {
    const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, '0')}`;
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => void togglePlayback()}
        accessibilityRole="button"
        accessibilityLabel={status.playing ? 'Pause voice message' : 'Play voice message'}
        style={[styles.playButton, { backgroundColor: isUser ? 'rgba(255,255,255,0.18)' : '#E3EAE5' }]}
      >
        <MaterialCommunityIcons name={status.playing ? 'pause' : 'play'} size={21} color={foreground} />
      </Pressable>
      <View style={styles.track}>
        <View style={styles.waveform}>
          {bars.map((height, index) => (
            <View
              key={index}
              style={{
                width: 3,
                height,
                borderRadius: 2,
                backgroundColor: index / bars.length <= progress ? foreground : muted,
              }}
            />
          ))}
        </View>
        <Text style={[styles.duration, { color: foreground }]}>
          {formatTime(status.playing ? currentTime : duration)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 210, paddingVertical: 2 },
  playButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, gap: 4 },
  waveform: { height: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  duration: { fontSize: 11, fontWeight: '700' },
});
