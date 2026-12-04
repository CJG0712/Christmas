import React, { useEffect, useRef, useState } from 'react';
import { Gesture, HandData } from '../types';
import { GESTURE_LABEL_CN } from '../constants';
import { classifyHandGesture, classifyTwoHandHeart } from '../lib/gestureClassifier';

declare global {
  interface Window {
    Hands: any;
    HAND_CONNECTIONS: any;
    drawConnectors: any;
    drawLandmarks: any;
  }
}

interface Props {
  handRef: React.MutableRefObject<HandData>;
  onGestureChange: (gesture: Gesture) => void;
  onTwoHandHeart?: () => void;
  onPhotoSwipe?: (direction: 'prev' | 'next') => void;
  onLatencyUpdate?: (ms: number) => void;
  cameraScale: number; // 60 - 160 (%)
  showCamera: boolean;
  accentColor?: string;
  swipeEnabled?: boolean;
}

type EngineStatus = 'camera' | 'model' | 'ready' | 'error';

const MEDIAPIPE_SCRIPTS = [
  'mediapipe/drawing_utils/drawing_utils.js',
  'mediapipe/hands/hands.js',
];

const resolveAssetUrl = (relativePath: string): string => {
  try {
    return new URL(relativePath, document.baseURI).href;
  } catch {
    return relativePath;
  }
};

// Cache in-flight / completed script promises so toggling hand tracking off/on never races
const scriptLoadCache = new Map<string, Promise<void>>();

