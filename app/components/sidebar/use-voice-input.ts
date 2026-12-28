"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { encodeVoiceWav, MAX_VOICE_SECONDS, VOICE_SAMPLE_RATE } from "@/lib/ai/voice";

export type VoiceInputStatus = "idle" | "starting" | "recording" | "transcribing";

export const VOICE_LEVEL_BARS = 16;
const MIN_RECORDING_MS = 400;
const SILENT_LEVELS = Array<number>(VOICE_LEVEL_BARS).fill(0);

type Session = {
  controller: AbortController;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  context?: AudioContext;
  interval?: ReturnType<typeof setInterval>;
};

function releaseMicrophone(session: Session) {
  clearInterval(session.interval);
  session.stream?.getTracks().forEach((track) => track.stop());
  if (session.context && session.context.state !== "closed") {
    void session.context.close().catch(() => undefined);
  }
}

async function toWav(recording: Blob) {
  const decoder = new OfflineAudioContext(1, 1, VOICE_SAMPLE_RATE);
  const decoded = await decoder.decodeAudioData(await recording.arrayBuffer());
  const length = Math.max(
    1,
    Math.min(
      Math.ceil(decoded.duration * VOICE_SAMPLE_RATE),
      MAX_VOICE_SECONDS * VOICE_SAMPLE_RATE,
    ),
  );
  const context = new OfflineAudioContext(1, length, VOICE_SAMPLE_RATE);
  const source = context.createBufferSource();
  source.buffer = decoded;
  source.connect(context.destination);
  source.start();
  const rendered = await context.startRendering();
  return encodeVoiceWav(rendered.getChannelData(0));
}

function microphoneError(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Allow microphone access in your browser to use voice input.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No microphone was found.";
  }
  return "Could not start recording.";
}

export function useVoiceInput(onTranscript: (text: string) => void, disabled: boolean) {
  const [status, setStatus] = useState<VoiceInputStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(SILENT_LEVELS);
  const sessionRef = useRef<Session | null>(null);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const dispose = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    sessionRef.current = null;
    session.controller.abort();
    if (session.recorder && session.recorder.state !== "inactive") {
      session.recorder.stop();
    }
    releaseMicrophone(session);
  }, []);

  const cancel = useCallback(() => {
    dispose();
    setStatus("idle");
  }, [dispose]);

  useEffect(() => dispose, [dispose]);

  useEffect(() => {
    if (!disabled || !sessionRef.current) return;
    cancel();
  }, [disabled, cancel]);

  const start = useCallback(async () => {
    if (sessionRef.current) return;
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser.");
      return;
    }

    const session: Session = { controller: new AbortController() };
    const { signal } = session.controller;
    sessionRef.current = session;
    setStatus("starting");
    setSeconds(0);
    setLevels(SILENT_LEVELS);

    const finish = (message?: string) => {
      if (sessionRef.current !== session) return;
      sessionRef.current = null;
      releaseMicrophone(session);
      setStatus("idle");
      if (message) setError(message);
    };

    try {
      session.stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      if (signal.aborted) {
        releaseMicrophone(session);
        return;
      }
      const recorder = new MediaRecorder(session.stream);
      session.recorder = recorder;
      const chunks: Blob[] = [];
      const startedAt = performance.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => {
        session.controller.abort();
        finish("Recording stopped unexpectedly.");
      };
      recorder.onstop = async () => {
        releaseMicrophone(session);
        if (signal.aborted) return;
        if (performance.now() - startedAt < MIN_RECORDING_MS || chunks.length === 0) {
          finish("The recording was too short.");
          return;
        }
        setStatus("transcribing");
        try {
          const wav = await toWav(new Blob(chunks, { type: recorder.mimeType }));
          if (signal.aborted) return;
          const response = await fetch("/api/ai/transcribe", {
            method: "POST",
            headers: { "Content-Type": "audio/wav" },
            body: wav,
            signal,
          });
          const result = (await response.json().catch(() => null)) as {
            text?: unknown;
            error?: unknown;
          } | null;
          if (signal.aborted) return;
          if (!response.ok || typeof result?.text !== "string") {
            finish(
              typeof result?.error === "string"
                ? result.error
                : "Could not transcribe the recording.",
            );
            return;
          }
          if (!result.text.trim()) {
            finish("No speech was detected.");
            return;
          }
          onTranscriptRef.current(result.text);
          finish();
        } catch {
          if (!signal.aborted) finish("Could not transcribe the recording.");
        }
      };

      const context = new AudioContext();
      session.context = context;
      void context.resume().catch(() => undefined);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(session.stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);

      session.interval = setInterval(() => {
        const elapsed = (performance.now() - startedAt) / 1000;
        setSeconds(Math.floor(elapsed));
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const level = Math.min(1, Math.sqrt(sum / samples.length) * 6);
        setLevels((previous) => [...previous.slice(1), level]);
        if (elapsed >= MAX_VOICE_SECONDS && recorder.state === "recording") {
          recorder.stop();
        }
      }, 80);

      recorder.start();
      setStatus("recording");
    } catch (cause) {
      if (signal.aborted) {
        releaseMicrophone(session);
        return;
      }
      session.controller.abort();
      finish(microphoneError(cause));
    }
  }, []);

  const toggle = useCallback(() => {
    const session = sessionRef.current;
    if (!session) {
      void start();
    } else if (session.recorder?.state === "recording") {
      session.recorder.stop();
    }
  }, [start]);

  const dismissError = useCallback(() => setError(null), []);

  return { status, error, seconds, levels, toggle, cancel, dismissError };
}
