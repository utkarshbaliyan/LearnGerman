'use client';
import { useEffect, useRef, useState } from 'react';

const MAX_MS = 90_000;

/** Records one answer at a time. Audio stays in page memory and is never uploaded. */
export function useAnswerRecorder() {
  const [active, setActive] = useState<number | null>(null), [recordings, setRecordings] = useState<Record<number, string>>({});
  const [error, setError] = useState<{ index: number; message: string } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null), urls = useRef<Record<number, string>>({}), busy = useRef(false), mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const made = urls.current;
    return () => {
      mounted.current = false;
      recorder.current?.stream.getTracks().forEach(track => track.stop());
      for (const url of Object.values(made)) URL.revokeObjectURL(url);
    };
  }, []);

  async function start(index: number) {
    if (busy.current) return;
    busy.current = true; setError(null);
    let stream: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('This browser cannot record.');
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = stream;
      if (!mounted.current) { media.getTracks().forEach(track => track.stop()); return; }
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(type => MediaRecorder.isTypeSupported(type));
      const capture = new MediaRecorder(media, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 64000 });
      const chunks: Blob[] = [];
      const timer = setTimeout(() => { if (capture.state === 'recording') capture.stop(); }, MAX_MS);
      capture.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      capture.onstop = () => {
        clearTimeout(timer); media.getTracks().forEach(track => track.stop());
        busy.current = false; recorder.current = null;
        if (!mounted.current) return;
        setActive(null);
        if (!chunks.length) { setError({ index, message: 'Nothing was recorded. Please try again.' }); return; }
        if (urls.current[index]) URL.revokeObjectURL(urls.current[index]);
        urls.current[index] = URL.createObjectURL(new Blob(chunks, { type: capture.mimeType || 'audio/webm' }));
        setRecordings({ ...urls.current });
      };
      recorder.current = capture; capture.start(); setActive(index);
    } catch (cause) {
      stream?.getTracks().forEach(track => track.stop());
      busy.current = false;
      if (!mounted.current) return;
      const blocked = cause instanceof Error && cause.name === 'NotAllowedError';
      setError({ index, message: `${blocked ? 'The microphone is blocked. Allow it in your browser settings to record.' : 'Recording did not start.'} You can also say your answer aloud and compare it with the example.` });
    }
  }
  function stop() { if (recorder.current?.state === 'recording') recorder.current.stop(); }
  return { active, recordings, error, start, stop };
}
