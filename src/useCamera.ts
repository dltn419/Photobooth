import { useCallback, useEffect, useRef, useState } from 'react';
import { drawImageCover } from './compose';

type Facing = 'user' | 'environment';

function cameraError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return '브라우저에서 카메라 사용을 허용해 주세요.';
    if (error.name === 'NotFoundError') return '연결된 카메라를 찾을 수 없어요.';
  }
  return '카메라 연결을 확인하고 다시 시도해 주세요.';
}

export function useCamera(visible: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<Facing>('user');
  const [mirror, setMirror] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const video = videoRef.current!;
    let cancelled = false;
    let stream: MediaStream | undefined;
    setReady(false);
    setError('');
    if (!visible) return;

    function release() {
      stream?.getTracks().forEach(track => track.stop());
      if (video.srcObject === stream) video.srcObject = null;
    }

    function fail(reason: unknown) {
      if (cancelled) return;
      cancelled = true;
      release();
      setReady(false);
      setError(cameraError(reason));
    }

    async function connect() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: {ideal: 1920}, height: {ideal: 1080} },
          audio: false,
        });
        if (cancelled) return release();
        const [track] = stream.getVideoTracks();
        track.onended = fail;
        const actual = track.getSettings().facingMode;
        setMirror((actual || facing) === 'user');
        video.srcObject = stream;
        await video.play();
        if (!cancelled) setReady(true);
      } catch (reason) {
        fail(reason);
      }
    }

    void connect();
    return () => {
      cancelled = true;
      release();
    };
  }, [attempt, facing, visible]);

  const retry = useCallback(() => setAttempt(n => n + 1), []);
  return {
    videoRef, ready, error, mirror,
    retry,
    switchCamera: () => setFacing(f => f === 'user' ? 'environment' : 'user'),
  };
}

// The video and the canvas use the same centered cover crop and mirror transform.
export function snapshot(video: HTMLVideoElement, mirror: boolean, width: number, height: number) {
  const stream = video.srcObject as MediaStream | null;
  const track = stream?.getVideoTracks()[0];
  if (!track || track.muted || track.readyState !== 'live' || video.paused ||
      video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  drawImageCover(ctx, video, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.96);
}
