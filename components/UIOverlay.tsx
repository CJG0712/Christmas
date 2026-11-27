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
} from 'lucide-react';
import { AppMode, Gesture, HandData, SceneConfig, TelemetryData, ThemeId, ThemePalette } from '../types';
import {
  DIGIT_GESTURE_HINT,
  GESTURE_LABEL_CN,
  LOVE_SEQUENCE,
  MODE_META,
  THEMES,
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
  onResetDefaults: () => void;
  theme: ThemePalette;
  telemetry: TelemetryData;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  galleryImages: string[];
  onRemoveImage: (url: string) => void;
  audioName?: string;
  onAudioUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handTrackingEnabled: boolean;
  onToggleHandTracking: () => void;
  // 5201314 interactive sequence state
  loveLockActive: boolean;
  loveLockStep: number;
  loveUnlocked: boolean;
  onToggleLoveLock: () => void;
  onManualLockStep: () => void;
}

const MODE_BUTTONS: { mode: AppMode; label: string; Icon: React.ComponentType<{ size?: number }> }[] = [
  { mode: AppMode.TREE, label: '圣诞树', Icon: Trees },
  { mode: AppMode.GALAXY, label: '星河', Icon: Orbit },
  { mode: AppMode.RING_TEXT, label: '星环祝福', Icon: Sparkles },
  { mode: AppMode.HEART, label: '蓝心相册', Icon: Heart },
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
}> = ({ label, valueLabel, min, max, step, value, accent, onChange }) => (
  <div className="space-y-1.5">
    <div className="flex justify-between items-center text-[11px]">
      <span className="text-sky-100/80">{label}</span>
      <span className="text-sky-200/75 tabular-nums font-medium">{valueLabel}</span>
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
        background: `linear-gradient(to right, ${accent} ${((value - min) / (max - min)) * 100}%, rgba(186,230,253,0.16) ${((value - min) / (max - min)) * 100}%)`,
      }}
    />
  </div>
);

