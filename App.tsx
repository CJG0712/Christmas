import React, { useState, Suspense, useEffect, useMemo, useRef, useCallback } from 'react';
import { AppMode, Gesture, HandData, AudioData, SceneConfig, TelemetryData, ThemeId } from './types';
import Experience from './components/Experience';
import UIOverlay from './components/UIOverlay';
import HandController from './components/HandController';
import AudioHandler from './components/AudioHandler';
import IntroOverlay from './components/IntroOverlay';
import {
  THEMES,
  THEME_LIST,
  GALLERY_IMAGES,
  GESTURE_TO_MODE,
  GESTURE_TO_DIGIT,
  LOVE_SEQUENCE,
  createDefaultConfig,
} from './constants';
import { saveImage, deleteImage, loadImages } from './lib/imageStore';
import {
  playDigitChime,
  playFinaleArpeggio,
  playHeartThemeChime,
  playModeChime,
  playPinchChime,
  playSwipeChime,
} from './lib/chimeAudio';

const DEFAULT_AUDIO = 'audio/christmas-by-ikson.mp3';
const REMOVED_DEFAULTS_KEY = 'ct_removed_defaults_v2';
const LOVE_MESSAGE_KEY = 'ct_love_message_v1';
const FINALE_LABEL_KEY = 'ct_finale_label_v1';
const FINALE_SUBTITLE_KEY = 'ct_finale_subtitle_v1';
const MAX_GALLERY_PHOTOS = 36;

/** Gently resize large phone photos to <=1200px so 20-36 uploaded photos render smoothly & store reliably in IndexedDB */
async function compressUploadedImage(file: File): Promise<Blob> {
  if (file.size < 350 * 1024 || file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const tmpUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(tmpUrl);
      const maxEdge = 1200;
      const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        'image/jpeg',
        0.88
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(tmpUrl);
      resolve(file);
    };
    img.src = tmpUrl;
  });
}

const LITE_MODE =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lite');

