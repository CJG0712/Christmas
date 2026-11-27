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

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-4 md:p-6 select-none">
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
      <div className="flex items-start justify-between gap-4 relative">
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
                  label="照片数量"
                  valueLabel={`${Math.min(config.photoCount, galleryImages.length)} 张`}
                  min={1}
                  max={Math.max(8, galleryImages.length)}
                  step={1}
                  value={Math.min(config.photoCount, Math.max(8, galleryImages.length))}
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
                  <CheckToggle label="轻铃音" checked={config.enableChimes} accent={accent} onChange={(v) => setField('enableChimes', v)} />
                </div>
              </div>

              {/* 5. 专属告白称呼、寄语、相册与换歌 */}
              <div className="space-y-2.5 pt-2.5 border-t border-white/10">
                <div className="text-[11px] font-medium text-white/80 tracking-wider">5201314 专属告白定制</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['小故，5201314', 'PYQ，5201314'] as const).map((labelOpt) => {
                    const active = config.finaleLabel === labelOpt;
                    return (
                      <button
                        key={labelOpt}
                        type="button"
                        onClick={() => setField('finaleLabel', labelOpt)}
                        className="py-1.5 px-2 rounded-lg text-[11px] border transition-all cursor-pointer"
                        style={
                          active
                            ? { background: `${accent}30`, borderColor: accent, color: '#ffffff' }
                            : { background: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.14)', color: 'rgba(255,255,255,0.72)' }
                        }
                      >
                        {labelOpt}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={config.loveMessage}
                  onChange={(e) => setField('loveMessage', e.target.value)}
                  placeholder="输入写给她的专属告白寄语…"
                  className="w-full rounded-lg px-2.5 py-1.5 text-[11px] outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.18)',
                    color: '#f8fafc',
                  }}
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGallery((v) => !v)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] border text-white cursor-pointer"
                    style={{ borderColor: `${accent}55`, background: `${accent}1e` }}
                  >
                    <ImageIcon size={12} /> 管理相册 ({galleryImages.length})
                  </button>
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
                  <div className="grid grid-cols-4 gap-1.5 pt-1 max-h-36 overflow-y-auto custom-scrollbar">
                    <input type="file" ref={fileInputRef} onChange={onImageUpload} className="hidden" multiple accept="image/*" />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-square flex items-center justify-center rounded-lg border border-dashed border-white/30 text-white/70 hover:text-white cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                    {galleryImages.map((img, idx) => (
                      <div key={img + idx} className="relative group aspect-square rounded-lg overflow-hidden border border-white/15">
                        <img src={img} alt={`mem-${idx}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => onRemoveImage(img)}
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
                <h3 className="text-xs font-semibold text-white tracking-wider">八手势防混淆说明</h3>
                <button type="button" onClick={() => setShowGuide(false)} className="text-slate-300/60 hover:text-white cursor-pointer">
                  <X size={15} />
                </button>
              </div>
              <div className="space-y-2 text-[11px] text-slate-100/80 leading-relaxed">
                <div className="rounded-xl p-2.5 bg-white/[0.05] border border-white/12">
                  <div className="text-white font-medium mb-1">1. 隔空捏合放大照片（独立手势，不与数字冲突）</div>
                  <p className="text-slate-200/75">
                    <strong>OK 捏合</strong>：拇指与食指指尖相触，中指、无名指、小指（至少两指）伸直。瞄准照片捏住即拉近特写，松开即优雅归位。
                  </p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.05] border border-white/12">
                  <div className="text-white font-medium mb-1">2. 5201314 爱的密码解锁仪式</div>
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

      {/* BOTTOM FORMATION DOCK */}
      <div className="flex flex-col items-center gap-2 pointer-events-none">
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-full backdrop-blur-2xl"
          style={{
            background: 'rgba(5, 10, 24, 0.72)',
            border: `1px solid ${accent}38`,
            boxShadow: '0 12px 36px rgba(1, 4, 14, 0.62)',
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

          <div className="w-px h-4 bg-white/15 mx-0.5" />

          <button
            type="button"
            onClick={onToggleLoveLock}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all duration-300 cursor-pointer"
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
        </div>
      </div>
    </div>
  );
};

export default UIOverlay;
