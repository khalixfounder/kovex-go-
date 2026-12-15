import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceRecording, VoiceRecorder } from './voiceTypes';

// Browser speech recognition (Chrome, Edge, Safari) is not in the DOM typings.
type SpeechRecognitionResultLike = { isFinal: boolean; 0: { transcript: string } };
type SpeechRecognitionEventLike = { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function speechRecognitionCtor(): SpeechRecognitionCtor | undefined {
  const scope = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

function preferredMimeType() {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return candidates.find((type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) ?? '';
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error ?? new Error('Could not read audio'));
    reader.readAsDataURL(blob);
  });
}

// Records with MediaRecorder (a real, playable blob) and, where the browser
// supports it, transcribes speech live so the assistant can answer the voice
// message even without the AI server.
export function useVoiceRecorder(): VoiceRecorder {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [liveText, setLiveText] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef({ final: '', interim: '' });
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    try { recognitionRef.current?.abort(); } catch { /* already stopped */ }
    recognitionRef.current = null;
    recorderRef.current = null;
    setRecording(false);
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const start = useCallback(async (languageTag: string) => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      throw Object.assign(new Error('Recording is not supported in this browser'), { code: 'unsupported' });
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      throw Object.assign(new Error('Microphone permission denied'), { code: 'permission', cause: error });
    }
    const mimeType = preferredMimeType();
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
    recorder.start(250);
    streamRef.current = stream;
    recorderRef.current = recorder;
    startedAtRef.current = Date.now();
    transcriptRef.current = { final: '', interim: '' };
    setLiveText('');
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed((Date.now() - startedAtRef.current) / 1000), 250);

    const Recognition = speechRecognitionCtor();
    if (Recognition) {
      try {
        const recognition = new Recognition();
        recognition.lang = languageTag;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            if (result.isFinal) transcriptRef.current.final += `${result[0].transcript} `;
            else interim += result[0].transcript;
          }
          transcriptRef.current.interim = interim;
          setLiveText(`${transcriptRef.current.final}${interim}`.trim());
        };
        recognition.onerror = () => { /* audio is still recorded; transcription falls back to the server */ };
        recognition.start();
        recognitionRef.current = recognition;
      } catch {
        recognitionRef.current = null;
      }
    }
    setRecording(true);
  }, []);

  const stop = useCallback(async (): Promise<VoiceRecording | null> => {
    const recorder = recorderRef.current;
    if (!recorder) return null;
    const durationSeconds = (Date.now() - startedAtRef.current) / 1000;
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    if (recorder.state !== 'inactive') recorder.stop();
    try { recognitionRef.current?.stop(); } catch { /* ignore */ }
    await stopped;
    // Give speech recognition a moment to deliver its last final result.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const transcript = `${transcriptRef.current.final}${transcriptRef.current.interim}`.trim();
    const mimeType = recorder.mimeType || chunksRef.current[0]?.type || 'audio/webm';
    const blob = new Blob(chunksRef.current, { type: mimeType });
    cleanup();
    if (blob.size === 0) return null;
    return {
      uri: URL.createObjectURL(blob),
      durationSeconds,
      mimeType,
      transcript,
      readBase64: () => blobToBase64(blob),
    };
  }, [cleanup]);

  const cancel = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
    }
    chunksRef.current = [];
    cleanup();
  }, [cleanup]);

  return { recording, elapsed, liveText, start, stop, cancel };
}
