import { Fragment, useRef, useState, useEffect } from 'react';
import { ArrowLeft, Check, Download, Images, LayoutGrid, Palette, RotateCcw, Sticker, Trash2, ArrowLeftRight } from 'lucide-react';
import { builtinFrames } from './frames';
import { FRAME_W, FRAME_H, type FrameTemplate, type Photo } from './types';
import { loadImage, composeFinalImage, canvasToJpgBlob, downloadBlob } from './compose';
import { filters, filterCss } from './filters';
import { stickers, stampPrint, type Stamp } from './stickers';
import './editor.css';

const tabs = [
  { name: '사진', icon: Images }, { name: '프레임', icon: LayoutGrid },
  { name: '필터', icon: Palette }, { name: '스티커', icon: Sticker },
];

type Props = {
  album: boolean;
  photos: Photo[];
  initialFrame: FrameTemplate;
  onBack: () => void;
  onRetake: () => void;
};

export function EditView({ album, photos, initialFrame, onBack, onRetake }: Props) {
  const [frame, setFrame] = useState<FrameTemplate>(initialFrame);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [selectedFilter, setSelectedFilter] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const cache = useRef(new Map<string, Promise<HTMLImageElement>>());
  const previewRef = useRef<HTMLCanvasElement>(null);

  const [strength, setStrength] = useState(100);
  const [tab, setTab] = useState(0);
  const [stamps, setStamps] = useState<Stamp[]>([]);
  const [activeId, setActiveId] = useState<number>();
  const active = stamps.find(s => s.id === activeId);
  const nextId = useRef(0);
  const drag = useRef<{pointer: number; id: number; dx: number; dy: number}>();
  const activeFilterCss = filterCss(selectedFilter, strength);

  function addStamp(kind: number) {
    const id = ++nextId.current;
    const offset = (stamps.length % 5) * 60;
    setStamps([...stamps, { id, kind, x: FRAME_W/2 + offset, y: 700 + offset, size: 210, angle: 0 }]);
    setActiveId(id);
  }

  function updateStamp(id: number, patch: Partial<Stamp>) {
    setStamps(list => list.map(s => {
      if (s.id !== id) return s;
      const updated = { ...s, ...patch };
      const margin = updated.size / 2;
      updated.x = Math.max(margin, Math.min(FRAME_W - margin, updated.x));
      updated.y = Math.max(margin, Math.min(FRAME_H - margin, updated.y));
      return updated;
    }));
  }

  function printPoint(event: React.PointerEvent) {
    const rect = previewRef.current!.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * FRAME_W / rect.width,
             y: (event.clientY - rect.top) * FRAME_H / rect.height };
  }

  useEffect(() => { setSaved(false); }, [stamps]);

  const picked = frame.slots.flatMap(slot => slot.photoId ? [slot.photoId] : []);
  const complete = picked.length === frame.slots.length;

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setFailed(false);
    setSaved(false);

    // Reuse decoded photos while the strength slider moves.
    function decoded(src: string) {
      let image = cache.current.get(src);
      if (!image) {
        image = loadImage(src).catch(error => {
          cache.current.delete(src);
          throw error;
        });
        cache.current.set(src, image);
      }
      return image;
    }

    async function render() {
      const images = await Promise.all(frame.slots.filter(slot => slot.photoId).map(async ({ photoId }) => {
        const photo = photos.find(p => p.id === photoId);
        if (!photo) throw new Error('Missing photo');
        return [photo.id, await decoded(photo.src)] as const;
      }));
      const overlay = frame.overlayUrl ? await decoded(frame.overlayUrl) : null;
      if (cancelled || !previewRef.current) return;
      composeFinalImage(previewRef.current, frame, Object.fromEntries(images), overlay, activeFilterCss);
      setReady(true);
    }

    render().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [frame, photos, activeFilterCss, retry]);

  const swap = (i: number) => {
    const slots = frame.slots.map(slot => ({ ...slot }));
    [slots[i].photoId, slots[i+1].photoId] = [slots[i+1].photoId, slots[i].photoId];
    setFrame({ ...frame, slots });
  };

  function togglePhoto(id: string) {
    setFrame(current => {
      const order = current.slots.flatMap(slot => slot.photoId ? [slot.photoId] : []);
      const index = order.indexOf(id);
      if (index >= 0) order.splice(index, 1);
      else if (order.length < current.slots.length) order.push(id);
      else return current;
      return {
        ...current,
        slots: current.slots.map((slot, i) => ({ ...slot, photoId: order[i] ?? null })),
      };
    });
  }

  const handleSelectFrame = (newFrame: FrameTemplate) => {
    setFrame({
      ...newFrame,
      slots: newFrame.slots.map((slot, index) => ({
        ...slot,
        photoId: frame.slots[index]?.photoId ?? null,
      })),
    });
  };

  const handleReset = () => {
    setSelectedFilter(0);
    setStrength(100);
    setStamps([]);
    setActiveId(undefined);
    setFrame(initialFrame);
    setTab(0);
  };

  const handleSave = async () => {
    const canvas = previewRef.current;
    if (!complete || !ready || !canvas) return;
    setIsSaving(true);
    setSaved(false);
    try {
      const blob = await canvasToJpgBlob(await stampPrint(canvas, stamps), 0.95);
      const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      downloadBlob(blob, `파천네컷_${date}.jpg`);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      alert('사진 저장 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="editor">
      <header>
        <button onClick={() => { if (saved || confirm('처음으로 돌아가면 지금 사진이 사라져요. 돌아갈까요?')) onBack(); }}><ArrowLeft /> 처음으로</button>
        <h1 className="font-display">파천네컷</h1>
        <button onClick={handleReset}><RotateCcw /> 초기화</button>
      </header>
      <div className="edit-layout">
        <div className="result-print">
          <canvas ref={previewRef} aria-label="네컷 미리보기" />
          {stamps.map(s => (
            <button key={s.id} className="stamp" aria-label={stickers[s.kind].name + ' 스티커'}
              aria-pressed={tab === 3 && activeId === s.id}
              style={{left: s.x/FRAME_W*100+'%', top: s.y/FRAME_H*100+'%', width: 'max(48px, '+s.size/FRAME_W*100+'%)'}}
              onClick={() => { setTab(3); setActiveId(s.id); }}
              onPointerDown={e => {
                const point = printPoint(e);
                drag.current = {pointer: e.pointerId, id: s.id, dx: s.x-point.x, dy: s.y-point.y};
                e.currentTarget.setPointerCapture(e.pointerId);
                setActiveId(s.id);
                setTab(3);
              }}
              onPointerMove={e => {
                const d = drag.current;
                if (!d || d.pointer !== e.pointerId || d.id !== s.id) return;
                const point = printPoint(e);
                updateStamp(s.id, {x: point.x + d.dx, y: point.y + d.dy});
              }}
              onLostPointerCapture={() => { drag.current = undefined; }}>
              <img draggable={false} src={stickers[s.kind].src} alt="" style={{width: s.size/FRAME_W*100+'cqw', transform: 'rotate('+s.angle+'deg)'}} />
            </button>
          ))}
          {failed && <button className="retry" onClick={() => setRetry(retry+1)}>불러오기 실패 · 다시 시도</button>}
        </div>

        <section className="tools">
          <nav aria-label="편집 도구">
            {tabs.map(({name, icon: Icon}, i) =>
              <button key={name} aria-pressed={tab === i} onClick={() => setTab(i)}><Icon />{name}</button>)}
          </nav>

          <div className="options">
            {tab === 0 && (album ? <>
              <p>화살표를 눌러 사진 순서를 바꿔요</p>
              <div className="album-order">
                {frame.slots.map((slot, i) => (
                  <Fragment key={i}>
                    <img src={photos.find(p => p.id === slot.photoId)?.src} alt={`${i+1}번 사진`} style={{filter: activeFilterCss}} />
                    {i < frame.slots.length-1 && <button aria-label={`${i+1}번과 ${i+2}번 바꾸기`} onClick={() => swap(i)}><ArrowLeftRight /></button>}
                  </Fragment>
                ))}
              </div>
            </> : <>
              <p aria-live="polite"><strong>{picked.length} / {frame.slots.length}</strong> · {complete ? '번호를 다시 누르면 취소돼요' : '원하는 순서로 선택 · 다시 누르면 취소'}</p>
              <div className="takes">
                {photos.map((photo, i) => {
                  const rank = picked.indexOf(photo.id) + 1;
                  return (
                    <button key={photo.id} aria-label={`사진 ${i+1}${rank ? ', 선택 순서 ' + rank : ''}`}
                      aria-pressed={rank > 0} disabled={complete && !rank}
                      onClick={() => togglePhoto(photo.id)}>
                      <img src={photo.src} alt="" style={{filter: activeFilterCss}} />
                      {rank > 0 && <span>{rank}</span>}
                    </button>
                  );
                })}
              </div>
            </>)}
            {tab === 1 && <>
              <p>{frame.name}</p>
              <div className="choices">
                {builtinFrames.map(f => <button key={f.id} title={f.name} aria-pressed={frame.id === f.id}
                  onClick={() => handleSelectFrame(f)}>
                  {f.overlayUrl ? <img src={f.overlayUrl} alt={f.name} /> : f.name}
                </button>)}
              </div>
            </>}
            {tab === 2 && <>
              <div className="choices tones">
                {filters.map((f,i) => <button key={f.name} aria-pressed={selectedFilter === i}
                  onClick={() => { setSelectedFilter(i); setStrength(100); }}>
                  <img src={photos.find(p => p.id === frame.slots[0].photoId)?.src ?? photos[0]?.src} alt="" style={{filter: filterCss(i,100)}} />
                  {f.name}
                </button>)}
              </div>
              <label>강도<input type="range" min="0" max="100" disabled={!selectedFilter} value={selectedFilter ? strength : 0}
                onChange={e => setStrength(+e.target.value)} /><output>{selectedFilter ? strength : 0}%</output></label>
            </>}
            {tab === 3 && <>
              <p>{active ? '사진 위에서 스티커를 끌어 옮겨요' : '붙일 스티커를 골라요'}</p>
              <div className="choices stickers">
                {stickers.map((s,i) => <button key={s.name} onClick={() => addStamp(i)}><img src={s.src} alt={s.name} /></button>)}
              </div>
              {active && <div className="adjust">
                <label>크기<input type="range" min="100" max="450" value={active.size}
                  onChange={e => updateStamp(active.id, {size: +e.target.value})} /></label>
                <label>회전<input type="range" min="-180" max="180" value={active.angle}
                  onChange={e => updateStamp(active.id, {angle: +e.target.value})} /></label>
                <button aria-label="스티커 삭제" onClick={() => {
                  setStamps(stamps.filter(s => s.id !== active.id));
                  setActiveId(undefined);
                }}><Trash2 /></button>
              </div>}
            </>}
          </div>

          <footer>
            {!album && <button onClick={() => { if (confirm('지금 사진을 지우고 다시 촬영할까요?')) onRetake(); }}>다시 촬영</button>}
            <button className="save" disabled={!complete || !ready || isSaving} onClick={handleSave}>
              {saved ? <Check /> : <Download />}{!complete ? `${frame.slots.length - picked.length}장 더 선택` : saved ? '저장 완료!' : isSaving ? '저장 중…' : '사진 저장하기'}
            </button>
          </footer>
        </section>
      </div>
    </main>
  );
}
