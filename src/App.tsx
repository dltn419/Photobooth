import { useState } from 'react';
import { Camera, Check, Images, Timer } from 'lucide-react';
import { CameraView } from './CameraView';
import { EditView } from './EditView';
import { APP_TITLE, FRAME_H, FRAME_W, SLOT_COUNT, type FrameTemplate, type Photo } from './types';
import { builtinFrames } from './frames';
import { drawImageCover, loadImage } from './compose';

type Phase = 'home' | 'camera' | 'edit' | 'album';

async function readAlbum(files: File[], frame: FrameTemplate) {
  const photos: Photo[] = [];
  // Decode one original at a time to limit memory on phones.
  for (const [slotIndex, file] of files.entries()) {
    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      const canvas = document.createElement('canvas');
      const { w, h } = frame.slots[slotIndex];
      canvas.width = w;
      canvas.height = h;
      drawImageCover(canvas.getContext('2d')!, image, 0, 0, w, h);
      photos.push({ id: String(slotIndex), src: canvas.toDataURL(), slotIndex, takeIndex: 0 });
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return photos;
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('home');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selectedFrame, setSelectedFrame] = useState(builtinFrames.find(f => f.id === '파천네컷 기본') ?? builtinFrames[0]);
  const [timerSeconds, setTimerSeconds] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function goHome() {
    setPhotos([]);
    setError('');
    setPhase('home');
  }

  async function importPhotos(files: File[]) {
    if (files.length !== SLOT_COUNT) {
      setError('사진을 한 번에 4장 선택해 주세요.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      setPhotos(await readAlbum(files, selectedFrame));
      setPhase('album');
    } catch {
      setError('읽을 수 없는 사진이 있어요. JPG 또는 PNG 사진으로 다시 골라 주세요.');
    } finally {
      setLoading(false);
    }
  }

  if (phase === 'camera') {
    return <CameraView initialFrame={selectedFrame} timerSeconds={timerSeconds} onCancel={goHome}
      onComplete={(shots, frame) => {
        setPhotos(shots);
        setSelectedFrame(frame);
        setPhase('edit');
      }} />;
  }

  if (phase === 'edit' || phase === 'album') {
    return <EditView photos={photos} album={phase === 'album'} onBack={goHome}
      onRetake={() => {
        setPhotos([]);
        setPhase('camera');
      }}
      initialFrame={{ ...selectedFrame, slots: selectedFrame.slots.map((slot, i) => ({
        ...slot, photoId: photos.find(p => p.slotIndex === i)?.id ?? null,
      })) }} />;
  }

  return (
    <main className="booth">
      <div className="studio">
        <section className="sample">
          <h1 className="font-display"><Camera size={30} />{APP_TITLE}</h1>
          <div className="print">
            {selectedFrame.slots.map(({ x, y, w, h }, i) => (
              <span key={i} style={{
                left: x / FRAME_W * 100 + '%', top: y / FRAME_H * 100 + '%',
                width: w / FRAME_W * 100 + '%', height: h / FRAME_H * 100 + '%',
              }}>{i + 1}</span>
            ))}
            {selectedFrame.overlayUrl && <img src={selectedFrame.overlayUrl} alt={selectedFrame.name} />}
          </div>
        </section>
        <fieldset disabled={loading} className="settings">
          <h2>프레임 선택 <span>{selectedFrame.name}</span></h2>
          <div className="frames">
            {builtinFrames.map(frame => (
              <button key={frame.id} aria-label={frame.name} aria-pressed={frame.id === selectedFrame.id}
                onClick={() => setSelectedFrame(frame)}>
                {frame.overlayUrl && <img src={frame.overlayUrl} alt="" />}
                {frame.id === selectedFrame.id && <Check size={18} />}
              </button>
            ))}
          </div>
          <h2><Timer size={18} />촬영 타이머</h2>
          <div className="grid grid-cols-3 gap-2">
            {[5, 8, 10].map(sec => (
              <button key={sec} aria-pressed={timerSeconds === sec} onClick={() => setTimerSeconds(sec)}>{sec}초</button>
            ))}
          </div>
          <p>한 칸에 두 번씩 찍고 가장 좋은 네 컷을 골라요.</p>
          <button className="primary" onClick={() => setPhase('camera')}><Camera size={21} />촬영 시작하기</button>
          <label className="album">
            <Images size={19} />{loading ? '사진을 불러오는 중…' : '앨범에서 4장 고르기'}
            <input type="file" className="sr-only" accept="image/*" multiple onChange={event => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = '';
              if (files.length) void importPhotos(files);
            }} />
          </label>
          {error && <div role="alert" className="text-brand-700 text-sm">{error}</div>}
        </fieldset>
      </div>
    </main>
  );
}
