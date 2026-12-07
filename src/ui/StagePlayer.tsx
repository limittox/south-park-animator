import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import type { KitSet } from '../episode/types';
import { audioCues, locate, sampleEpisode, type ActorFrame, type CompiledEpisode } from '../episode/timeline';
import { PlaybackEngine } from '../audio/engine';
import type { VoicedLine } from '../audio/voices';
import { FrameSvg } from '../render/FrameSvg';
import { pieceBounds } from '../sets/kit';
import { grabFrame, loadScreenVideo, loopTime, seekFrame } from '../render/screenVideo';

export interface PlayerHandle {
  seek: (t: number) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  time: () => number;
}

interface Props {
  compiled: CompiledEpisode;
  lines: ReadonlyMap<string, VoicedLine>;
  subtitles: boolean | 'pop';
  /** Play the music and ambience. */
  soundtrack: boolean;
  /** Show the 9:16 phone framing. */
  vertical: boolean;
  editing: 'actors' | 'set';
  selectedActor: string | null;
  onSelectActor: (id: string | null) => void;
  onLocate: (loc: { scene: number; beat: number }) => void;
  onDragActor: (scene: number, castId: string, sceneT: number, x: number, depth: number) => void;
  onDragPiece: (scene: number, pieceId: string, x: number, y: number) => void;
  /** Extra controls on the right of the transport bar. */
  tools?: ReactNode;
}

