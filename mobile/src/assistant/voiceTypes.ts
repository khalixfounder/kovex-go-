export type VoiceRecording = {
  uri: string;
  durationSeconds: number;
  mimeType: string;
  /** Text recognised on the device while recording (web only); may be empty. */
  transcript: string;
  readBase64: () => Promise<string>;
};

export type VoiceRecorder = {
  recording: boolean;
  elapsed: number;
  liveText: string;
  start: (languageTag: string) => Promise<void>;
  stop: () => Promise<VoiceRecording | null>;
  cancel: () => void;
};
