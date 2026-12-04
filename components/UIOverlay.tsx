import React, { useState, useRef, useEffect } from 'react';
import {
  Music,
  VolumeX,
  X,
  Upload,
  Trash2,
  Plus,
  Sparkles,
  Heart,
  Orbit,
  Trees,
  Maximize2,
  Minimize2,
  RotateCcw,
  Lock,
  Check,
  Image as ImageIcon,
  Palette,
  ChevronLeft,
  ChevronRight,
  Images,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AppMode, Gesture, HandData, SceneConfig, TelemetryData, ThemeId, ThemePalette } from '../types';
import {
  DIGIT_GESTURE_HINT,
  GESTURE_LABEL_CN,
  LOVE_SEQUENCE,
  MODE_META,
  THEME_LIST,
} from '../constants';

interface Props {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  gesture: Gesture;
  handRef: React.MutableRefObject<HandData>;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  config: SceneConfig;
  setConfig: React.Dispatch<React.SetStateAction<SceneConfig>>;
  onSelectTheme: (id: ThemeId) => void;
  onResetDefaults: () => void;
  theme: ThemePalette;
  telemetry: TelemetryData;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  galleryImages: string[];
  userImageCount: number;
  hasRemovedDefaults: boolean;
  onRestoreDefaults: () => void;
  onRemoveImage: (url: string) => void;
  audioName?: string;
  onAudioUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handTrackingEnabled: boolean;
  onToggleHandTracking: () => void;
  loveLockActive: boolean;
  loveLockStep: number;
  loveUnlocked: boolean;
  onToggleLoveLock: () => void;
  onManualLockStep: () => void;
  // Two-hand heart color switch + celebration banner
  onTriggerHeartTheme: () => void;
  themeToast: string | null;
  // Silky 3D left/right swipe photo carousel
  visibleGalleryImages: string[];
  carouselOpen: boolean;
  activePhotoIndex: number;
  carouselDragOffsetRef: React.MutableRefObject<number>;
  carouselDraggingRef: React.MutableRefObject<boolean>;
  onToggleCarousel: () => void;
  onCloseCarousel: () => void;
  onSwipePhoto: (direction: 'prev' | 'next') => void;
  onJumpPhoto: (index: number) => void;
}

const MODE_BUTTONS: { mode: AppMode; label: string; Icon: React.ComponentType<{ size?: number }> }[] = [
  { mode: AppMode.TREE, label: '圣诞树', Icon: Trees },
  { mode: AppMode.GALAXY, label: '星河', Icon: Orbit },
  { mode: AppMode.RING_TEXT, label: '星环祝福', Icon: Sparkles },
  { mode: AppMode.HEART, label: '星心相册', Icon: Heart },
  { mode: AppMode.LOVE_520, label: '520', Icon: Sparkles },
  { mode: AppMode.LOVE_1314, label: '1314', Icon: Sparkles },
  { mode: AppMode.LOVE_5201314, label: '5201314', Icon: Heart },
];

const SliderRow: React.FC<{
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  accent: string;
  onChange: (val: number) => void;
}> = ({ label, valueLabel, min, max, step, value, accent, onChange }) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(max - min, 1)) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-[11px]">
        <span className="text-slate-100/80">{label}</span>
        <span className="text-slate-200/80 tabular-nums font-medium">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
        style={{
          accentColor: accent,
          background: `linear-gradient(to right, ${accent} ${pct}%, rgba(255,255,255,0.14) ${pct}%)`,
        }}
      />
    </div>
  );
};

const ColorChip: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="flex flex-col items-center gap-1 cursor-pointer group">
    <span
      className="w-7 h-7 rounded-full border border-white/25 overflow-hidden shadow-inner transition-transform group-hover:scale-110 relative"
      style={{ background: value, boxShadow: `0 0 10px ${value}55` }}
    >
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
      />
    </span>
    <span className="text-[10px] text-slate-200/70 whitespace-nowrap">{label}</span>
  </label>
);

