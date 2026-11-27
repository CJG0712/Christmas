import React, { useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { Gesture, HandData } from '../types';
import { GESTURE_LABEL_CN } from '../constants';
import { classifyHandGesture } from '../lib/gestureClassifier';

declare global {
  interface Window {
    Hands: any;
    Camera: any;
  }
}

interface Props {
  handRef: React.MutableRefObject<HandData>;
  onGestureChange: (gesture: Gesture) => void;
  onLatencyUpdate?: (ms: number) => void;
  cameraScale: number; // 60 - 160 (%)
  showCamera: boolean;
}

const MEDIAPIPE_SCRIPTS = [
  'mediapipe/control_utils/control_utils.js',
  'mediapipe/drawing_utils/drawing_utils.js',
  'mediapipe/hands/hands.js',
];

const loadScript = (src: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
};

const HandController: React.FC<Props> = ({
  handRef,
  onGestureChange,
  onLatencyUpdate,
  cameraScale,
  showCamera,
}) => {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [detectedGesture, setDetectedGesture] = useState<Gesture>(Gesture.IDLE);

  const candidateRef = useRef<Gesture>(Gesture.IDLE);
  const candidateFramesRef = useRef(0);
  const committedGestureRef = useRef<Gesture>(Gesture.IDLE);
  const isPinchingRef = useRef(false);
  const lastSendTsRef = useRef(0);

  useEffect(() => {
    let hands: any = null;
    let pumpId: number | null = null;
    let cancelled = false;

    const diag = { frames: 0, results: 0, noHand: 0, sendErrors: 0, lastError: '' };
    (window as any).__gestureDiag = diag;

    const onResults = (results: any) => {
      diag.results++;
      if (lastSendTsRef.current > 0) {
        const ms = Math.max(1, Math.round(performance.now() - lastSendTsRef.current));
        onLatencyUpdate?.(ms);
      }
      if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) diag.noHand++;

      if (canvasRef.current && webcamRef.current && webcamRef.current.video) {
        const videoWidth = webcamRef.current.video.videoWidth;
        const videoHeight = webcamRef.current.video.videoHeight;
        canvasRef.current.width = videoWidth;
        canvasRef.current.height = videoHeight;

        const canvasCtx = canvasRef.current.getContext('2d');
        if (canvasCtx) {
          canvasCtx.save();
          canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

          if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];
            const drawingUtils = window as any;

            canvasCtx.translate(videoWidth, 0);
            canvasCtx.scale(-1, 1);
            if (drawingUtils.drawConnectors && drawingUtils.drawLandmarks) {
              drawingUtils.drawConnectors(canvasCtx, landmarks, drawingUtils.HAND_CONNECTIONS, {
                color: isPinchingRef.current ? '#f472b6' : '#7dd3fc',
                lineWidth: 2,
              });
              drawingUtils.drawLandmarks(canvasCtx, landmarks, {
                color: '#f0f9ff',
                lineWidth: 1,
                radius: 2.5,
              });
            }

            const result = classifyHandGesture(landmarks, isPinchingRef.current);
            isPinchingRef.current = result.isPinching;

            if (result.gesture !== null) {
              if (result.gesture === candidateRef.current) {
                candidateFramesRef.current++;
              } else {
                candidateRef.current = result.gesture;
                candidateFramesRef.current = 1;
              }

              // Fast 2-frame lock for PINCH photo grab; strict 4-frame stability for mode/digit switching
              const requiredFrames = result.gesture === Gesture.PINCH ? 2 : 4;
              if (
                candidateFramesRef.current >= requiredFrames &&
                result.gesture !== committedGestureRef.current
              ) {
                committedGestureRef.current = result.gesture;
                setDetectedGesture(result.gesture);
                onGestureChange(result.gesture);
              }
            }

            // Use index tip when pinching/aiming for photo precision; palm center otherwise
            const anchor = result.isPinching ? landmarks[8] : landmarks[9];
            handRef.current.x = 1 - anchor.x;
            handRef.current.y = anchor.y;
            handRef.current.gesture = committedGestureRef.current;
            handRef.current.isPinching = result.isPinching;
            handRef.current.isPresent = true;
          } else {
            candidateFramesRef.current = 0;
            isPinchingRef.current = false;
            handRef.current.isPresent = false;
            handRef.current.isPinching = false;
            if (committedGestureRef.current !== Gesture.IDLE) {
              committedGestureRef.current = Gesture.IDLE;
              setDetectedGesture(Gesture.IDLE);
              onGestureChange(Gesture.IDLE);
            }
          }
          canvasCtx.restore();
        }
      }
    };

    const startPump = (): Promise<void> => {
      return new Promise((resolve, reject) => {
        const waitVideo = (n: number) => {
          if (cancelled) return;
          const video = webcamRef.current && webcamRef.current.video;
          if (video && video.readyState >= 2) {
            let lastTime = -1;
            let sending = false;
            pumpId = window.setInterval(async () => {
              if (cancelled) return;
              const v = webcamRef.current && webcamRef.current.video;
              if (!v || !hands || v.paused || v.readyState < 2 || sending) return;
              if (v.currentTime === lastTime) return;
              lastTime = v.currentTime;
              sending = true;
              diag.frames++;
              lastSendTsRef.current = performance.now();
              try {
                await hands.send({ image: v });
              } catch (e: any) {
                diag.sendErrors++;
                diag.lastError = String((e && e.message) || e).slice(0, 200);
              } finally {
                sending = false;
              }
            }, 95);
            if (!cancelled) setStatus('ready');
            resolve();
          } else if (n > 0) {
            setTimeout(() => waitVideo(n - 1), 450);
          } else {
            reject(new Error('Camera video not ready'));
          }
        };
        waitVideo(22);
      });
    };

    const loadMediaPipe = async () => {
      try {
        await Promise.all(MEDIAPIPE_SCRIPTS.map(loadScript));
        if (cancelled) return;
        if (!(window as any).Hands) throw new Error('MediaPipe globals missing');

        hands = new (window as any).Hands({
          locateFile: (file: string) => 'mediapipe/hands/' + file,
        });
        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.58,
          minTrackingConfidence: 0.58,
        });
        hands.onResults(onResults);
        await startPump();
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to initialize MediaPipe', err);
          setStatus('error');
        }
      }
    };

    loadMediaPipe();

    return () => {
      cancelled = true;
      if (pumpId !== null) window.clearInterval(pumpId);
      if (hands) hands.close();
      handRef.current.isPresent = false;
      handRef.current.isPinching = false;
    };
  }, [handRef, onGestureChange, onLatencyUpdate, showCamera]);

  if (!showCamera) return null;

  const baseW = 240;
  const baseH = 156;
  const widthPx = Math.round((baseW * cameraScale) / 100);
  const heightPx = Math.round((baseH * cameraScale) / 100);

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
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-xs text-sky-200/85 gap-1 px-3 text-center">
            <span>{status === 'loading' ? '正在启动本地手势引擎…' : '未检测到可用摄像头'}</span>
            <span className="text-[10px] text-sky-300/50">
              {status === 'loading' ? '纯本地运行，画面不上传' : '可用底部按钮或键盘 0–7 体验'}
            </span>
          </div>
        )}
        <Webcam
          ref={webcamRef}
          audio={false}
          mirrored={true}
          className="absolute top-0 left-0 w-full h-full object-cover opacity-65"
          width={320}
          height={240}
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
                  : status === 'loading'
                  ? 'bg-sky-300 animate-pulse'
                  : 'bg-cyan-300 animate-pulse'
              }`}
            />
            {GESTURE_LABEL_CN[detectedGesture]}
          </span>
          <span className="text-sky-300/60">{cameraScale}%</span>
        </div>
      </div>
    </div>
  );
};

export default HandController;