const CheckToggle: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="flex items-center gap-2 text-[11px] text-sky-100/85 hover:text-white transition-colors cursor-pointer py-0.5"
  >
    <span
      className="w-3.5 h-3.5 rounded-[4px] flex items-center justify-center border transition-all"
      style={
        checked
          ? {
              background: 'rgba(56, 189, 248, 0.28)',
              borderColor: 'rgba(125, 211, 252, 0.85)',
              color: '#f0f9ff',
            }
          : {
              background: 'rgba(255, 255, 255, 0.03)',
              borderColor: 'rgba(186, 230, 253, 0.25)',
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
  onResetDefaults,
  theme,
  telemetry,
  onImageUpload,
  galleryImages,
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
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const cursorElRef = useRef<HTMLDivElement>(null);

  // Sync hand reticle cursor via rAF directly on DOM (zero React re-renders!)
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

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-4 md:p-6 select-none">
      {/* Hand Reticle Cursor (active when webcam hand is detected; turns rose-diamond on PINCH) */}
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
              border: `1.5px solid ${gesture === Gesture.PINCH ? '#f9a8d4' : '#7dd3fc'}`,
              boxShadow: `0 0 18px ${gesture === Gesture.PINCH ? 'rgba(244,114,182,0.55)' : 'rgba(56,189,248,0.45)'}`,
              background: gesture === Gesture.PINCH ? 'rgba(244,114,182,0.12)' : 'rgba(56,189,248,0.08)',
            }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-white" />
          </div>
        </div>
      )}

      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-4 relative">
        {/* Top-Left Brand + Dedication Subtitle */}
        <div className="pointer-events-auto hidden sm:block">
          <h1
            className="font-display italic text-2xl md:text-[28px] font-medium tracking-wide leading-none"
            style={{
              color: '#f0f8ff',
              textShadow: `0 0 24px ${theme.ringColor}66`,
            }}
          >
            Merry Christmas
          </h1>
          <p className="text-[11px] mt-1.5 tracking-[0.22em] text-sky-200/65 max-w-xs truncate">
            {mode === AppMode.LOVE_5201314 ? config.loveMessage : '冰蓝星河 · 专属冬日浪漫'}
          </p>
        </div>

        {/* Top-Center Status Pill OR 5201314 Interactive Constellation Password Bar */}
        <div className="pointer-events-auto mx-auto sm:absolute sm:left-1/2 sm:-translate-x-1/2 sm:top-0 flex flex-col items-center gap-2">
          <div
            className="flex items-center gap-2.5 px-4 py-1.5 rounded-full backdrop-blur-xl text-xs tracking-wider"
            style={{
              background: 'rgba(5, 13, 32, 0.68)',
              border: '1px solid rgba(186, 230, 253, 0.24)',
              boxShadow: '0 8px 28px rgba(1, 5, 18, 0.5)',
              color: '#e0f2fe',
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse"
              style={{
                background: loveLockActive ? '#f9a8d4' : theme.ringColor,
                boxShadow: `0 0 10px ${loveLockActive ? '#f472b6' : theme.ringColor}`,
              }}
            />
            <span className="font-medium">
              {loveLockActive ? '5201314 爱的密码解锁中' : meta.gestureLabel}
            </span>
          </div>

          {loveLockActive && (
            <div
              className="rounded-2xl px-3.5 py-2 backdrop-blur-2xl flex flex-col items-center gap-1.5 animate-in fade-in slide-in-from-top-4 mt-1 max-w-[350px]"
              style={{
                background: 'rgba(5, 13, 34, 0.86)',
                border: '1px solid rgba(147, 213, 255, 0.34)',
                boxShadow: '0 14px 36px rgba(1, 4, 16, 0.65)',
              }}
            >
              <div className="flex items-center gap-1">
                {LOVE_SEQUENCE.map((digit, idx) => {
                  const unlocked = idx < loveLockStep;
                  const current = idx === loveLockStep;
                  return (
                    <React.Fragment key={`${digit}-${idx}`}>
                      {idx === 3 && <span className="text-sky-300/45 text-xs px-0.5">·</span>}
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-semibold transition-all duration-300"
                        style={
                          unlocked
                            ? {
                                background: 'linear-gradient(135deg, rgba(56,189,248,0.45), rgba(167,139,250,0.45))',
                                border: '1px solid rgba(224,242,254,0.8)',
                                color: '#ffffff',
                                boxShadow: '0 0 14px rgba(125,211,252,0.55)',
                              }
                            : current
                            ? {
                                background: 'rgba(56,189,248,0.16)',
                                border: '1.5px solid rgba(125,211,252,0.9)',
                                color: '#bae6fd',
                                boxShadow: '0 0 12px rgba(56,189,248,0.35)',
                              }
                            : {
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(186,230,253,0.16)',
                                color: 'rgba(186,230,253,0.35)',
                              }
                        }
                      >
                        {digit}
                      </span>
                    </React.Fragment>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-sky-100/80">
                <span>
                  下一步：请比出 <strong className="text-sky-200">{DIGIT_GESTURE_HINT[expectedDigit]}</strong>
                </span>
                <button
                  type="button"
                  onClick={onManualLockStep}
                  className="px-2 py-0.5 rounded-full text-[10px] bg-sky-400/20 text-sky-100 hover:bg-sky-400/35 cursor-pointer"
                >
                  点此模拟比出 {expectedDigit}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* TOP-RIGHT STUDIO CONTROL CLUSTER (Modeled after Reference Image in Sapphire Frost Theme) */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 z-30">
          {/* Telemetry + Privacy + Fullscreen Row */}
          <div className="flex items-center gap-2.5 text-[10px] text-sky-200/65 tabular-nums">
            <span>FPS <strong className="text-sky-100/90 font-medium">{telemetry.fps ?? '--'}</strong></span>
            <span className="opacity-30">|</span>
            <span>粒子 <strong className="text-sky-100/90 font-medium">{(config.particleCount / 1000).toFixed(0)}k</strong></span>
            <span className="opacity-30">|</span>
            <span>延迟 <strong className="text-sky-100/90 font-medium">{telemetry.latencyMs ? `${telemetry.latencyMs}ms` : 'N/A'}</strong></span>
          </div>

          <div className="flex items-center gap-3 text-[10px] text-sky-200/50">
            <span>本地运行 · 照片不上传</span>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="flex items-center gap-1 text-sky-200/80 hover:text-white transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
              <span>{isFullscreen ? '退出全屏' : '全屏体验'}</span>
            </button>
          </div>

          {/* Primary Action Pill Row (Reference-matched: 开启/停止手势 · 手势指南 · 设置) */}
          <div className="flex items-center gap-1.5 mt-0.5">
            <button
              type="button"
              onClick={onToggleHandTracking}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium border backdrop-blur-xl transition-all cursor-pointer"
              style={
                handTrackingEnabled
                  ? {
                      background: 'linear-gradient(135deg, rgba(125,211,252,0.88), rgba(56,189,248,0.82))',
                      borderColor: 'rgba(224,242,254,0.9)',
                      color: '#030b1e',
                      boxShadow: '0 0 20px rgba(56,189,248,0.45)',
                    }
                  : {
                      background: 'rgba(56,189,248,0.16)',
                      borderColor: 'rgba(147,213,255,0.45)',
                      color: '#e0f2fe',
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
                  ? {
                      background: 'rgba(56,189,248,0.22)',
                      borderColor: 'rgba(186,230,253,0.65)',
                      color: '#ffffff',
                    }
                  : {
                      background: 'rgba(6,14,34,0.65)',
                      borderColor: 'rgba(186,230,253,0.22)',
                      color: 'rgba(224,242,254,0.85)',
                    }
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
              className="px-3 py-1.5 rounded-full text-xs border backdrop-blur-xl transition-all cursor-pointer"
              style={
                showSettings
                  ? {
                      background: 'rgba(56,189,248,0.22)',
                      borderColor: 'rgba(186,230,253,0.65)',
                      color: '#ffffff',
                    }
                  : {
                      background: 'rgba(6,14,34,0.65)',
                      borderColor: 'rgba(186,230,253,0.22)',
                      color: 'rgba(224,242,254,0.85)',
                    }
              }
            >
              设置
            </button>

            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              title={isPlaying ? '暂停音乐' : '播放音乐'}
              className="w-8 h-8 rounded-full flex items-center justify-center border backdrop-blur-xl transition-all cursor-pointer"
              style={
                isPlaying
                  ? {
                      background: 'rgba(56,189,248,0.18)',
                      borderColor: 'rgba(186,230,253,0.45)',
                      color: '#e0f2fe',
                    }
                  : {
                      background: 'rgba(6,14,34,0.65)',
                      borderColor: 'rgba(186,230,253,0.2)',
                      color: 'rgba(224,242,254,0.55)',
                    }
              }
            >
              {isPlaying ? <Music size={14} /> : <VolumeX size={14} />}
            </button>
          </div>

          <div className="text-[10px] text-sky-200/55 pr-1">
            {handTrackingEnabled ? `手势状态：${GESTURE_LABEL_CN[gesture]}` : '等待开启手势（或使用键盘 0–7）'}
          </div>

          {/* COLLAPSIBLE STUDIO SETTINGS DRAWER (Directly inspired by reference image) */}
          {showSettings && (
            <div
              className="mt-1 w-[296px] rounded-2xl p-4 backdrop-blur-2xl animate-in fade-in slide-in-from-right-10 max-h-[72vh] overflow-y-auto custom-scrollbar space-y-4"
              style={{
                background: 'rgba(4, 11, 28, 0.88)',
                border: '1px solid rgba(147, 213, 255, 0.28)',
                boxShadow: '0 20px 52px rgba(1, 4, 16, 0.78)',
              }}
            >
              {/* 实时镜头大小 */}
              <SliderRow
                label="实时镜头大小"
                valueLabel={`${config.cameraScale}%`}
                min={60}
                max={160}
                step={5}
                value={config.cameraScale}
                accent={theme.ringColor}
                onChange={(v) => setField('cameraScale', v)}
              />

              {/* 光效设置 */}
              <div className="space-y-3 pt-2 border-t border-sky-200/12">
                <div className="text-[11px] font-medium text-sky-300/75 tracking-wider">光效设置</div>

                <SliderRow
                  label="照片数量"
                  valueLabel={`${Math.min(config.photoCount, galleryImages.length)} 张`}
                  min={1}
                  max={Math.max(8, galleryImages.length)}
                  step={1}
                  value={Math.min(config.photoCount, Math.max(8, galleryImages.length))}
                  accent={theme.ringColor}
                  onChange={(v) => setField('photoCount', v)}
                />

                <SliderRow
                  label="挂饰数量"
                  valueLabel={`${config.ornamentCount} 件`}
                  min={0}
                  max={220}
                  step={10}
                  value={config.ornamentCount}
                  accent={theme.ringColor}
                  onChange={(v) => setField('ornamentCount', v)}
                />

                {/* 树身色调下拉 */}
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-sky-100/80">树身色调</span>
                  <select
                    value={config.theme}
                    onChange={(e) => setField('theme', e.target.value as ThemeId)}
                    className="rounded-lg px-2.5 py-1 text-[11px] outline-none cursor-pointer"
                    style={{
                      background: 'rgba(10, 22, 52, 0.9)',
                      border: '1px solid rgba(147, 213, 255, 0.3)',
                      color: '#e0f2fe',
                    }}
                  >
                    {(Object.keys(THEMES) as ThemeId[]).map((id) => (
                      <option key={id} value={id} style={{ background: '#07122b', color: '#e0f2fe' }}>
                        {THEMES[id].name}
                      </option>
                    ))}
                  </select>
                </div>

                <SliderRow
                  label="树身亮度"
                  valueLabel={`${config.treeBrightness}%`}
                  min={50}
                  max={160}
                  step={5}
                  value={config.treeBrightness}
                  accent={theme.ringColor}
                  onChange={(v) => setField('treeBrightness', v)}
                />

                <SliderRow
                  label="星云亮度"
                  valueLabel={`${config.nebulaBrightness}%`}
                  min={50}
                  max={160}
                  step={5}
                  value={config.nebulaBrightness}
                  accent={theme.ringColor}
                  onChange={(v) => setField('nebulaBrightness', v)}
                />

                <SliderRow
                  label="柔光光晕"
                  valueLabel={`${config.bloomIntensity}%`}
                  min={30}
                  max={160}
                  step={5}
                  value={config.bloomIntensity}
                  accent={theme.ringColor}
                  onChange={(v) => setField('bloomIntensity', v)}
                />

                <SliderRow
                  label="星芒闪烁"
                  valueLabel={`${config.sparkleIntensity}%`}
                  min={0}
                  max={160}
                  step={5}
                  value={config.sparkleIntensity}
                  accent={theme.ringColor}
                  onChange={(v) => setField('sparkleIntensity', v)}
                />
              </div>

              {/* 场景细节 (2-column checkboxes matching reference) */}
              <div className="space-y-2 pt-2 border-t border-sky-200/12">
                <div className="text-[11px] font-medium text-sky-300/75 tracking-wider">场景细节</div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  <CheckToggle
                    label="树下冰环"
                    checked={config.showGroundRings}
                    onChange={(v) => setField('showGroundRings', v)}
                  />
                  <CheckToggle
                    label="前景星尘"
                    checked={config.showSnow}
                    onChange={(v) => setField('showSnow', v)}
                  />
                  <CheckToggle
                    label="枝头水晶"
                    checked={config.showGarland}
                    onChange={(v) => setField('showGarland', v)}
                  />
                  <CheckToggle
                    label="节日挂饰"
                    checked={config.showOrnaments}
                    onChange={(v) => setField('showOrnaments', v)}
                  />
                  <CheckToggle
                    label="照片炫光"
                    checked={config.showPhotoGlow}
                    onChange={(v) => setField('showPhotoGlow', v)}
                  />
                  <CheckToggle
                    label="轻铃音"
                    checked={config.enableChimes}
                    onChange={(v) => setField('enableChimes', v)}
                  />
                </div>
              </div>

              {/* 专属告白寄语 & 回忆相册 & 音乐 */}
              <div className="space-y-2.5 pt-2 border-t border-sky-200/12">
                <div className="text-[11px] font-medium text-sky-300/75 tracking-wider">专属礼物定制</div>
                <input
                  type="text"
                  value={config.loveMessage}
                  onChange={(e) => setField('loveMessage', e.target.value)}
                  placeholder="输入写给她的专属告白寄语…"
                  className="w-full rounded-lg px-2.5 py-1.5 text-[11px] outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(147,213,255,0.22)',
                    color: '#f0f9ff',
                  }}
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGallery((v) => !v)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] border border-sky-300/25 bg-sky-400/10 text-sky-100 hover:bg-sky-400/20 cursor-pointer"
                  >
                    <ImageIcon size={12} /> 管理相册 ({galleryImages.length})
                  </button>
                  <input
                    type="file"
                    ref={audioInputRef}
                    onChange={onAudioUpload}
                    className="hidden"
                    accept="audio/*"
                  />
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] border border-sky-300/20 bg-white/[0.04] text-sky-100/80 hover:bg-white/10 cursor-pointer"
                    title={audioName || '更换背景音乐'}
                  >
                    <Upload size={11} /> 换歌
                  </button>
                </div>

                {showGallery && (
                  <div className="grid grid-cols-4 gap-1.5 pt-1 max-h-36 overflow-y-auto custom-scrollbar">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={onImageUpload}
                      className="hidden"
                      multiple
                      accept="image/*"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-square flex items-center justify-center rounded-lg border border-dashed border-sky-300/35 text-sky-200/70 hover:text-white cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                    {galleryImages.map((img, idx) => (
                      <div
                        key={img + idx}
                        className="relative group aspect-square rounded-lg overflow-hidden border border-sky-200/15"
                      >
                        <img src={img} alt={`mem-${idx}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => onRemoveImage(img)}
                          className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          style={{ background: 'rgba(3,8,22,0.7)', color: '#fda4af' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 恢复默认 & 鼠标键盘提示 */}
              <div className="pt-2 border-t border-sky-200/12 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onResetDefaults}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] border border-sky-200/20 bg-white/[0.04] text-sky-100/80 hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw size={11} /> 恢复默认
                </button>
                <span className="text-[10px] text-sky-200/45">键盘 0–7 · 拖拽旋转</span>
              </div>
            </div>
          )}

          {/* COMPLETE NON-CONFLICTING GESTURE GUIDE PANEL */}
          {showGuide && (
            <div
              className="mt-1 w-[340px] rounded-2xl p-4 backdrop-blur-2xl animate-in fade-in slide-in-from-right-10 max-h-[72vh] overflow-y-auto custom-scrollbar"
              style={{
                background: 'rgba(4, 11, 28, 0.92)',
                border: '1px solid rgba(147, 213, 255, 0.3)',
                boxShadow: '0 20px 52px rgba(1, 4, 16, 0.8)',
              }}
            >
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-sky-200/12">
                <h3 className="text-xs font-semibold text-sky-100 tracking-wider">八手势防混淆说明</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="text-sky-200/50 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-2 text-[11px] text-sky-100/80 leading-relaxed">
                <div className="rounded-xl p-2.5 bg-sky-400/10 border border-sky-300/20">
                  <div className="text-sky-200 font-medium mb-1">1. 隔空捏合放大照片（独立手势，不与数字冲突）</div>
                  <p className="text-sky-100/75">
                    <strong>OK 捏合</strong>：拇指与食指指尖相触，<strong>中指、无名指、小指伸直</strong>。瞄准任意 3D 照片捏住即拉近特写，松开即优雅归位。
                  </p>
                </div>

                <div className="rounded-xl p-2.5 bg-indigo-400/10 border border-indigo-300/20">
                  <div className="text-sky-200 font-medium mb-1">2. 5201314 爱的密码解锁仪式</div>
                  <p className="text-sky-100/75">
                    比出 <strong>爱你手势（拇指+食指+小指伸直，中指与无名指弯曲）</strong> 或点击底部「密码解锁」，依次比出 <strong>5 → 2 → 0 → 1 → 3 → 1 → 4</strong> 伴随轻铃音点亮七颗星辰，最终绽放专属 <strong>520 · 1314</strong> 双心告白星海。
                  </p>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="text-sky-300/75 font-medium">3. 自由模式六大数字手势</div>
                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-sky-200/10">
                      <strong className="text-sky-200 block">握拳（0）</strong>
                      <span>聚合成冰蓝圣诞树</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-sky-200/10">
                      <strong className="text-sky-200 block">食指（1）</strong>
                      <span>520 浪漫星光宣言</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-sky-200/10">
                      <strong className="text-sky-200 block">剪刀手（2）</strong>
                      <span>Merry Christmas 星环</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-sky-200/10">
                      <strong className="text-sky-200 block">三指（3）</strong>
                      <span>1314 永恒星轨</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-sky-200/10">
                      <strong className="text-sky-200 block">四指收拇（4）</strong>
                      <span>蓝心 + 双排回忆墙</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-sky-200/10">
                      <strong className="text-sky-200 block">五指张开（5）</strong>
                      <span>漫天螺旋星河</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM DOCK: Slender Formation Switcher + 5201314 Love Lock Trigger */}
      <div className="flex flex-col items-center gap-2 pointer-events-none">
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-full backdrop-blur-2xl"
          style={{
            background: 'rgba(5, 12, 30, 0.7)',
            border: '1px solid rgba(186, 230, 253, 0.2)',
            boxShadow: '0 12px 36px rgba(1, 4, 14, 0.6)',
          }}
        >
          {MODE_BUTTONS.map(({ mode: btnMode, label, Icon }) => {
            const active = mode === btnMode && !loveLockActive;
            return (
              <button
                key={btnMode}
                type="button"
                onClick={() => setMode(btnMode)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all duration-300 cursor-pointer"
                style={
                  active
                    ? {
                        background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.34), rgba(37, 99, 235, 0.4))',
                        color: '#ffffff',
                        boxShadow: `0 0 16px ${theme.ringColor}40, inset 0 1px 0 rgba(255,255,255,0.22)`,
                      }
                    : {
                        color: 'rgba(186, 230, 253, 0.72)',
                      }
                }
              >
                <Icon size={12} />
                <span>{label}</span>
              </button>
            );
          })}

          <div className="w-px h-4 bg-sky-200/15 mx-0.5" />

          <button
            type="button"
            onClick={onToggleLoveLock}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all duration-300 cursor-pointer"
            style={
              loveLockActive
                ? {
                    background: 'linear-gradient(135deg, rgba(244,114,182,0.35), rgba(56,189,248,0.4))',
                    color: '#ffffff',
                    boxShadow: '0 0 18px rgba(244,114,182,0.38)',
                  }
                : {
                    color: loveUnlocked ? '#bae6fd' : 'rgba(196, 181, 253, 0.88)',
                  }
            }
          >
            <Lock size={12} />
            <span>{loveLockActive ? '退出密码' : '密码解锁'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default UIOverlay;