const SKIP_INTRO =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('skipIntro');

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.TREE);
  const [gesture, setGesture] = useState<Gesture>(Gesture.IDLE);
  const [isPlaying, setIsPlaying] = useState(true);
  const [userImages, setUserImages] = useState<{ id: string; url: string }[]>([]);
  const [removedDefaults, setRemovedDefaults] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(REMOVED_DEFAULTS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // 5201314 Love Password Interactive Sequence State
  const [loveLockActive, setLoveLockActive] = useState(false);
  const [loveLockStep, setLoveLockStep] = useState(0);
  const [loveUnlocked, setLoveUnlocked] = useState(false);
  const lastLockTsRef = useRef(0);

  // Two-hand heart color transformation + Christmas reindeer & matching-color hearts celebration state
  const [colorBurstId, setColorBurstId] = useState(0);
  const [themeToast, setThemeToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Silky 3D Cover-Flow left/right swipe photo carousel state
  const [carouselOpen, setCarouselOpen] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const carouselDragOffsetRef = useRef(0);
  const carouselDraggingRef = useRef(false);

  const [telemetry, setTelemetry] = useState<TelemetryData>({ fps: null, latencyMs: null });

  const [config, setConfig] = useState<SceneConfig>(() => {
    const base = createDefaultConfig(LITE_MODE);
    try {
      const savedMsg = localStorage.getItem(LOVE_MESSAGE_KEY);
      if (savedMsg !== null) base.loveMessage = savedMsg;
      const savedLabel = localStorage.getItem(FINALE_LABEL_KEY);
      if (savedLabel !== null && savedLabel.trim()) base.finaleLabel = savedLabel;
      const savedSub = localStorage.getItem(FINALE_SUBTITLE_KEY);
      if (savedSub !== null) base.finaleSubtitle = savedSub;
    } catch {}
    return base;
  });

  // Debounce 3D particle text regeneration so typing in Control Panel stays 60fps silky
  const [debouncedFinaleLabel, setDebouncedFinaleLabel] = useState(config.finaleLabel);
  const [debouncedFinaleSubtitle, setDebouncedFinaleSubtitle] = useState(config.finaleSubtitle);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedFinaleLabel(config.finaleLabel);
      setDebouncedFinaleSubtitle(config.finaleSubtitle);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [config.finaleLabel, config.finaleSubtitle]);

  useEffect(() => {
    try {
      localStorage.setItem(LOVE_MESSAGE_KEY, config.loveMessage);
      localStorage.setItem(FINALE_LABEL_KEY, config.finaleLabel);
      localStorage.setItem(FINALE_SUBTITLE_KEY, config.finaleSubtitle);
    } catch {}
  }, [config.loveMessage, config.finaleLabel, config.finaleSubtitle]);

  useEffect(() => {
    let alive = true;
    loadImages()
      .then((imgs) => {
        if (!alive || imgs.length === 0) return;
        setUserImages(imgs.map((i) => ({ id: i.id, url: URL.createObjectURL(i.blob) })));
        setConfig((prev) => ({
          ...prev,
          photoCount: Math.min(MAX_GALLERY_PHOTOS, Math.max(prev.photoCount, imgs.length + GALLERY_IMAGES.length)),
        }));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const allGalleryImages = useMemo(
    () => [
      ...userImages.map((u) => u.url),
      ...GALLERY_IMAGES.filter((g) => !removedDefaults.includes(g)),
    ],
    [userImages, removedDefaults]
  );

  const visibleGalleryImages = useMemo(
    () => allGalleryImages.slice(0, Math.max(1, config.photoCount)),
    [allGalleryImages, config.photoCount]
  );

  const visiblePhotoCountRef = useRef(visibleGalleryImages.length);
  useEffect(() => {
    visiblePhotoCountRef.current = Math.max(1, visibleGalleryImages.length);
    setActivePhotoIndex((prev) => prev % Math.max(1, visibleGalleryImages.length));
  }, [visibleGalleryImages.length]);

  const [handTrackingEnabled, setHandTrackingEnabled] = useState(false);
  const [showIntro, setShowIntro] = useState(!SKIP_INTRO);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [experienceKey, setExperienceKey] = useState(0);

  const [audioUrl, setAudioUrl] = useState<string>(DEFAULT_AUDIO);
  const [audioName, setAudioName] = useState<string>('Christmas by Ikson');

  const theme = THEMES[config.theme];

  const handRef = useRef<HandData>({
    x: 0.5,
    y: 0.5,
    gesture: Gesture.IDLE,
    isPresent: false,
    isPinching: false,
  });

  const audioRef = useRef<AudioData>({
    averageFrequency: 0,
    bassFrequency: 0,
    frequencyData: new Uint8Array(0),
  });

  const chimesEnabledRef = useRef(config.enableChimes);
  const currentThemeRef = useRef<ThemeId>(config.theme);
  useEffect(() => {
    chimesEnabledRef.current = config.enableChimes;
  }, [config.enableChimes]);
  useEffect(() => {
    currentThemeRef.current = config.theme;
  }, [config.theme]);

  const loveLockActiveRef = useRef(loveLockActive);
  const loveLockStepRef = useRef(loveLockStep);
  useEffect(() => {
    loveLockActiveRef.current = loveLockActive;
    loveLockStepRef.current = loveLockStep;
  }, [loveLockActive, loveLockStep]);

  const advanceLoveStep = useCallback((stepIdx: number) => {
    const nextStep = stepIdx + 1;
    lastLockTsRef.current = performance.now();

    if (nextStep >= LOVE_SEQUENCE.length) {
      // Grand Finale: 5-2-0-1-3-1-4 complete!
      setLoveLockStep(LOVE_SEQUENCE.length);
      setLoveUnlocked(true);
      setLoveLockActive(false);
      setMode(AppMode.LOVE_5201314);
      if (chimesEnabledRef.current) playFinaleArpeggio();
      return;
    }

    setLoveLockStep(nextStep);
    if (chimesEnabledRef.current) playDigitChime(stepIdx);

    // Visual milestone previews during the 5201314 unlock ceremony
    if (nextStep === 3) {
      // Completed 5-2-0!
      setMode(AppMode.LOVE_520);
    } else if (nextStep === 5) {
      // Reached 5-2-0-1-3
      setMode(AppMode.LOVE_1314);
    }
  }, []);

  const switchMode = useCallback((nextMode: AppMode) => {
    setLoveLockActive(false);
    setMode(nextMode);
    if (chimesEnabledRef.current) {
      if (nextMode === AppMode.LOVE_5201314) playFinaleArpeggio();
      else playModeChime();
    }
  }, []);

  const handleToggleLoveLock = useCallback(() => {
    setLoveLockActive((prev) => {
      if (!prev) {
        setLoveLockStep(0);
        lastLockTsRef.current = 0;
        if (chimesEnabledRef.current) playModeChime();
        return true;
      }
      return false;
    });
  }, []);

  const showCelebrationToast = useCallback((message: string) => {
    setThemeToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setThemeToast(null);
    }, 3600);
  }, []);

  const triggerThemeChange = useCallback(
    (id: ThemeId, source: 'heart' | 'palette') => {
      const t = THEMES[id];
      setConfig((prev) => ({
        ...prev,
        theme: id,
        treeColor1: t.particleMid,
        treeColor2: t.particleDeep,
        auroraColor: t.auroraB,
        boxColor1: t.boxColor1,
        boxColor2: t.boxColor2,
        ribbonColor: t.ribbonColor,
        baubleColor: t.baubleColor,
      }));
      setColorBurstId((c) => c + 1);
      if (chimesEnabledRef.current) playHeartThemeChime();
      showCelebrationToast(
        source === 'heart'
          ? `比心换色 ·「${t.name}」`
          : `已切换「${t.name}」`
      );
    },
    [showCelebrationToast]
  );

  const handleCycleThemeByHeart = useCallback(() => {
    const curIdx = THEME_LIST.findIndex((t) => t.id === currentThemeRef.current);
    const nextTheme = THEME_LIST[(curIdx + 1) % THEME_LIST.length];
    currentThemeRef.current = nextTheme.id;
    triggerThemeChange(nextTheme.id, 'heart');
  }, [triggerThemeChange]);

  const handleSwipePhoto = useCallback((direction: 'prev' | 'next') => {
    const n = visiblePhotoCountRef.current;
    setCarouselOpen(true);
    setActivePhotoIndex((prev) => (direction === 'next' ? (prev + 1) % n : (prev - 1 + n) % n));
    if (chimesEnabledRef.current) playSwipeChime();
  }, []);

  const handleJumpPhoto = useCallback((index: number) => {
    const n = visiblePhotoCountRef.current;
    setCarouselOpen(true);
    setActivePhotoIndex(((index % n) + n) % n);
    if (chimesEnabledRef.current) playSwipeChime();
  }, []);

  const handleSelectPhoto = useCallback(
    (index: number) => {
      setCarouselOpen((wasOpen) => {
        if (!wasOpen) {
          setActivePhotoIndex(index);
          if (chimesEnabledRef.current) playPinchChime();
          return true;
        }
        setActivePhotoIndex((prevIdx) => {
          if (prevIdx !== index) {
            if (chimesEnabledRef.current) playSwipeChime();
            return index;
          }
          return prevIdx;
        });
        return true;
      });
    },
    []
  );

  // Keyboard shortcuts 0-7, ArrowLeft/Right for silky photo swiping, Escape to close carousel, H to heart-switch theme
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '0') {
        setCarouselOpen(false);
        switchMode(AppMode.TREE);
      } else if (e.key === '1') {
        setCarouselOpen(false);
        switchMode(AppMode.LOVE_520);
      } else if (e.key === '2') {
        setCarouselOpen(false);
        switchMode(AppMode.RING_TEXT);
      } else if (e.key === '3') {
        setCarouselOpen(false);
        switchMode(AppMode.LOVE_1314);
      } else if (e.key === '4') {
        setCarouselOpen(false);
        switchMode(AppMode.HEART);
      } else if (e.key === '5') {
        setCarouselOpen(false);
        switchMode(AppMode.GALAXY);
      } else if (e.key === '6') {
        setCarouselOpen(false);
        switchMode(AppMode.LOVE_5201314);
      } else if (e.key === '7') {
        setCarouselOpen(false);
        handleToggleLoveLock();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSwipePhoto('next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSwipePhoto('prev');
      } else if (e.key === 'Escape') {
        setCarouselOpen(false);
      } else if (e.key === 'h' || e.key === 'H') {
        handleCycleThemeByHeart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [switchMode, handleToggleLoveLock, handleSwipePhoto, handleCycleThemeByHeart]);

  // Embedded zero-size canvas safeguard
  useEffect(() => {
    let tries = 0;
    let badStreak = 0;
    let remounts = 0;
    const id = setInterval(() => {
      tries++;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const c = document.querySelector('#root canvas') as HTMLCanvasElement | null;
      if (!c || vw === 0 || vh === 0) {
        if (tries > 180) clearInterval(id);
        return;
      }
      const styleW = parseFloat(getComputedStyle(c).width) || 0;
      const styleH = parseFloat(getComputedStyle(c).height) || 0;
      if (styleW > 301 && styleH > vh * 0.5) {
        clearInterval(id);
        return;
      }
      badStreak++;
      window.dispatchEvent(new Event('resize'));
      if (badStreak >= 3) {
        badStreak = 0;
        if (remounts < 4) {
          remounts++;
          setExperienceKey((k) => k + 1);
        }
      }
      if (tries > 180) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  /**
   * Central Non-Conflicting Gesture Dispatcher:
   * - PINCH (👌): Handled purely by PhotoGallery for zooming hovered photo; NEVER triggers modes or password digits.
   * - LOVE_SIGN (🤟): Starts 5201314 password ceremony (or directly opens LOVE_5201314 once already unlocked).
   * - In 5201314 Password Mode: Digits 0-5 advance the constellation lock (with 700ms debounce cooldown).
   * - In Free Exploration Mode: Digits 0-5 map directly to their 6 distinct 3D formations.
   */
  const handleGestureChange = useCallback(
    (nextGesture: Gesture) => {
      setGesture(nextGesture);

      if (
        nextGesture === Gesture.IDLE ||
        nextGesture === Gesture.PINCH ||
        nextGesture === Gesture.TWO_HAND_HEART
      ) {
        return;
      }

      if (nextGesture === Gesture.LOVE_SIGN) {
        if (loveLockActiveRef.current) {
          setLoveLockActive(false);
        } else {
          setLoveLockStep(0);
          lastLockTsRef.current = 0;
          setLoveLockActive(true);
          if (chimesEnabledRef.current) playModeChime();
        }
        return;
      }

      if (loveLockActiveRef.current) {
        const now = performance.now();
        if (now - lastLockTsRef.current < 650) return; // Prevent accidental double-step
        const digit = GESTURE_TO_DIGIT[nextGesture];
        const expected = LOVE_SEQUENCE[loveLockStepRef.current];
        if (digit && digit === expected) {
          advanceLoveStep(loveLockStepRef.current);
        }
        return;
      }

      const mappedMode = GESTURE_TO_MODE[nextGesture];
      if (mappedMode) {
        if (mappedMode === AppMode.TREE) {
          setCarouselOpen(false);
        }
        setMode(mappedMode);
        if (chimesEnabledRef.current) playModeChime();
      }
    },
    [advanceLoveStep]
  );

  const handleFpsUpdate = useCallback((fps: number) => {
    setTelemetry((prev) => (prev.fps === fps ? prev : { ...prev, fps }));
  }, []);

  const handleLatencyUpdate = useCallback((latencyMs: number) => {
    setTelemetry((prev) => (prev.latencyMs === latencyMs ? prev : { ...prev, latencyMs }));
  }, []);

  const handlePinchGrab = useCallback(() => {
    if (chimesEnabledRef.current) playPinchChime();
  }, []);

  const handleSelectTheme = useCallback(
    (id: ThemeId) => {
      triggerThemeChange(id, 'palette');
    },
    [triggerThemeChange]
  );

  const handleResetDefaults = useCallback(() => {
    setConfig((prev) => ({
      ...createDefaultConfig(LITE_MODE),
      loveMessage: prev.loveMessage,
      finaleLabel: prev.finaleLabel,
      finaleSubtitle: prev.finaleSubtitle,
    }));
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files).filter((f) => f.type.startsWith('image/'));
      const remainingSlots = Math.max(0, MAX_GALLERY_PHOTOS - allGalleryImages.length);
      const batch = remainingSlots > 0 ? files.slice(0, remainingSlots) : files.slice(0, MAX_GALLERY_PHOTOS);
      const newItems = await Promise.all(
        batch.map(async (f) => {
          const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          const compressed = await compressUploadedImage(f);
          await saveImage({ id, name: f.name, blob: compressed }).catch(() => {});
          return { id, url: URL.createObjectURL(compressed) };
        })
      );
      if (newItems.length > 0) {
        const nextTotal = Math.min(MAX_GALLERY_PHOTOS, allGalleryImages.length + newItems.length);
        setUserImages((prev) => [...newItems, ...prev]);
        setConfig((prev) => ({ ...prev, photoCount: Math.max(prev.photoCount, nextTotal) }));
        setActivePhotoIndex(0);
        showCelebrationToast(`已上传 ${newItems.length} 张照片 · 当前共 ${nextTotal} 张`);
      }
    }
    e.target.value = '';
  };

  const handleRestoreDefaults = useCallback(() => {
    setRemovedDefaults([]);
    try {
      localStorage.removeItem(REMOVED_DEFAULTS_KEY);
    } catch {}
  }, []);

  const handleRemoveImage = (url: string) => {
    const item = userImages.find((u) => u.url === url);
    if (item) {
      deleteImage(item.id).catch(() => {});
      URL.revokeObjectURL(item.url);
      setUserImages((prev) => prev.filter((u) => u.url !== url));
    } else {
      setRemovedDefaults((prev) => {
        const next = [...prev, url];
        try {
          localStorage.setItem(REMOVED_DEFAULTS_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setAudioUrl(URL.createObjectURL(file));
      setAudioName(file.name);
      setIsPlaying(true);
    }
  };

  return (
    <div className="w-full h-screen text-white overflow-hidden relative" style={{ background: theme.bg }}>
      <UIOverlay
        mode={mode}
        setMode={switchMode}
        gesture={gesture}
        handRef={handRef}
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        config={config}
        setConfig={setConfig}
        onSelectTheme={handleSelectTheme}
        onResetDefaults={handleResetDefaults}
        theme={theme}
        telemetry={telemetry}
        onImageUpload={handleImageUpload}
        galleryImages={allGalleryImages}
        userImageCount={userImages.length}
        hasRemovedDefaults={removedDefaults.length > 0}
        onRestoreDefaults={handleRestoreDefaults}
        onRemoveImage={handleRemoveImage}
        audioName={audioName}
        onAudioUpload={handleAudioUpload}
        handTrackingEnabled={handTrackingEnabled}
        onToggleHandTracking={() => {
          const next = !handTrackingEnabled;
          setHandTrackingEnabled(next);
          if (!next) {
            handRef.current.isPresent = false;
            handRef.current.isPinching = false;
            setGesture(Gesture.IDLE);
            setTelemetry((prev) => ({ ...prev, latencyMs: null }));
          }
        }}
        loveLockActive={loveLockActive}
        loveLockStep={loveLockStep}
        loveUnlocked={loveUnlocked}
        onToggleLoveLock={handleToggleLoveLock}
        onManualLockStep={() => advanceLoveStep(loveLockStep)}
        onTriggerHeartTheme={handleCycleThemeByHeart}
        themeToast={themeToast}
        visibleGalleryImages={visibleGalleryImages}
        carouselOpen={carouselOpen}
        activePhotoIndex={activePhotoIndex}
        carouselDragOffsetRef={carouselDragOffsetRef}
        carouselDraggingRef={carouselDraggingRef}
        onToggleCarousel={() => setCarouselOpen((v) => !v)}
        onCloseCarousel={() => setCarouselOpen(false)}
        onSwipePhoto={handleSwipePhoto}
        onJumpPhoto={handleJumpPhoto}
      />

      <AudioHandler
        isPlaying={isPlaying}
        audioUrl={audioUrl}
        audioRef={audioRef}
        onAutoplayBlocked={() => setSoundBlocked(true)}
      />

      {handTrackingEnabled && (
        <HandController
          handRef={handRef}
          onGestureChange={handleGestureChange}
          onTwoHandHeart={handleCycleThemeByHeart}
          onPhotoSwipe={handleSwipePhoto}
          onLatencyUpdate={handleLatencyUpdate}
          cameraScale={config.cameraScale}
          showCamera={true}
          accentColor={config.treeColor1}
          swipeEnabled={!loveLockActive}
        />
      )}

      <Suspense
        fallback={
          <div
            className="absolute inset-0 flex items-center justify-center font-display italic text-lg tracking-widest animate-pulse"
            style={{ color: theme.uiAccent }}
          >
            Lighting up the Sapphire Starlight Tree...
          </div>
        }
      >
        <Experience
          key={experienceKey}
          mode={mode}
          audioRef={audioRef}
          handRef={handRef}
          config={config}
          theme={theme}
          images={visibleGalleryImages}
          colorBurstId={colorBurstId}
          finaleLabel={debouncedFinaleLabel}
          finaleSubtitle={debouncedFinaleSubtitle}
          carouselOpen={carouselOpen}
          activePhotoIndex={activePhotoIndex}
          carouselDragOffsetRef={carouselDragOffsetRef}
          carouselDraggingRef={carouselDraggingRef}
          onSelectPhoto={handleSelectPhoto}
          onFpsUpdate={handleFpsUpdate}
          onPinchGrab={handlePinchGrab}
        />
      </Suspense>

      {showIntro && (
        <IntroOverlay
          onFinished={() => setShowIntro(false)}
          soundBlocked={soundBlocked}
        />
      )}
    </div>
  );
};

export default App;
