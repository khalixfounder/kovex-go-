import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../i18n';

type VoiceMessageProps = {
  uri: string;
  durationSeconds: number;
  isUser: boolean;
};

const bars = [7, 12, 17, 10, 21, 14, 8, 18, 12, 22, 9, 15, 20, 11, 7, 17, 13, 22, 9, 16, 11, 19, 8, 14];

export default function VoiceMessage({ uri, durationSeconds, isUser }: VoiceMessageProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [error, setError] = useState(false);
  const safeDuration = Number.isFinite(durationSeconds) ? Math.max(0, durationSeconds) : 0;
  const duration = mediaDuration > 0 ? mediaDuration : safeDuration;
  const safeCurrentTime = Number.isFinite(currentTime) ? Math.max(0, currentTime) : 0;
  const progress = duration > 0 ? Math.min(safeCurrentTime / duration, 1) : 0;
  const foreground = isUser ? '#FFFFFF' : '#0B7A48';
  const muted = isUser ? 'rgba(255,255,255,0.42)' : '#CCD6CF';

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = uri;
    audioRef.current = audio;

    const updateDuration = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setMediaDuration(audio.duration);
    };
    const updateTime = () => setCurrentTime(audio.currentTime);
    const markPlaying = () => setPlaying(true);
    const markPaused = () => setPlaying(false);
    const markEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
    };
    // Only log here: a failed preload is not a failed playback. The
    // "could not play" note appears only when the user presses play and it fails.
    const markError = () => {
      console.error('Voice message audio could not be loaded:', audio.error);
      setPlaying(false);
    };

    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('durationchange', updateDuration);
    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('play', markPlaying);
    audio.addEventListener('pause', markPaused);
    audio.addEventListener('ended', markEnded);
    audio.addEventListener('error', markError);
    audio.load();

    return () => {
      audio.pause();
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('durationchange', updateDuration);
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('play', markPlaying);
      audio.removeEventListener('pause', markPaused);
      audio.removeEventListener('ended', markEnded);
      audio.removeEventListener('error', markError);
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    };
  }, [uri]);

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audio.paused) {
      audio.pause();
      return;
    }

    if (audio.ended) audio.currentTime = 0;
    try {
      if (audio.error) {
        // Retry a source that failed to preload.
        audio.src = uri;
        audio.load();
      }
      await audio.play();
      setError(false);
    } catch (playbackError) {
      console.error('Voice message playback failed:', playbackError);
      setError(true);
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
        accessibilityLabel={playing ? 'Pause voice message' : 'Play voice message'}
        style={[styles.playButton, { backgroundColor: isUser ? 'rgba(255,255,255,0.18)' : '#E3EAE5' }]}
      >
        <MaterialCommunityIcons name={playing ? 'pause' : 'play'} size={21} color={foreground} />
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
          {formatTime(playing ? safeCurrentTime : duration)}
        </Text>
        {error && <Text style={[styles.error, { color: foreground }]}>Ovozli xabarni ijro qilib bo‘lmadi</Text>}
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
  error: { fontSize: 10, opacity: 0.8 },
});