const loadScriptOnce = (relativeSrc: string): Promise<void> => {
  const url = resolveAssetUrl(relativeSrc);
  const cached = scriptLoadCache.get(url);
  if (cached) return cached;

  const promise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[data-mp-src="${relativeSrc}"]`) as HTMLScriptElement | null;
    if (existing && existing.dataset.loaded === '1') {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = url;
    script.async = false;
    script.dataset.mpSrc = relativeSrc;
    script.onload = () => {
      script.dataset.loaded = '1';
      resolve();
    };
    script.onerror = () => {
      scriptLoadCache.delete(url);
      script.remove();
      reject(new Error(`手势引擎脚本加载失败：${relativeSrc}`));
    };
    document.head.appendChild(script);
  });

  scriptLoadCache.set(url, promise);
  return promise;
};

const requestCameraStream = async (): Promise<MediaStream> => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('当前浏览器不支持调用摄像头（请使用 HTTPS 现代浏览器）');
  }

  // Lightweight 320x240 @ 24fps front camera cuts MediaPipe inference latency by 4-8x
  const preferredConstraints: MediaStreamConstraints = {
    audio: false,
    video: {
      facingMode: { ideal: 'user' },
      width: { ideal: 320, max: 480 },
      height: { ideal: 240, max: 360 },
      frameRate: { ideal: 24, max: 30 },
    },
  };

  try {
    return await navigator.mediaDevices.getUserMedia(preferredConstraints);
  } catch (err: any) {
    if (err?.name === 'OverconstrainedError' || err?.name === 'ConstraintNotSatisfiedError') {
      return await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    }
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
      throw new Error('摄像头权限被拒绝，请在浏览器地址栏允许访问摄像头');
    }
    if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
      throw new Error('未检测到可用摄像头设备');
    }
    if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
      throw new Error('摄像头正被其他软件占用，请关闭后重试');
    }
    throw new Error('无法启动摄像头，请检查权限或重试');
  }
};

function drawPreviewHeartBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.bezierCurveTo(-18, -2, -16, -16, -8, -16);
  ctx.bezierCurveTo(-2, -16, 0, -10, 0, -7);
  ctx.bezierCurveTo(0, -10, 2, -16, 8, -16);
  ctx.bezierCurveTo(16, -16, 18, -2, 0, 12);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.restore();
}

const HandController: React.FC<Props> = ({
  handRef,
  onGestureChange,
  onTwoHandHeart,
  onPhotoSwipe,
  onLatencyUpdate,
  cameraScale,
  showCamera,
  accentColor = '#7dd3fc',
  swipeEnabled = true,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<EngineStatus>('camera');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [detectedGesture, setDetectedGesture] = useState<Gesture>(Gesture.IDLE);

  // Keep latest callbacks & color in refs so prop changes never restart MediaPipe
  const onGestureChangeRef = useRef(onGestureChange);
  const onTwoHandHeartRef = useRef(onTwoHandHeart);
  const onPhotoSwipeRef = useRef(onPhotoSwipe);
  const onLatencyUpdateRef = useRef(onLatencyUpdate);
  const accentColorRef = useRef(accentColor);
  const swipeEnabledRef = useRef(swipeEnabled);

  useEffect(() => {
    onGestureChangeRef.current = onGestureChange;
    onTwoHandHeartRef.current = onTwoHandHeart;
    onPhotoSwipeRef.current = onPhotoSwipe;
    onLatencyUpdateRef.current = onLatencyUpdate;
    accentColorRef.current = accentColor;
    swipeEnabledRef.current = swipeEnabled;
  }, [onGestureChange, onTwoHandHeart, onPhotoSwipe, onLatencyUpdate, accentColor, swipeEnabled]);

  const candidateRef = useRef<Gesture>(Gesture.IDLE);
  const candidateFramesRef = useRef(0);
  const committedGestureRef = useRef<Gesture>(Gesture.IDLE);
  const missingFramesRef = useRef(0);
  const isPinchingRef = useRef(false);

  // Two-hand heart latch & cooldown state (edge-triggered so holding 🫶 switches color once cleanly)
  const heartFramesRef = useRef(0);
  const heartReleaseFramesRef = useRef(0);
  const heartLatchedRef = useRef(false);
  const lastHeartTriggerTsRef = useRef(0);
  const suppressSingleHandUntilRef = useRef(0);

  // Horizontal swipe gesture tracking buffer
  const swipeTrailRef = useRef<{ t: number; x: number; y: number }[]>([]);
  const lastSwipeTsRef = useRef(0);

  const smoothPosRef = useRef<{ x: number; y: number; initialized: boolean }>({
    x: 0.5,
    y: 0.5,
    initialized: false,
  });
  const lastSendTsRef = useRef(0);
  const emaLatencyRef = useRef(0);
  const lastLatencyEmitRef = useRef(0);

  useEffect(() => {
    if (!showCamera) return;

    let hands: any = null;
    let stream: MediaStream | null = null;
    let rafId: number | null = null;
    let cancelled = false;
    let modelWarmedUp = false;

    setStatus('camera');
    setErrorMsg('');

    const diag = { frames: 0, results: 0, noHand: 0, twoHands: 0, hearts: 0, swipes: 0, sendErrors: 0, lastError: '' };
    (window as any).__gestureDiag = diag;

    const onResults = (results: any) => {
      if (cancelled) return;
      diag.results++;

      if (!modelWarmedUp) {
        modelWarmedUp = true;
        setStatus('ready');
      }

      const now = performance.now();
      if (lastSendTsRef.current > 0) {
        const ms = Math.max(1, now - lastSendTsRef.current);
        if (diag.results > 1 || ms < 500) {
          emaLatencyRef.current =
            emaLatencyRef.current === 0 ? ms : emaLatencyRef.current * 0.72 + ms * 0.28;
          if (now - lastLatencyEmitRef.current >= 800 || diag.results === 2) {
            lastLatencyEmitRef.current = now;
            onLatencyUpdateRef.current?.(Math.round(emaLatencyRef.current));
          }
        }
      }

      const allHands: any[][] = results.multiHandLandmarks || [];
      const handCount = allHands.length;
      if (handCount === 0) diag.noHand++;
      if (handCount >= 2) diag.twoHands++;

      // Check Priority 0: Two-Hand Heart (🫶 双手合并比心 -> 切换颜色 + 圣诞小鹿 + 同色系爱心)
      let heartCheck = {
        isHeart: false,
        centerX: 0.5,
        centerY: 0.5,
        upperDistNorm: 99,
        thumbDistNorm: 99,
        lobeSpanNorm: 0,
      };
      if (handCount >= 2) {
        heartCheck = classifyTwoHandHeart(allHands[0], allHands[1]);
      }

      // Draw hand skeleton overlay (supports both 1-hand and 2-hand visualization!)
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (canvas && video && video.videoWidth > 0 && video.videoHeight > 0) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        const canvasCtx = canvas.getContext('2d');
        if (canvasCtx) {
          canvasCtx.save();
          canvasCtx.clearRect(0, 0, canvas.width, canvas.height);

          if (handCount > 0) {
            canvasCtx.translate(canvas.width, 0);
            canvasCtx.scale(-1, 1);

            const lineColor = heartCheck.isHeart
              ? accentColorRef.current
              : isPinchingRef.current
              ? '#f472b6'
              : '#7dd3fc';

            if (window.drawConnectors && window.drawLandmarks) {
              for (let h = 0; h < handCount; h++) {
                window.drawConnectors(canvasCtx, allHands[h], window.HAND_CONNECTIONS, {
                  color: lineColor,
                  lineWidth: heartCheck.isHeart ? 2.6 : 2,
                });
                window.drawLandmarks(canvasCtx, allHands[h], {
                  color: '#f0f9ff',
                  lineWidth: 1,
                  radius: 2.2,
                });
              }
            }

            if (heartCheck.isHeart) {
              drawPreviewHeartBadge(
                canvasCtx,
                heartCheck.centerX * canvas.width,
                heartCheck.centerY * canvas.height,
                accentColorRef.current
              );
            }
          }
          canvasCtx.restore();
        }
      }

      // Process Two-Hand Heart state machine first (strictly non-conflicting with single-hand modes)
      if (heartCheck.isHeart) {
        missingFramesRef.current = 0;
        heartFramesRef.current++;
        heartReleaseFramesRef.current = 0;
        swipeTrailRef.current = [];
        suppressSingleHandUntilRef.current = now + 450;

        if (heartFramesRef.current >= 2) {
          if (committedGestureRef.current !== Gesture.TWO_HAND_HEART) {
            committedGestureRef.current = Gesture.TWO_HAND_HEART;
            setDetectedGesture(Gesture.TWO_HAND_HEART);
            onGestureChangeRef.current(Gesture.TWO_HAND_HEART);
          }

          if (!heartLatchedRef.current && now - lastHeartTriggerTsRef.current >= 1600) {
            heartLatchedRef.current = true;
            lastHeartTriggerTsRef.current = now;
            diag.hearts++;
            onTwoHandHeartRef.current?.();
          }
        }

        handRef.current.isPresent = true;
        handRef.current.isPinching = false;
        handRef.current.gesture = Gesture.TWO_HAND_HEART;
        handRef.current.x = 1 - heartCheck.centerX;
        handRef.current.y = heartCheck.centerY;
        return;
      } else {
        heartFramesRef.current = 0;
        if (heartLatchedRef.current) {
          heartReleaseFramesRef.current++;
          if (heartReleaseFramesRef.current >= 2) {
            heartLatchedRef.current = false;
            heartReleaseFramesRef.current = 0;
          }
        }
      }

      // Single-hand tracking & swipe photo navigation
      if (handCount > 0) {
        missingFramesRef.current = 0;

        // Suppress accidental single-hand mode fires right after releasing two-hand heart
        if (now < suppressSingleHandUntilRef.current) {
          return;
        }

        const landmarks = allHands[0];
        const result = classifyHandGesture(landmarks, isPinchingRef.current);
        isPinchingRef.current = result.isPinching;

        // Horizontal wave/swipe detection for silky left/right photo selection
        const palmAnchor = landmarks[9];
        const mirroredX = 1 - palmAnchor.x;
        const mirroredY = palmAnchor.y;

        if (swipeEnabledRef.current && handCount === 1 && !result.isPinching) {
          const trail = swipeTrailRef.current;
          trail.push({ t: now, x: mirroredX, y: mirroredY });
          // Trim samples older than 340ms
          while (trail.length > 0 && now - trail[0].t > 340) {
            trail.shift();
          }

          if (trail.length >= 3 && now - lastSwipeTsRef.current >= 480) {
            const oldest = trail[0];
            const latest = trail[trail.length - 1];
            const dt = latest.t - oldest.t;
            const dx = latest.x - oldest.x;
            const dy = latest.y - oldest.y;

            // Purposeful horizontal swipe: >= 21% viewport width in 65-340ms, mostly horizontal
            if (
              dt >= 65 &&
              dt <= 340 &&
              Math.abs(dx) >= 0.21 &&
              Math.abs(dx) > Math.abs(dy) * 1.6
            ) {
              lastSwipeTsRef.current = now;
              swipeTrailRef.current = [];
              diag.swipes++;
              // Swiping hand right-to-left (dx < 0) advances to next photo, left-to-right (dx > 0) goes to prev
              onPhotoSwipeRef.current?.(dx < 0 ? 'next' : 'prev');
            }
          }
        } else {
          swipeTrailRef.current = [];
        }

        if (result.gesture !== null) {
          if (result.gesture === candidateRef.current) {
            candidateFramesRef.current++;
          } else {
            candidateRef.current = result.gesture;
            candidateFramesRef.current = 1;
          }

          const requiredFrames = 2;
          if (
            candidateFramesRef.current >= requiredFrames &&
            result.gesture !== committedGestureRef.current
          ) {
            committedGestureRef.current = result.gesture;
            setDetectedGesture(result.gesture);
            onGestureChangeRef.current(result.gesture);
          }
        }

        const anchor = result.isPinching ? landmarks[8] : landmarks[9];
        const rawX = 1 - anchor.x;
        const rawY = anchor.y;
        if (!smoothPosRef.current.initialized) {
          smoothPosRef.current = { x: rawX, y: rawY, initialized: true };
        } else {
          const alpha = result.isPinching ? 0.52 : 0.42;
          smoothPosRef.current.x += (rawX - smoothPosRef.current.x) * alpha;
          smoothPosRef.current.y += (rawY - smoothPosRef.current.y) * alpha;
        }

        handRef.current.x = smoothPosRef.current.x;
        handRef.current.y = smoothPosRef.current.y;
        handRef.current.gesture = committedGestureRef.current;
        handRef.current.isPinching = result.isPinching;
        handRef.current.isPresent = true;
      } else {
        missingFramesRef.current++;
        swipeTrailRef.current = [];
        if (missingFramesRef.current >= 3) {
          candidateFramesRef.current = 0;
          isPinchingRef.current = false;
          smoothPosRef.current.initialized = false;
          handRef.current.isPresent = false;
          handRef.current.isPinching = false;
          if (committedGestureRef.current !== Gesture.IDLE) {
            committedGestureRef.current = Gesture.IDLE;
            setDetectedGesture(Gesture.IDLE);
            onGestureChangeRef.current(Gesture.IDLE);
          }
        }
      }
    };

    const initCamera = async () => {
      stream = await requestCameraStream();
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const video = videoRef.current;
      if (!video) throw new Error('摄像头画面初始化失败');
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play().catch(() => {});
      const deadline = performance.now() + 4000;
      while (!cancelled && (video.readyState < 2 || video.videoWidth === 0)) {
        if (performance.now() > deadline) {
          throw new Error('摄像头视频流未能就绪，请重新开启');
        }
        await new Promise((r) => setTimeout(r, 80));
      }
    };

    const initMediaPipe = async () => {
      for (const src of MEDIAPIPE_SCRIPTS) {
        await loadScriptOnce(src);
        if (cancelled) return;
      }
      if (!window.Hands) throw new Error('本地 MediaPipe 手势模块未能加载');

      hands = new window.Hands({
        locateFile: (file: string) => resolveAssetUrl(`mediapipe/hands/${file}`),
      });

      // maxNumHands: 2 enables Two-Hand Heart (🫶) while keeping lightweight modelComplexity: 0
      hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 0,
        minDetectionConfidence: 0.54,
        minTrackingConfidence: 0.50,
      });
      hands.onResults(onResults);

      if (typeof hands.initialize === 'function') {
        await hands.initialize();
      }
    };

    const startAdaptiveLoop = () => {
      let lastVideoTime = -1;
      let nextAllowedTime = 0;
      let sending = false;

      const captureCanvas = document.createElement('canvas');
      let captureCtx: CanvasRenderingContext2D | null = null;

      const tick = (now: number) => {
        if (cancelled) return;
        rafId = requestAnimationFrame(tick);

        const v = videoRef.current;
        if (!v || !hands || v.paused || v.readyState < 2 || v.videoWidth === 0) return;
        if (sending) return;
        if (now < nextAllowedTime) return;
        if (v.currentTime === lastVideoTime) return;

        lastVideoTime = v.currentTime;
        sending = true;
        diag.frames++;
        const sendStart = performance.now();
        lastSendTsRef.current = sendStart;

        let inputImage: HTMLVideoElement | HTMLCanvasElement = v;
        if (v.videoWidth > 480) {
          const targetW = 320;
          const targetH = Math.max(180, Math.round((v.videoHeight / v.videoWidth) * targetW));
          if (captureCanvas.width !== targetW || captureCanvas.height !== targetH) {
            captureCanvas.width = targetW;
            captureCanvas.height = targetH;
          }
          if (!captureCtx) captureCtx = captureCanvas.getContext('2d');
          if (captureCtx) {
            captureCtx.drawImage(v, 0, 0, targetW, targetH);
            inputImage = captureCanvas;
          }
        }

        hands
          .send({ image: inputImage })
          .catch((e: any) => {
            diag.sendErrors++;
            diag.lastError = String((e && e.message) || e).slice(0, 200);
            if (diag.sendErrors >= 5 && !cancelled) {
              setErrorMsg('手势推理异常，请刷新页面或更换浏览器重试');
              setStatus('error');
            }
          })
          .finally(() => {
            sending = false;
            // Adaptive duty-cycle pacing keeps 3D scene silky smooth even with 2-hand detection
            const elapsed = performance.now() - sendStart;
            const cooldown = Math.max(52, Math.min(115, elapsed * 1.15));
            nextAllowedTime = performance.now() + cooldown;
          });
      };

      rafId = requestAnimationFrame(tick);
    };

    const boot = async () => {
      try {
        const mpPromise = initMediaPipe();
        mpPromise.catch(() => {});
        await initCamera();
        if (cancelled) return;
        setStatus('model');
        await mpPromise;
        if (cancelled) return;
        startAdaptiveLoop();
      } catch (err: any) {
        if (!cancelled) {
          console.error('HandController init failed:', err);
          setErrorMsg(err?.message || '未检测到可用摄像头');
          setStatus('error');
        }
      }
    };

    boot();

    return () => {
      cancelled = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      handRef.current.isPresent = false;
      handRef.current.isPinching = false;
      const instanceToClose = hands;
      hands = null;
      if (instanceToClose) {
        window.setTimeout(() => {
          try {
            instanceToClose.close();
          } catch {}
        }, 50);
      }
    };
  }, [handRef, showCamera]);

  if (!showCamera) return null;

  const baseW = 240;
  const baseH = 156;
  const widthPx = Math.round((baseW * cameraScale) / 100);
  const heightPx = Math.round((baseH * cameraScale) / 100);

  const statusText =
    status === 'camera'
      ? '正在请求摄像头…'
      : status === 'model'
      ? '正在加载轻量双手模型…'
      : errorMsg || '未检测到可用摄像头';

  const statusSubText =
    status === 'error'
      ? '可用底部按钮或键盘体验'
      : status === 'model'
      ? '首次需加载约 12MB 离线模型，支持双手比心'
      : '纯本地运行，画面不上传';

  return (
    <div className="fixed bottom-16 left-5 z-40 pointer-events-auto">
      <div
        className="relative overflow-hidden rounded-2xl transition-all duration-200"
        style={{
          width: `${widthPx}px`,
          height: `${heightPx}px`,
          background: 'rgba(4, 10, 26, 0.9)',
          border: `1px solid ${detectedGesture === Gesture.TWO_HAND_HEART ? accentColor : 'rgba(147, 213, 255, 0.34)'}`,
          boxShadow: `0 14px 36px rgba(1, 4, 16, 0.72), 0 0 22px ${
            detectedGesture === Gesture.TWO_HAND_HEART ? `${accentColor}66` : 'rgba(56, 189, 248, 0.14)'
          }`,
        }}
      >
        {status !== 'ready' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-xs text-sky-200/90 gap-1 px-3 text-center bg-[#040a1a]/75 backdrop-blur-[2px]">
            <span>{statusText}</span>
            <span className="text-[10px] text-sky-300/60 leading-snug">{statusSubText}</span>
          </div>
        )}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute top-0 left-0 w-full h-full object-cover opacity-65"
          style={{ transform: 'scaleX(-1)' }}
        />
        <canvas ref={canvasRef} className="absolute top-0 left-0 w-full h-full object-cover" />

        <div
          className="absolute bottom-2 left-2 right-2 px-2.5 py-1 rounded-full text-[10px] flex items-center justify-between text-sky-100/90 backdrop-blur-md"
          style={{
            background: 'rgba(5, 13, 32, 0.72)',
            border: '1px solid rgba(147, 213, 255, 0.22)',
          }}
        >
          <span className="flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                status === 'error'
                  ? 'bg-rose-400'
                  : status === 'ready'
                  ? 'bg-emerald-300 animate-pulse'
                  : 'bg-sky-300 animate-pulse'
              }`}
            />
            {status === 'ready'
              ? GESTURE_LABEL_CN[detectedGesture]
              : status === 'model'
              ? '模型加载中…'
              : '准备中…'}
          </span>
          <span className="text-sky-300/60">{cameraScale}%</span>
        </div>
      </div>
    </div>
  );
};

export default HandController;