const CheckToggle: React.FC<{
  label: string;
  checked: boolean;
  accent: string;
  onChange: (v: boolean) => void;
}> = ({ label, checked, accent, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="flex items-center gap-2 text-[11px] text-slate-100/85 hover:text-white transition-colors cursor-pointer py-0.5"
  >
    <span
      className="w-3.5 h-3.5 rounded-[4px] flex items-center justify-center border transition-all"
      style={
        checked
          ? {
              background: `${accent}44`,
              borderColor: accent,
              color: '#ffffff',
            }
          : {
              background: 'rgba(255, 255, 255, 0.03)',
              borderColor: 'rgba(255, 255, 255, 0.22)',
              color: 'transparent',
            }
      }
    >
      <Check size={10} strokeWidth={3} />
    </span>
    <span>{label}</span>
  </button>
);

const UIOverlay: React.FC<Props> = ({
  mode,
  setMode,
  gesture,
  handRef,
  isPlaying,
  setIsPlaying,
  config,
  setConfig,
  onSelectTheme,
  onResetDefaults,
  theme,
  telemetry,
  onImageUpload,
  galleryImages,
  userImageCount,
  hasRemovedDefaults,
  onRestoreDefaults,
  onRemoveImage,
  audioName,
  onAudioUpload,
  handTrackingEnabled,
  onToggleHandTracking,
  loveLockActive,
  loveLockStep,
  loveUnlocked,
  onToggleLoveLock,
  onManualLockStep,
  onTriggerHeartTheme,
  themeToast,
  visibleGalleryImages,
  carouselOpen,
  activePhotoIndex,
  carouselDragOffsetRef,
  carouselDraggingRef,
  onToggleCarousel,
  onCloseCarousel,
  onSwipePhoto,
  onJumpPhoto,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const cursorElRef = useRef<HTMLDivElement>(null);
  const swipePointerRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    startTs: number;
  }>({ active: false, pointerId: -1, startX: 0, startY: 0, lastX: 0, startTs: 0 });
  const lastWheelTsRef = useRef(0);

  useEffect(() => {
    if (!handTrackingEnabled) return;
    let rafId = 0;
    const syncCursor = () => {
      const el = cursorElRef.current;
      const hand = handRef.current;
      if (el) {
        if (hand.isPresent) {
          el.style.opacity = '1';
          el.style.transform = `translate3d(${hand.x * window.innerWidth}px, ${hand.y * window.innerHeight}px, 0) translate(-50%, -50%)`;
        } else {
          el.style.opacity = '0';
        }
      }
      rafId = requestAnimationFrame(syncCursor);
    };
    rafId = requestAnimationFrame(syncCursor);
    return () => cancelAnimationFrame(rafId);
  }, [handTrackingEnabled, handRef]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const setField = <K extends keyof SceneConfig>(key: K, value: SceneConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const meta = MODE_META[mode];
  const expectedDigit = LOVE_SEQUENCE[loveLockStep] ?? '4';
  const accent = config.treeColor1 || theme.ringColor;
  const photoTotal = Math.max(visibleGalleryImages.length, 1);

  const handleSwipePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    swipePointerRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      startTs: performance.now(),
    };
    carouselDraggingRef.current = true;
  };

  const handleSwipePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = swipePointerRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    st.lastX = e.clientX;
    const dx = e.clientX - st.startX;
    // 1:1 smooth elastic drag offset across 3D Cover-Flow cards
    const pxPerCard = Math.max(180, Math.min(280, window.innerWidth * 0.24));
    carouselDragOffsetRef.current = -dx / pxPerCard;
  };

  const finishSwipePointer = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const st = swipePointerRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    st.active = false;
    carouselDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {}

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const dt = Math.max(16, performance.now() - st.startTs);
    const vx = dx / dt;
    const pxPerCard = Math.max(180, Math.min(280, window.innerWidth * 0.24));

    if (!cancelled) {
      if (dx < -46 || vx < -0.32) {
        // C1-continuous handoff: shift dragOffset by -1 as activePhotoIndex increments by +1
        carouselDragOffsetRef.current = -dx / pxPerCard - 1;
        onSwipePhoto('next');
        return;
      }
      if (dx > 46 || vx > 0.32) {
        carouselDragOffsetRef.current = -dx / pxPerCard + 1;
        onSwipePhoto('prev');
        return;
      }
      // Clean quick tap without dragging: tap left/right side flips directly to neighbor card, tap outer margins closes
      if (Math.abs(dx) < 9 && Math.abs(dy) < 9 && dt < 260) {
        const rx = e.clientX / Math.max(window.innerWidth, 1);
        const ry = e.clientY / Math.max(window.innerHeight, 1);
        if (ry < 0.18 || ry > 0.80) {
          onCloseCarousel();
        } else if (rx < 0.34) {
          onSwipePhoto('prev');
        } else if (rx > 0.66) {
          onSwipePhoto('next');
        }
      }
    }
  };

  const handleSwipeWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const now = performance.now();
    if (now - lastWheelTsRef.current < 210) return;
    const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primaryDelta) < 12) return;
    lastWheelTsRef.current = now;
    onSwipePhoto(primaryDelta > 0 ? 'next' : 'prev');
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-4 md:p-6 select-none">
      {/* SHARED MULTI-PHOTO FILE INPUT (accessible from both Control Panel & Swipe Carousel bar) */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={onImageUpload}
        className="hidden"
        multiple
        accept="image/*"
      />

      {/* FULL-STAGE 1:1 SILKY SWIPE CAPTURE LAYER WHEN 3D PHOTO CAROUSEL IS OPEN */}
      {carouselOpen && (
        <div
          className="fixed inset-0 z-10 pointer-events-auto cursor-grab active:cursor-grabbing touch-none"
          onPointerDown={handleSwipePointerDown}
          onPointerMove={handleSwipePointerMove}
          onPointerUp={(e) => finishSwipePointer(e, false)}
          onPointerCancel={(e) => finishSwipePointer(e, true)}
          onWheel={handleSwipeWheel}
          aria-label="左右滑动切换照片"
        />
      )}
      {/* Hand Reticle Cursor */}
      {handTrackingEnabled && (
        <div
          ref={cursorElRef}
          className="fixed top-0 left-0 pointer-events-none z-50 transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          <div
            className="rounded-full flex items-center justify-center transition-all duration-150"
            style={{
              width: gesture === Gesture.PINCH ? 44 : 28,
              height: gesture === Gesture.PINCH ? 44 : 28,
              border: `1.5px solid ${gesture === Gesture.PINCH ? '#f9a8d4' : accent}`,
              boxShadow: `0 0 18px ${gesture === Gesture.PINCH ? 'rgba(244,114,182,0.55)' : `${accent}88`}`,
              background: gesture === Gesture.PINCH ? 'rgba(244,114,182,0.12)' : `${accent}18`,
            }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-white" />
          </div>
        </div>
      )}

      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-4 relative z-30">
        {/* Top-Left Brand + Poetic Dedication */}
        <div className="pointer-events-auto hidden sm:block">
          <h1
            className="font-display italic text-2xl md:text-[28px] font-medium tracking-wide leading-none"
            style={{
              color: theme.particleCore,
              textShadow: `0 0 26px ${accent}77`,
            }}
          >
            Merry Christmas
          </h1>
          <p className="text-[11px] mt-1.5 tracking-[0.22em] text-slate-200/70 max-w-xs truncate">
            {mode === AppMode.LOVE_5201314 ? config.loveMessage : `${theme.name} · 专属冬日星河`}
          </p>
        </div>

        {/* Top-Center Status Pill & 5201314 Constellation Password Bar */}
        <div className="pointer-events-auto mx-auto sm:absolute sm:left-1/2 sm:-translate-x-1/2 sm:top-0 flex flex-col items-center gap-2">
          <div
            className="flex items-center gap-2.5 px-4 py-1.5 rounded-full backdrop-blur-xl text-xs tracking-wider"
            style={{
              background: 'rgba(6, 12, 28, 0.68)',
              border: `1px solid ${accent}44`,
              boxShadow: '0 8px 28px rgba(1, 5, 18, 0.5)',
              color: '#f0f8ff',
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse"
              style={{
                background: loveLockActive ? '#f9a8d4' : accent,
                boxShadow: `0 0 10px ${loveLockActive ? '#f472b6' : accent}`,
              }}
            />
            <span className="font-medium">
              {loveLockActive
                ? '5201314 爱的密码解锁中'
                : mode === AppMode.LOVE_5201314
                ? `爱你手势 · ${config.finaleLabel}`
                : meta.gestureLabel}
            </span>
          </div>

          {/* Two-Hand Heart Color-Change & Reindeer Run Celebration Toast */}
          {themeToast && (
            <div
              className="px-3 py-1 rounded-full backdrop-blur-2xl text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap animate-in fade-in slide-in-from-top-2"
              style={{
                background: `linear-gradient(135deg, ${accent}38, rgba(6,12,28,0.88))`,
                border: `1px solid ${accent}88`,
                boxShadow: `0 0 24px ${accent}55`,
                color: '#ffffff',
              }}
            >
              <Heart size={11} fill={accent} color={accent} />
              <span>{themeToast}</span>
            </div>
          )}

          {loveLockActive && (
            <div
              className="rounded-2xl px-3.5 py-2 backdrop-blur-2xl flex flex-col items-center gap-1.5 animate-in fade-in slide-in-from-top-4 mt-1 max-w-[350px]"
              style={{
                background: 'rgba(6, 12, 30, 0.88)',
                border: `1px solid ${accent}55`,
                boxShadow: '0 14px 36px rgba(1, 4, 16, 0.65)',
              }}
            >
              <div className="flex items-center gap-1">
                {LOVE_SEQUENCE.map((digit, idx) => {
                  const unlocked = idx < loveLockStep;
                  const current = idx === loveLockStep;
                  return (
                    <React.Fragment key={`${digit}-${idx}`}>
                      {idx === 3 && <span className="text-slate-300/45 text-xs px-0.5">·</span>}
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-semibold transition-all duration-300"
                        style={
                          unlocked
                            ? {
                                background: `linear-gradient(135deg, ${accent}88, ${theme.particleAccent}88)`,
                                border: '1px solid rgba(255,255,255,0.85)',
                                color: '#ffffff',
                                boxShadow: `0 0 14px ${accent}88`,
                              }
                            : current
                            ? {
                                background: `${accent}26`,
                                border: `1.5px solid ${accent}`,
                                color: '#ffffff',
                              }
                            : {
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.16)',
                                color: 'rgba(255,255,255,0.35)',
                              }
                        }
                      >
                        {digit}
                      </span>
                    </React.Fragment>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-100/80">
                <span>
                  下一步：<strong className="text-white">{DIGIT_GESTURE_HINT[expectedDigit]}</strong>
                </span>
                <button
                  type="button"
                  onClick={onManualLockStep}
                  className="px-2 py-0.5 rounded-full text-[10px] text-white cursor-pointer"
                  style={{ background: `${accent}40` }}
                >
                  模拟 {expectedDigit}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* TOP-RIGHT STUDIO CONTROL CLUSTER */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 z-30">
          <div className="flex items-center gap-2.5 text-[10px] text-slate-200/65 tabular-nums">
            <span>FPS <strong className="text-white/90 font-medium">{telemetry.fps ?? '--'}</strong></span>
            <span className="opacity-30">|</span>
            <span>粒子 <strong className="text-white/90 font-medium">{(config.particleCount / 1000).toFixed(0)}k</strong></span>
            <span className="opacity-30">|</span>
            <span>延迟 <strong className="text-white/90 font-medium">{telemetry.latencyMs ? `${telemetry.latencyMs}ms` : 'N/A'}</strong></span>
          </div>

          <div className="flex items-center gap-3 text-[10px] text-slate-200/55">
            <span>本地运行 · 照片不上传</span>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="flex items-center gap-1 text-slate-100/80 hover:text-white transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
              <span>{isFullscreen ? '退出全屏' : '全屏体验'}</span>
            </button>
          </div>

          {/* Action Pill Row */}
          <div className="flex items-center gap-1.5 mt-0.5">
            <button
              type="button"
              onClick={onToggleHandTracking}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium border backdrop-blur-xl transition-all cursor-pointer"
              style={
                handTrackingEnabled
                  ? {
                      background: accent,
                      borderColor: '#ffffffcc',
                      color: '#030816',
                      boxShadow: `0 0 20px ${accent}77`,
                    }
                  : {
                      background: `${accent}26`,
                      borderColor: `${accent}77`,
                      color: '#f0f8ff',
                    }
              }
            >
              {handTrackingEnabled ? '停止手势' : '开启手势'}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowGuide((v) => !v);
                setShowGallery(false);
              }}
              className="px-3 py-1.5 rounded-full text-xs border backdrop-blur-xl transition-all cursor-pointer"
              style={
                showGuide
                  ? { background: `${accent}36`, borderColor: accent, color: '#ffffff' }
                  : { background: 'rgba(6,12,28,0.68)', borderColor: 'rgba(255,255,255,0.2)', color: 'rgba(240,248,255,0.85)' }
              }
            >
              手势指南
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSettings((v) => !v);
                setShowGuide(false);
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs border backdrop-blur-xl transition-all cursor-pointer"
              style={
                showSettings
                  ? { background: `${accent}36`, borderColor: accent, color: '#ffffff' }
                  : { background: 'rgba(6,12,28,0.68)', borderColor: 'rgba(255,255,255,0.2)', color: 'rgba(240,248,255,0.85)' }
              }
            >
              <Palette size={12} />
              <span>调色与设置</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              title={isPlaying ? '暂停音乐' : '播放音乐'}
              className="w-8 h-8 rounded-full flex items-center justify-center border backdrop-blur-xl transition-all cursor-pointer"
              style={
                isPlaying
                  ? { background: `${accent}2c`, borderColor: `${accent}77`, color: '#ffffff' }
                  : { background: 'rgba(6,12,28,0.68)', borderColor: 'rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.55)' }
              }
            >
              {isPlaying ? <Music size={14} /> : <VolumeX size={14} />}
            </button>
          </div>

          <div className="text-[10px] text-slate-200/55 pr-1">
            {handTrackingEnabled ? `手势状态：${GESTURE_LABEL_CN[gesture]}` : '等待开启手势（或使用键盘 0–7）'}
          </div>

          {/* STUDIO SETTINGS + POPULAR COLOR PALETTE DRAWER */}
          {showSettings && (
            <div
              className="mt-1 w-[312px] rounded-2xl p-4 backdrop-blur-2xl animate-in fade-in slide-in-from-right-10 max-h-[74vh] overflow-y-auto custom-scrollbar space-y-4"
              style={{
                background: 'rgba(5, 10, 24, 0.9)',
                border: `1px solid ${accent}44`,
                boxShadow: '0 22px 54px rgba(1, 3, 12, 0.82)',
              }}
            >
              {/* 1. 热门主题调色盘（8 色一键换装） */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-white/85 tracking-wider">热门主题调色盘</span>
                  <span className="text-[10px] text-slate-300/60">{theme.name}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {THEME_LIST.map((t) => {
                    const active = config.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTheme(t.id)}
                        className="flex flex-col items-center gap-1 py-1.5 px-1 rounded-xl border transition-all cursor-pointer"
                        style={
                          active
                            ? {
                                background: `${t.ringColor}28`,
                                borderColor: t.ringColor,
                                boxShadow: `0 0 12px ${t.ringColor}40`,
                              }
                            : {
                                background: 'rgba(255,255,255,0.03)',
                                borderColor: 'rgba(255,255,255,0.1)',
                              }
                        }
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-white/30"
                          style={{
                            background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]} 52%, ${t.swatch[2]})`,
                          }}
                        />
                        <span className="text-[10px] text-slate-100/90 leading-none">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. 自由全要素调色器（树身、极光、礼盒、丝带、彩球） */}
              <div className="space-y-2 pt-2.5 border-t border-white/10">
                <div className="text-[11px] font-medium text-white/80 tracking-wider">自由配色（点色珠调色）</div>
                <div className="grid grid-cols-4 gap-y-2.5 gap-x-1 pt-0.5">
                  <ColorChip label="树身主色" value={config.treeColor1} onChange={(v) => setField('treeColor1', v)} />
                  <ColorChip label="树身深色" value={config.treeColor2} onChange={(v) => setField('treeColor2', v)} />
                  <ColorChip label="极光背景" value={config.auroraColor} onChange={(v) => setField('auroraColor', v)} />
                  <ColorChip label="彩球颜色" value={config.baubleColor} onChange={(v) => setField('baubleColor', v)} />
                  <ColorChip label="礼盒主色" value={config.boxColor1} onChange={(v) => setField('boxColor1', v)} />
                  <ColorChip label="礼盒副色" value={config.boxColor2} onChange={(v) => setField('boxColor2', v)} />
                  <ColorChip label="礼盒丝带" value={config.ribbonColor} onChange={(v) => setField('ribbonColor', v)} />
                </div>
              </div>

              {/* 3. 装饰与光效数量滑块 */}
              <div className="space-y-2.5 pt-2.5 border-t border-white/10">
                <div className="text-[11px] font-medium text-white/80 tracking-wider">挂饰数量与光效</div>

                <SliderRow
                  label="礼物盒数量"
                  valueLabel={`${config.boxCount} 个`}
                  min={0}
                  max={120}
                  step={4}
                  value={config.boxCount}
                  accent={accent}
                  onChange={(v) => setField('boxCount', v)}
                />

                <SliderRow
                  label="彩球数量"
                  valueLabel={`${config.baubleCount} 颗`}
                  min={0}
                  max={220}
                  step={4}
                  value={config.baubleCount}
                  accent={accent}
                  onChange={(v) => setField('baubleCount', v)}
                />

                <SliderRow
                  label="照片显示数量"
                  valueLabel={`${Math.min(config.photoCount, galleryImages.length)} / ${galleryImages.length} 张`}
                  min={1}
                  max={Math.max(12, galleryImages.length)}
                  step={1}
                  value={Math.min(config.photoCount, Math.max(12, galleryImages.length))}
                  accent={accent}
                  onChange={(v) => setField('photoCount', v)}
                />

                <SliderRow
                  label="树身亮度"
                  valueLabel={`${config.treeBrightness}%`}
                  min={50}
                  max={160}
                  step={5}
                  value={config.treeBrightness}
                  accent={accent}
                  onChange={(v) => setField('treeBrightness', v)}
                />

                <SliderRow
                  label="星云极光亮度"
                  valueLabel={`${config.nebulaBrightness}%`}
                  min={50}
                  max={160}
                  step={5}
                  value={config.nebulaBrightness}
                  accent={accent}
                  onChange={(v) => setField('nebulaBrightness', v)}
                />

                <SliderRow
                  label="柔光光晕"
                  valueLabel={`${config.bloomIntensity}%`}
                  min={30}
                  max={160}
                  step={5}
                  value={config.bloomIntensity}
                  accent={accent}
                  onChange={(v) => setField('bloomIntensity', v)}
                />

                <SliderRow
                  label="星芒闪烁"
                  valueLabel={`${config.sparkleIntensity}%`}
                  min={0}
                  max={160}
                  step={5}
                  value={config.sparkleIntensity}
                  accent={accent}
                  onChange={(v) => setField('sparkleIntensity', v)}
                />

                <SliderRow
                  label="实时镜头大小"
                  valueLabel={`${config.cameraScale}%`}
                  min={60}
                  max={160}
                  step={5}
                  value={config.cameraScale}
                  accent={accent}
                  onChange={(v) => setField('cameraScale', v)}
                />
              </div>

              {/* 4. 场景细节开关 */}
              <div className="space-y-1.5 pt-2.5 border-t border-white/10">
                <div className="text-[11px] font-medium text-white/80 tracking-wider">场景细节</div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  <CheckToggle label="树下冰环" checked={config.showGroundRings} accent={accent} onChange={(v) => setField('showGroundRings', v)} />
                  <CheckToggle label="前景星尘" checked={config.showSnow} accent={accent} onChange={(v) => setField('showSnow', v)} />
                  <CheckToggle label="枝头水晶" checked={config.showGarland} accent={accent} onChange={(v) => setField('showGarland', v)} />
                  <CheckToggle label="节日挂饰" checked={config.showOrnaments} accent={accent} onChange={(v) => setField('showOrnaments', v)} />
                  <CheckToggle label="照片炫光" checked={config.showPhotoGlow} accent={accent} onChange={(v) => setField('showPhotoGlow', v)} />
                  <CheckToggle label="浪漫心语" checked={config.showRomanticOverlay} accent={accent} onChange={(v) => setField('showRomanticOverlay', v)} />
                  <CheckToggle label="常驻小鹿" checked={config.reindeerAlwaysRun} accent={accent} onChange={(v) => setField('reindeerAlwaysRun', v)} />
                  <CheckToggle label="轻铃音" checked={config.enableChimes} accent={accent} onChange={(v) => setField('enableChimes', v)} />
                </div>
              </div>

              {/* 5. 5201314 场景标语、副标语与祝福语自由定制 */}
              <div className="space-y-2 pt-2.5 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-white/85 tracking-wider">5201314 标语与祝福语</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (carouselOpen) onCloseCarousel();
                      setMode(AppMode.LOVE_5201314);
                    }}
                    className="px-2 py-0.5 rounded-full text-[10px] border cursor-pointer transition-all hover:brightness-110"
                    style={{
                      background: `${accent}26`,
                      borderColor: `${accent}66`,
                      color: '#ffffff',
                    }}
                  >
                    预览 5201314
                  </button>
                </div>

                {/* Quick 1-click presets */}
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: '小故，5201314', sub: 'PYQ · I Love You' },
                    { label: 'PYQ，5201314', sub: '小故 · I Love You' },
                  ].map((preset) => {
                    const active = config.finaleLabel === preset.label;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setConfig((prev) => ({
                            ...prev,
                            finaleLabel: preset.label,
                            finaleSubtitle: preset.sub,
                          }));
                        }}
                        className="py-1.5 px-2 rounded-lg text-[11px] border transition-all cursor-pointer"
                        style={
                          active
                            ? { background: `${accent}30`, borderColor: accent, color: '#ffffff' }
                            : { background: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.14)', color: 'rgba(255,255,255,0.72)' }
                        }
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <label className="block space-y-0.5">
                    <span className="text-[10px] text-slate-300/70">主标语（3D 粒子主字，实时生效）</span>
                    <input
                      type="text"
                      maxLength={24}
                      value={config.finaleLabel}
                      onChange={(e) => setField('finaleLabel', e.target.value)}
                      placeholder="例如：小故，5201314"
                      aria-label="5201314 主标语"
                      className="w-full rounded-lg px-2.5 py-1.5 text-[11px] outline-none focus:ring-1"
                      style={{
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        color: '#f8fafc',
                      }}
                    />
                  </label>

                  <label className="block space-y-0.5">
                    <span className="text-[10px] text-slate-300/70">副标语 / 粒子祝福（3D 粒子副字）</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={config.finaleSubtitle}
                      onChange={(e) => setField('finaleSubtitle', e.target.value)}
                      placeholder="例如：PYQ · I Love You"
                      aria-label="5201314 副标语"
                      className="w-full rounded-lg px-2.5 py-1.5 text-[11px] outline-none focus:ring-1"
                      style={{
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        color: '#f8fafc',
                      }}
                    />
                  </label>

                  <label className="block space-y-0.5">
                    <span className="text-[10px] text-slate-300/70">场景浪漫祝福语（5201314 专属寄语）</span>
                    <input
                      type="text"
                      maxLength={60}
                      value={config.loveMessage}
                      onChange={(e) => setField('loveMessage', e.target.value)}
                      placeholder="输入写给她的专属告白祝福语…"
                      aria-label="5201314 祝福语"
                      className="w-full rounded-lg px-2.5 py-1.5 text-[11px] outline-none focus:ring-1"
                      style={{
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        color: '#f8fafc',
                      }}
                    />
                  </label>
                </div>

                {/* 6. 上传更多照片 + 相册管理 + 换歌 */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-white/85">回忆相册（最多 36 张）</span>
                    <span className="text-[10px] text-slate-300/65">已上传 {userImageCount} 张 · 共 {galleryImages.length} 张</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium border text-white cursor-pointer transition-all hover:brightness-110"
                    style={{
                      background: `linear-gradient(135deg, ${accent}48, ${config.treeColor2}55)`,
                      borderColor: `${accent}88`,
                      boxShadow: `0 0 16px ${accent}30`,
                    }}
                  >
                    <Plus size={14} /> 上传更多照片（支持多选）
                  </button>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowGallery((v) => !v)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] border text-white cursor-pointer"
                      style={{ borderColor: `${accent}55`, background: `${accent}1e` }}
                    >
                      <ImageIcon size={12} /> {showGallery ? '收起照片墙' : `管理照片 (${galleryImages.length})`}
                    </button>
                    {hasRemovedDefaults && (
                      <button
                        type="button"
                        onClick={onRestoreDefaults}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] border border-white/18 bg-white/[0.04] text-slate-100/85 hover:bg-white/10 cursor-pointer"
                      >
                        恢复默认图
                      </button>
                    )}
                    <input type="file" ref={audioInputRef} onChange={onAudioUpload} className="hidden" accept="audio/*" />
                    <button
                      type="button"
                      onClick={() => audioInputRef.current?.click()}
                      className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] border border-white/18 bg-white/[0.04] text-slate-100/85 hover:bg-white/10 cursor-pointer"
                      title={audioName || '更换背景音乐'}
                    >
                      <Upload size={11} /> 换歌
                    </button>
                  </div>

                  {showGallery && (
                    <div className="grid grid-cols-4 gap-1.5 pt-1 max-h-40 overflow-y-auto custom-scrollbar">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="继续添加更多照片"
                        className="aspect-square flex flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-white/35 text-white/80 hover:text-white hover:border-white/70 cursor-pointer text-[9px]"
                      >
                        <Plus size={14} />
                        <span>加照片</span>
                      </button>
                      {galleryImages.map((img, idx) => (
                        <div key={img + idx} className="relative group aspect-square rounded-lg overflow-hidden border border-white/15">
                          <img src={img} alt={`mem-${idx}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => onRemoveImage(img)}
                            title="删除此照片"
                            className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            style={{ background: 'rgba(3,8,22,0.72)', color: '#fda4af' }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onResetDefaults}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] border border-white/20 bg-white/[0.04] text-slate-100/85 hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw size={11} /> 恢复浪漫默认
                </button>
                <span className="text-[10px] text-slate-300/50">键盘 0–7 · 拖拽旋转</span>
              </div>
            </div>
          )}

          {/* GESTURE GUIDE PANEL */}
          {showGuide && (
            <div
              className="mt-1 w-[340px] rounded-2xl p-4 backdrop-blur-2xl animate-in fade-in slide-in-from-right-10 max-h-[72vh] overflow-y-auto custom-scrollbar"
              style={{
                background: 'rgba(5, 10, 24, 0.92)',
                border: `1px solid ${accent}44`,
                boxShadow: '0 20px 52px rgba(1, 4, 16, 0.8)',
              }}
            >
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-white/10">
                <h3 className="text-xs font-semibold text-white tracking-wider">双手 + 单手防混淆手势指南</h3>
                <button type="button" onClick={() => setShowGuide(false)} className="text-slate-300/60 hover:text-white cursor-pointer">
                  <X size={15} />
                </button>
              </div>
              <div className="space-y-2 text-[11px] text-slate-100/80 leading-relaxed">
                <div
                  className="rounded-xl p-2.5 border"
                  style={{ background: `${accent}18`, borderColor: `${accent}55` }}
                >
                  <div className="text-white font-medium mb-1">1. 双手合并比心（🫶）换色 + 圣诞小鹿奔跑</div>
                  <p className="text-slate-200/80">
                    双手食指指尖与大拇指指尖相对合成<strong>爱心轮廓</strong>，即可切换下一套热门配色，同时召唤<strong>4 只圣诞小鹿绕树奔跑</strong>并在树旁绽放<strong>同色系立体爱心</strong>。
                  </p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.05] border border-white/12">
                  <div className="text-white font-medium mb-1">2. 左右挥手 / 滑动丝滑选照</div>
                  <p className="text-slate-200/75">
                    单手水平<strong>向左 / 向右轻挥</strong>即可丝滑切换下一张 / 上一张 3D 照片；也支持鼠标/触屏 <strong>1:1 左右拖拽</strong>、滚轮或键盘 <strong>← / →</strong>。
                  </p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.05] border border-white/12">
                  <div className="text-white font-medium mb-1">3. 隔空 OK 捏合放大照片（独立不冲突）</div>
                  <p className="text-slate-200/75">
                    <strong>OK 捏合</strong>：拇指与食指相触，其余至少两指伸直。瞄准照片捏住即拉近特写，松开即优雅归位。
                  </p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.05] border border-white/12">
                  <div className="text-white font-medium mb-1">4. 5201314 爱的密码解锁仪式</div>
                  <p className="text-slate-200/75">
                    比出 <strong>爱你手势（拇指+食指+小指伸直，中指与无名指弯曲）</strong>，依次比出 <strong>5 → 2 → 0 → 1 → 3 → 1 → 4</strong> 伴随轻铃音点亮七颗星辰，终章绽放 <strong>{config.finaleLabel}</strong> 专属告白星海。
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px] pt-1">
                  <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10"><strong className="text-white block">握拳（0）</strong><span>聚合成星河圣诞树</span></div>
                  <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10"><strong className="text-white block">食指（1）</strong><span>520 心形星光</span></div>
                  <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10"><strong className="text-white block">剪刀手（2）</strong><span>Merry Christmas 双星环</span></div>
                  <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10"><strong className="text-white block">三指（3）</strong><span>1314 莫比乌斯星轨</span></div>
                  <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10"><strong className="text-white block">四指收拇（4）</strong><span>水晶爱心 + 回忆墙</span></div>
                  <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10"><strong className="text-white block">五指张开（5）</strong><span>四旋臂漫天星河</span></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SILKY 3D PHOTO CAROUSEL SIDE ARROWS & FILMSTRIP CONTROLS */}
      {carouselOpen && (
        <>
          <button
            type="button"
            onClick={() => onSwipePhoto('prev')}
            aria-label="上一张照片"
            className="fixed left-4 md:left-8 top-1/2 -translate-y-1/2 z-30 pointer-events-auto w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
            style={{
              background: 'rgba(6, 12, 28, 0.72)',
              border: `1px solid ${accent}66`,
              color: '#ffffff',
              boxShadow: `0 10px 28px rgba(1,4,14,0.6), 0 0 18px ${accent}33`,
            }}
          >
            <ChevronLeft size={22} />
          </button>

          <button
            type="button"
            onClick={() => onSwipePhoto('next')}
            aria-label="下一张照片"
            className="fixed right-4 md:right-8 top-1/2 -translate-y-1/2 z-30 pointer-events-auto w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
            style={{
              background: 'rgba(6, 12, 28, 0.72)',
              border: `1px solid ${accent}66`,
              color: '#ffffff',
              boxShadow: `0 10px 28px rgba(1,4,14,0.6), 0 0 18px ${accent}33`,
            }}
          >
            <ChevronRight size={22} />
          </button>
        </>
      )}

      {/* BOTTOM FORMATION DOCK + CAROUSEL FILMSTRIP + 5201314 LIVE BLESSING CAPTION */}
      <div className="flex flex-col items-center gap-2 pointer-events-none relative z-30">
        {mode === AppMode.LOVE_5201314 && !carouselOpen && config.loveMessage.trim() && (
          <div
            className="px-4 py-1.5 rounded-full backdrop-blur-xl text-xs md:text-[13px] tracking-[0.14em] text-center max-w-[88vw] truncate"
            style={{
              background: 'rgba(5, 10, 24, 0.56)',
              border: `1px solid ${accent}48`,
              color: theme.particleCore,
              textShadow: `0 0 18px ${accent}aa`,
              boxShadow: `0 8px 26px rgba(1,4,14,0.55)`,
            }}
          >
            {config.loveMessage}
          </div>
        )}

        {carouselOpen && (
          <div
            className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-3"
            style={{
              background: 'rgba(5, 10, 24, 0.82)',
              border: `1px solid ${accent}50`,
              boxShadow: `0 12px 32px rgba(1, 4, 14, 0.72), 0 0 22px ${accent}22`,
            }}
          >
            <span className="text-[11px] text-slate-200/80 tabular-nums px-1.5">
              {activePhotoIndex + 1} / {photoTotal}
            </span>
            <div className="flex items-center gap-1.5 max-w-[40vw] overflow-x-auto custom-scrollbar py-0.5">
              {visibleGalleryImages.map((imgUrl, idx) => {
                const isCur = idx === activePhotoIndex;
                return (
                  <button
                    key={imgUrl + idx}
                    type="button"
                    onClick={() => onJumpPhoto(idx)}
                    aria-label={`切换到第 ${idx + 1} 张照片`}
                    className="relative w-8 h-8 rounded-lg overflow-hidden shrink-0 transition-all duration-200 cursor-pointer"
                    style={{
                      border: isCur ? `2px solid ${accent}` : '1px solid rgba(255,255,255,0.2)',
                      transform: isCur ? 'scale(1.12)' : 'scale(0.94)',
                      opacity: isCur ? 1 : 0.62,
                      boxShadow: isCur ? `0 0 12px ${accent}77` : 'none',
                    }}
                  >
                    <img src={imgUrl} alt={`thumb-${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="上传更多照片到回忆相册（支持多选）"
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] text-white cursor-pointer whitespace-nowrap shrink-0 transition-all hover:brightness-110"
              style={{ background: `${accent}42`, border: `1px solid ${accent}88` }}
            >
              <Plus size={11} /> 上传更多照片
            </button>
            <button
              type="button"
              onClick={onCloseCarousel}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] text-white/90 hover:text-white transition-colors cursor-pointer shrink-0"
              style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.22)' }}
            >
              <X size={11} /> 返回
            </button>
          </div>
        )}

        {!dockHidden ? (
          <div
            className="pointer-events-auto flex items-center justify-center gap-0.5 px-1.5 py-1.5 rounded-full backdrop-blur-2xl max-w-[97vw] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{
              background: 'rgba(5, 10, 24, 0.72)',
              border: `1px solid ${accent}38`,
              boxShadow: '0 12px 36px rgba(1, 4, 14, 0.62)',
            }}
          >
            {MODE_BUTTONS.map(({ mode: btnMode, label, Icon }) => {
              const active = mode === btnMode && !loveLockActive && !carouselOpen;
              return (
                <button
                  key={btnMode}
                  type="button"
                  onClick={() => {
                    if (carouselOpen) onCloseCarousel();
                    setMode(btnMode);
                  }}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-full text-[11px] whitespace-nowrap shrink-0 transition-all duration-300 cursor-pointer"
                  style={
                    active
                      ? {
                          background: `linear-gradient(135deg, ${accent}55, ${config.treeColor2}66)`,
                          color: '#ffffff',
                          boxShadow: `0 0 16px ${accent}48, inset 0 1px 0 rgba(255,255,255,0.22)`,
                        }
                      : { color: 'rgba(226, 232, 240, 0.76)' }
                  }
                >
                  <Icon size={12} />
                  <span>{label}</span>
                </button>
              );
            })}

            <div className="w-px h-4 bg-white/15 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={onTriggerHeartTheme}
              title="模拟双手比心换色 + 圣诞小鹿奔跑 + 同色爱心"
              className="flex items-center gap-1 px-2 py-1.5 rounded-full text-[11px] whitespace-nowrap shrink-0 transition-all duration-300 cursor-pointer hover:brightness-110"
              style={{
                background: `linear-gradient(135deg, ${accent}38, ${theme.ringColor}30)`,
                border: `1px solid ${accent}66`,
                color: '#ffffff',
              }}
            >
              <Heart size={12} fill={accent} color={accent} />
              <span>比心换色</span>
            </button>

            <button
              type="button"
              onClick={onToggleCarousel}
              title="打开丝滑左右滑动 3D 选照相册"
              className="flex items-center gap-1 px-2 py-1.5 rounded-full text-[11px] whitespace-nowrap shrink-0 transition-all duration-300 cursor-pointer"
              style={
                carouselOpen
                  ? {
                      background: `linear-gradient(135deg, ${accent}66, ${config.treeColor2}77)`,
                      color: '#ffffff',
                      boxShadow: `0 0 16px ${accent}55`,
                    }
                  : { color: 'rgba(226, 232, 240, 0.85)' }
              }
            >
              <Images size={12} />
              <span>滑动选照</span>
            </button>

            <button
              type="button"
              onClick={onToggleLoveLock}
              className="flex items-center gap-1 px-2 py-1.5 rounded-full text-[11px] whitespace-nowrap shrink-0 transition-all duration-300 cursor-pointer"
              style={
                loveLockActive
                  ? {
                      background: 'linear-gradient(135deg, rgba(244,114,182,0.45), rgba(56,189,248,0.45))',
                      color: '#ffffff',
                      boxShadow: '0 0 18px rgba(244,114,182,0.4)',
                    }
                  : { color: loveUnlocked ? '#ffffff' : 'rgba(244, 182, 255, 0.9)' }
              }
            >
              <Lock size={12} />
              <span>{loveLockActive ? '退出密码' : '密码解锁'}</span>
            </button>

            <div className="w-px h-4 bg-white/15 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => setDockHidden(true)}
              title="隐藏底部调节栏"
              aria-label="隐藏底部调节栏"
              className="flex items-center gap-1 px-2 py-1.5 rounded-full text-[11px] whitespace-nowrap shrink-0 text-slate-300/75 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
            >
              <EyeOff size={12} />
              <span>隐藏</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setDockHidden(false)}
            title="显示底部调节栏"
            aria-label="显示底部调节栏"
            className="fixed bottom-4 right-5 z-30 pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] backdrop-blur-xl text-slate-100/85 hover:text-white transition-all cursor-pointer hover:scale-105"
            style={{
              background: 'rgba(5, 10, 24, 0.62)',
              border: `1px solid ${accent}48`,
              boxShadow: `0 8px 24px rgba(1,4,14,0.55)`,
            }}
          >
            <Eye size={12} />
            <span>显示底栏</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default UIOverlay;
