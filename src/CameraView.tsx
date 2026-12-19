import { useEffect, useState } from 'react';
import { ArrowLeft, Camera, Pause, Play, SwitchCamera, Volume2, VolumeX } from 'lucide-react';
import { snapshot, useCamera } from './useCamera';
import { sound } from './sound';
import { APP_TITLE, TOTAL_SHOTS, type FrameTemplate, type Photo } from './types';
import './camera.css';

type Props = {
  initialFrame: FrameTemplate;
  timerSeconds: number;
  onComplete: (photos: Photo[], frame: FrameTemplate) => void;
  onCancel: () => void;
};

type Phase = 'ready' | 'countdown' | 'flash' | 'paused';

export function CameraView({initialFrame, timerSeconds, onComplete, onCancel}: Props) {
  const [visible, setVisible] = useState(!document.hidden);
  const {videoRef, ready, error, mirror, retry, switchCamera} = useCamera(visible);
  const [phase, setPhase] = useState<Phase>('ready');
  const [seconds, setSeconds] = useState(timerSeconds);
  const [remaining, setRemaining] = useState(timerSeconds);
  const [shots, setShots] = useState<Photo[]>([]);
  const [audio, setAudio] = useState(true);
  const [interrupted, setInterrupted] = useState(false);
  const {w, h} = initialFrame.slots[0];
  const running = phase === 'countdown';
  const flashing = phase === 'flash';
  const current = shots.length + (flashing ? 0 : 1);

  useEffect(() => {
    function changed() {
      setVisible(!document.hidden);
      if (document.hidden) setPhase(prev => prev === 'countdown' ? 'paused' : prev);
    }
    document.addEventListener('visibilitychange', changed);
    return () => document.removeEventListener('visibilitychange', changed);
  }, []);

  useEffect(() => {
    if (flashing) {
      if (shots.length === TOTAL_SHOTS) {
        const finish = window.setTimeout(() => onComplete(shots, initialFrame), 400);
        return () => clearTimeout(finish);
      }
      if (!ready || !visible) {
        setPhase('paused');
        return;
      }
      const next = window.setTimeout(() => {
        setRemaining(seconds);
        setPhase('countdown');
      }, 650);
      return () => clearTimeout(next);
    }
    if (!running) return;
    if (!ready || !visible) {
      setPhase('paused');
      return;
    }
    const video = videoRef.current!;
    let pending: number | undefined;
    let watchdog: number | undefined;
    function interrupt() {
      setPhase('paused');
      setInterrupted(true);
      retry();
    }
    function capture() {
      if (document.hidden) return setPhase('paused');
      try {
        const src = snapshot(video, mirror, w, h);
        if (!src) return interrupt();
        setShots([...shots, {id: String(shots.length), src}]);
        setPhase('flash');
      } catch {
        interrupt();
      }
    }
    const tick = window.setTimeout(() => {
      if (remaining > 1) {
        setRemaining(remaining - 1);
      } else if (video.requestVideoFrameCallback) {
        pending = video.requestVideoFrameCallback(capture);
        watchdog = window.setTimeout(interrupt, 2000);
      } else {
        capture();
      }
    }, 1000);
    return () => {
      clearTimeout(tick);
      clearTimeout(watchdog);
      if (pending !== undefined) video.cancelVideoFrameCallback(pending);
    };
  }, [flashing, running, ready, visible, shots, seconds, remaining, w, h, mirror, videoRef, retry, initialFrame, onComplete]);

  useEffect(() => {
    if (!audio) return;
    if (flashing) sound.playShutter();
    else if (running && remaining <= 3) sound.playBeep();
  }, [audio, flashing, running, remaining]);

  function start() {
    if (audio) sound.enable();
    setRemaining(seconds);
    setInterrupted(false);
    setPhase('countdown');
  }

  return (
    <main className="shoot">
      <header>
        <button onClick={() => {
          if (phase === 'ready' || confirm('촬영을 종료하면 찍은 사진이 사라져요. 나갈까요?')) onCancel();
        }}><ArrowLeft/>나가기</button>
        <h1 className="font-display">{APP_TITLE}</h1>
        <button aria-label="촬영 소리" aria-pressed={audio} onClick={() => setAudio(!audio)}>
          {audio ? <Volume2/> : <VolumeX/>}
        </button>
      </header>
      <section className="shoot-body">
        <div className="lens" style={{aspectRatio: w + '/' + h}}>
          <video ref={videoRef} muted autoPlay playsInline style={{transform: mirror ? 'scaleX(-1)' : undefined}} />
          {!ready && <div className="lens-status" role="status">
            {error || '카메라 준비 중…'}
            {error && <button onClick={retry}>다시 시도</button>}
          </div>}
          {flashing && <div className="exposure" />}
        </div>
        <div className="shoot-panel">
          <div className="shoot-signal" aria-live="polite">
            {phase === 'ready' ? <>
              <strong>화면에 맞춰 서 주세요</strong>
              <p>같은 구도로 8장을 찍고 4장을 골라요</p>
            </> : phase === 'paused' ? <>
              <strong>잠시 멈췄어요</strong>
              <p>{interrupted && !ready ? '카메라가 멈춰 촬영을 중단했어요. ' : ''}{current}번째부터 이어서 찍어요</p>
            </> : <>
              <strong className={flashing ? 'snap' : 'count'}>{flashing ? '찰칵!' : remaining}</strong>
              <p>{current} / {TOTAL_SHOTS} {flashing ? '촬영 완료' : '촬영 중'}</p>
            </>}
          </div>
          <ol aria-label="촬영 기록">
            {Array.from({length: TOTAL_SHOTS}, (_, i) =>
              <li key={i} aria-current={current === i+1 && !flashing ? 'step' : undefined}>
                {shots[i] ? <img src={shots[i].src} alt={`${i+1}번째 사진`} /> : i+1}
              </li>)}
          </ol>
          <div className="shoot-settings">
            {[5,8,10].map(n => <button key={n} disabled={running || flashing}
              aria-pressed={seconds === n} onClick={() => setSeconds(n)}>{n}초</button>)}
            <button title="카메라 전환" aria-label="카메라 전환" disabled={running || flashing || !ready}
              onClick={switchCamera}><SwitchCamera/></button>
          </div>
          {running || flashing ?
            <button className="shoot-action pause" disabled={flashing} onClick={()=>setPhase('paused')}><Pause/>일시정지</button> :
            <button className="shoot-action" disabled={!ready} onClick={start}>
              {phase === 'paused' ? <><Play/>이어서 촬영</> : <><Camera/>촬영 시작 ({seconds}초)</>}
            </button>}
        </div>
      </section>
    </main>
  );
}
