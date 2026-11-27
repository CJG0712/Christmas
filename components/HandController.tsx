import React, { useEffect, useRef, useState } from 'react';
import { Gesture, HandData } from '../types';
import { GESTURE_LABEL_CN } from '../constants';
import { classifyHandGesture } from '../lib/gestureClassifier';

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
  onLatencyUpdate?: (ms: number) => void;
  cameraScale: number; // 60 - 160 (%)
  showCamera: boolean;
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
    // Fallback if device refuses specific resolution/facingMode constraints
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

const HandController: React.FC<Props> = ({
  handRef,
  onGestureChange,
  onLatencyUpdate,
  cameraScale,
  showCamera,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<EngineStatus>('camera');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [detectedGesture, setDetectedGesture] = useState<Gesture>(Gesture.IDLE);

  // Keep latest callbacks in refs so prop identity changes never tear down MediaPipe
  const onGestureChangeRef = useRef(onGestureChange);
  const onLatencyUpdateRef = useRef(onLatencyUpdate);
  useEffect(() => {
    onGestureChangeRef.current = onGestureChange;
    onLatencyUpdateRef.current = onLatencyUpdate;
  }, [onGestureChange, onLatencyUpdate]);

  const candidateRef = useRef<Gesture>(Gesture.IDLE);
  const candidateFramesRef = useRef(0);
  const committedGestureRef = useRef<Gesture>(Gesture.IDLE);
  const missingFramesRef = useRef(0);
  const isPinchingRef = useRef(false);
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

    const diag = { frames: 0, results: 0, noHand: 0, sendErrors: 0, lastError: '' };
    (window as any).__gestureDiag = diag;

    const onResults = (results: any) => {
      if (cancelled) return;
      diag.results++;

      if (!modelWarmedUp) {
        modelWarmedUp = true;
        setStatus('ready');
      }

      if (lastSendTsRef.current > 0) {
        const ms = Math.max(1, performance.now() - lastSendTsRef.current);
        // Ignore the one-time cold WASM shader-compile frame (>500ms on first result)
        if (diag.results > 1 || ms < 500) {
          emaLatencyRef.current =
            emaLatencyRef.current === 0 ? ms : emaLatencyRef.current * 0.72 + ms * 0.28;
          const now = performance.now();
          // Throttle UI telemetry updates to ~1.2Hz so React never re-renders on every hand frame
          if (now - lastLatencyEmitRef.current >= 800 || diag.results === 2) {
            lastLatencyEmitRef.current = now;
            onLatencyUpdateRef.current?.(Math.round(emaLatencyRef.current));
          }
        }
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const hasHand = Boolean(results.multiHandLandmarks && results.multiHandLandmarks.length > 0);
      if (!hasHand) diag.noHand++;

      if (canvas && video && video.videoWidth > 0 && video.videoHeight > 0) {
        // Only resize canvas when dimensions actually change (avoids per-frame GPU buffer reallocation)
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        const canvasCtx = canvas.getContext('2d');
        if (canvasCtx) {
          canvasCtx.save();
          canvasCtx.clearRect(0, 0, canvas.width, canvas.height);

          if (hasHand) {
            const landmarks = results.multiHandLandmarks[0];
            canvasCtx.translate(canvas.width, 0);
            canvasCtx.scale(-1, 1);

            if (window.drawConnectors && window.drawLandmarks) {
              window.drawConnectors(canvasCtx, landmarks, window.HAND_CONNECTIONS, {
                color: isPinchingRef.current ? '#f472b6' : '#7dd3fc',
                lineWidth: 2,
              });
              window.drawLandmarks(canvasCtx, landmarks, {
                color: '#f0f9ff',
                lineWidth: 1,
                radius: 2.2,
              });
            }
          }
          canvasCtx.restore();
        }
      }

      if (hasHand) {
        missingFramesRef.current = 0;
        const landmarks = results.multiHandLandmarks[0];
        const result = classifyHandGesture(landmarks, isPinchingRef.current);
        isPinchingRef.current = result.isPinching;

        if (result.gesture !== null) {
          if (result.gesture === candidateRef.current) {
            candidateFramesRef.current++;
          } else {
            candidateRef.current = result.gesture;
            candidateFramesRef.current = 1;
          }

          // Snappy 2-frame lock for both PINCH & mode/digit switching (~160-200ms response at adaptive 10-14Hz)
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

        // Smooth hand coordinates with EMA for silky reticle & 3D scene steering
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
        // 3-frame grace period prevents brief detection blinks from dropping zoomed photos or resetting state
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
      // Wait up to 4s for actual video dimensions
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

      // modelComplexity: 0 uses bundled hand_landmark_lite.tflite (2.0MB vs 5.5MB, ~3x faster)
      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 0,
        minDetectionConfidence: 0.55,
        minTrackingConfidence: 0.52,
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

      // Reusable 320x240 downscale canvas for stubborn cameras that ignore videoConstraints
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
            // Duty-cycle pacing: leave ~55% GPU/main-thread breathing room for smooth 3D rendering
            const elapsed = performance.now() - sendStart;
            const cooldown = Math.max(52, Math.min(115, elapsed * 1.15));
            nextAllowedTime = performance.now() + cooldown;
          });
      };

      rafId = requestAnimationFrame(tick);
    };

    const boot = async () => {
      try {
        // Start camera & MediaPipe script/WASM initialization in parallel to cut startup time in half
        const mpPromise = initMediaPipe();
        mpPromise.catch(() => {}); // Prevent unhandled rejection if camera fails first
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
      // Defer hands.close() off the unmount tick so clicking "停止手势" responds instantly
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
      ? '正在加载轻量手势模型…'
      : errorMsg || '未检测到可用摄像头';

  const statusSubText =
    status === 'error'
      ? '可用底部按钮或键盘 0–7 体验'
      : status === 'model'
      ? '首次需加载约 12MB 离线模型，稍候片刻'
      : '纯本地运行，画面不上传';

  return (
    <div className="fixed bottom-16 left-5 z-40 pointer-events-auto">
      <div
        className="relative overflow-hidden rounded-2xl transition-all duration-200"
        style={{
          width: `${widthPx}px`,
          height: `${heightPx}px`,
          background: 'rgba(4, 10, 26, 0.9)',
          border: '1px solid rgba(147, 213, 255, 0.34)',
          boxShadow: '0 14px 36px rgba(1, 4, 16, 0.72), 0 0 22px rgba(56, 189, 248, 0.14)',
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
            {status === 'ready' ? GESTURE_LABEL_CN[detectedGesture] : status === 'model' ? '模型加载中…' : '准备中…'}
          </span>
          <span className="text-sky-300/60">{cameraScale}%</span>
        </div>
      </div>
    </div>
  );
};

export default HandController;