/** The picture of the video on the scene's TV at scene time `t`: it plays along while the episode plays and seeks when it's paused. */
function useScreenImage(id: string | undefined, t: number, playing: boolean): string | undefined {
  const [loaded, setLoaded] = useState<{ id: string; el: HTMLVideoElement } | null>(null);
  // Every picture remembers which video it came from, so one scene's video never shows in the next scene.
  const [still, setStill] = useState<{ id: string; src?: string }>();
  // While playing, each tick grabs the picture the next tick draws, so the player isn't rendered twice a frame.
  const shot = useRef<{ id: string; src?: string } | undefined>(undefined);
  const video = loaded && loaded.id === id ? loaded.el : null;
  useEffect(() => {
    if (!id) return;
    let live = true;
    void loadScreenVideo(id).then((el) => live && el && setLoaded({ id, el }));
    return () => {
      live = false;
    };
  }, [id]);
  // Whatever was playing stops when its scene is over.
  useEffect(() => () => loaded?.el.pause(), [loaded]);
  useEffect(() => {
    if (!video || !id) {
      loaded?.el.pause();
      return;
    }
    if (playing) {
      if (video.paused) void video.play().catch(() => undefined);
      // The audio clock runs the show: pull the video back when it wanders.
      if (Math.abs(video.currentTime - loopTime(video, t)) > 0.3) video.currentTime = loopTime(video, t);
      shot.current = { id, src: grabFrame(video) };
      return;
    }
    video.pause();
    let live = true;
    void seekFrame(video, t).then((src) => live && setStill({ id, src }));
    return () => {
      live = false;
    };
  }, [video, id, loaded, t, playing]);
  const mine = (p?: { id: string; src?: string }) => (p && p.id === id ? p.src : undefined);
  return playing ? mine(shot.current) ?? mine(still) : mine(still);
}

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export const StagePlayer = forwardRef<PlayerHandle, Props>(function StagePlayer(
  { compiled, lines, subtitles, soundtrack, vertical, editing, selectedActor, onSelectActor, onLocate, onDragActor, onDragPiece, tools },
  ref,
) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const engine = useRef(new PlaybackEngine());
  const svgRef = useRef<SVGSVGElement>(null);
  const tRef = useRef(t);
  tRef.current = t;
  const duration = compiled.duration;

  const fallbackText = useCallback(
    (beatId: string) => {
      for (const sc of compiled.scenes) for (const b of sc.beats) if (b.beat.id === beatId) return b.beat.text ?? null;
      return null;
    },
    [compiled],
  );

  const startAt = useCallback(
    (from: number) => {
      const t0 = from >= duration - 0.05 ? 0 : from;
      engine.current.start(t0, audioCues(compiled, soundtrack), lines, fallbackText);
      setT(t0);
      setPlaying(true);
    },
    [compiled, lines, fallbackText, duration],
  );
  const pause = useCallback(() => {
    engine.current.stop();
    setPlaying(false);
  }, []);
  const seek = useCallback(
    (to: number) => {
      const x = Math.max(0, Math.min(duration, to));
      if (playing) startAt(x);
      else setT(x);
    },
    [playing, startAt, duration],
  );

  useImperativeHandle(ref, () => ({ seek, play: () => startAt(tRef.current), pause, toggle: () => (playing ? pause() : startAt(tRef.current)), time: () => tRef.current }), [
    seek,
    startAt,
    pause,
    playing,
  ]);

  // The audio clock drives the picture.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const now = engine.current.now();
      if (now >= duration) {
        engine.current.stop();
        setPlaying(false);
        setT(duration);
        return;
      }
      setT(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration]);

  // Edits while playing: reschedule the sound from where we are.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (engine.current.playing) engine.current.start(engine.current.now(), audioCues(compiled, soundtrack), lines, fallbackText);
  }, [compiled, lines, fallbackText, soundtrack]);

  useEffect(() => () => engine.current.stop(), []);
  useEffect(() => {
    if (t > duration) setT(duration);
  }, [t, duration]);

  const loc = useMemo(() => locate(compiled, t), [compiled, t]);
  const lastLoc = useRef('');
  useEffect(() => {
    const key = `${loc.scene}:${loc.beat}`;
    if (key !== lastLoc.current) {
      lastLoc.current = key;
      onLocate(loc);
    }
  }, [loc, onLocate]);

  // Space to play/pause, arrows to step.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (playing) pause();
        else startAt(tRef.current);
      } else if (e.key === 'ArrowRight' && !e.ctrlKey) seek(tRef.current + (e.shiftKey ? 5 : 1));
      else if (e.key === 'ArrowLeft' && !e.ctrlKey) seek(tRef.current - (e.shiftKey ? 5 : 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, pause, startAt, seek]);

  const frame = useMemo(() => sampleEpisode(compiled, t), [compiled, t]);
  const sceneFrame = frame?.kind === 'scene' ? frame : null;
  const setEdit = editing === 'set' && !playing && sceneFrame?.scene.scene.set.kind === 'kit';
  const screenImage = useScreenImage(sceneFrame?.scene.scene.screenVideo?.id, sceneFrame?.t ?? 0, playing);

  /* ---- dragging ---- */
  const drag = useRef<{ kind: 'actor' | 'piece'; id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const toScene = (e: React.PointerEvent) => {
    const m = svgRef.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const startDrag = (kind: 'actor' | 'piece', id: string, ox: number, oy: number) => (e: React.PointerEvent) => {
    // A split screen is two sets in one frame, so stage positions don't map to the pointer.
    if (playing || !sceneFrame || sceneFrame.split) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = toScene(e);
    drag.current = { kind, id, dx: ox - p.x, dy: oy - p.y, moved: false };
    if (kind === 'actor') onSelectActor(id);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !sceneFrame) return;
    const p = toScene(e);
    d.moved = true;
    const x = p.x + d.dx;
    const y = p.y + d.dy;
    if (d.kind === 'actor') onDragActor(sceneFrame.scene.index, d.id, sceneFrame.t, x, (sceneFrame.scene.groundY - y) / 90);
    else onDragPiece(sceneFrame.scene.index, d.id, x, y);
  };
  const endDrag = () => {
    drag.current = null;
  };

  const renderActor = (a: ActorFrame, node: ReactNode) => (
    <g
      className={`actor-hit${playing ? '' : ' editable'}${selectedActor === a.castId ? ' selected' : ''}`}
      onPointerDown={editing === 'actors' ? startDrag('actor', a.castId, a.x, a.y) : undefined}
    >
      {selectedActor === a.castId && !playing && <ellipse cx={a.x} cy={a.y + 4} rx={110 * a.scale} ry={18 * a.scale} className="actor-ring" />}
      {node}
    </g>
  );

  const pieceOverlay =
    setEdit && sceneFrame ? (
      <g>
        {(sceneFrame.scene.scene.set as KitSet).pieces.map((p) => {
          const b = pieceBounds(sceneFrame.scene.scene.set as KitSet, p);
          return (
            <rect
              key={p.id}
              className="piece-handle"
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              onPointerDown={startDrag('piece', p.id, p.x, b.y + b.h)}
            >
              <title>{p.type}</title>
            </rect>
          );
        })}
      </g>
    ) : null;

  /* ---- scrubber ---- */
  const barRef = useRef<HTMLDivElement>(null);
  const scrubbing = useRef(false);
  const scrubTo = (e: React.PointerEvent) => {
    const r = barRef.current?.getBoundingClientRect();
    if (!r) return;
    seek(((e.clientX - r.left) / r.width) * duration);
  };

  return (
    <div className="player">
      <div className={`stage-frame${setEdit ? ' set-edit' : vertical ? ' vertical' : ''}`}>
        <FrameSvg
          frame={frame}
          subtitles={subtitles}
          vertical={vertical}
          renderActor={renderActor}
          sceneOverlay={pieceOverlay}
          freeCamera={setEdit}
          screenImage={screenImage}
          className="stage-svg"
          onPointerMove={onMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerDown={() => !playing && onSelectActor(null)}
          svgRef={svgRef}
        />
        {!playing && t === 0 && (
          <button className="big-play" onClick={() => startAt(0)} aria-label="Play episode">
            ▶
          </button>
        )}
      </div>
      <div className="transport">
        <button className="btn play-btn" onClick={() => (playing ? pause() : startAt(t))} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? '❚❚' : '▶'}
        </button>
        <span className="time">
          {fmt(t)} / {fmt(duration)}
        </span>
        <div
          className="scrub"
          ref={barRef}
          onPointerDown={(e) => {
            scrubbing.current = true;
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
            scrubTo(e);
          }}
          onPointerMove={(e) => scrubbing.current && scrubTo(e)}
          onPointerUp={() => (scrubbing.current = false)}
          role="slider"
          aria-label="Playhead"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(t)}
          tabIndex={0}
        >
          {compiled.titleDuration > 0 && <div className="seg title-seg" style={{ left: 0, width: `${(compiled.titleDuration / duration) * 100}%` }} />}
          {compiled.scenes.map((sc) => (
            <div
              key={sc.scene.id}
              className={`seg${loc.scene === sc.index && t >= compiled.titleDuration ? ' cur' : ''}`}
              style={{ left: `${(sc.start / duration) * 100}%`, width: `${(sc.duration / duration) * 100}%` }}
              title={sc.scene.title}
            >
              {sc.beats
                .filter((b) => b.beat.text)
                .map((b) => (
                  <i key={b.beat.id} style={{ left: `${(b.start / sc.duration) * 100}%` }} />
                ))}
            </div>
          ))}
          <div className="head" style={{ left: `${(t / Math.max(0.001, duration)) * 100}%` }} />
        </div>
        {tools}
      </div>
    </div>
  );
});
