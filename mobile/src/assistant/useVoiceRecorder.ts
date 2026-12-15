import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceRecording, VoiceRecorder } from './voiceTypes';

function readUriAsBase64(uri: string) {
  return fetch(uri)
    .then((response) => response.blob())
    .then((blob) => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = () => reject(reader.error ?? new Error('Could not read audio'));
      reader.readAsDataURL(blob);
    }));
}

// Native recorder (iOS/Android). The recording is turned into text by the
// AI server, because on-device speech recognition needs a native module.
export function useVoiceRecorder(): VoiceRecorder {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const start = useCallback(async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) throw Object.assign(new Error('Microphone permission denied'), { code: 'permission' });
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    startedAtRef.current = Date.now();
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed((Date.now() - startedAtRef.current) / 1000), 250);
    setRecording(true);
  }, [recorder]);

  const stop = useCallback(async (): Promise<VoiceRecording | null> => {
    const durationSeconds = (Date.now() - startedAtRef.current) / 1000;
    clearTimer();
    await recorder.stop();
    setRecording(false);
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch (error) {
      console.error('Could not restore audio playback mode:', error);
    }
    const uri = recorder.uri;
    if (!uri) return null;
    return { uri, durationSeconds, mimeType: 'audio/mp4', transcript: '', readBase64: () => readUriAsBase64(uri) };
  }, [clearTimer, recorder]);

  const cancel = useCallback(() => {
    clearTimer();
    setRecording(false);
    recorder.stop().catch(() => undefined);
  }, [clearTimer, recorder]);

  return { recording, elapsed, liveText: '', start, stop, cancel };
}
