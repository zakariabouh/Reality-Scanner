import {
  AlertCircle,
  Camera,
  Check,
  FlipHorizontal,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Zap,
  ZapOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { DEMO_SCANS } from '../data/demoScans';
import { captureVideoFrame, compressDataUrl, compressImageFile } from '../utils/imageCompression';

export type ScanLifecycleState =
  | 'idle'
  | 'preparing'
  | 'analyzing'
  | 'error';

interface CameraScannerViewProps {
  aiConfigured: boolean;
  compressUploads: boolean;
  onAnalyzeImage: (imageDataUrl: string) => Promise<void>;
  isAnalyzing: boolean;
  analysisError: string | null;
  onClearError: () => void;
}

export function CameraScannerView({
  aiConfigured,
  compressUploads,
  onAnalyzeImage,
  isAnalyzing,
  analysisError,
  onClearError,
}: CameraScannerViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [permissionState, setPermissionState] = useState<'prompt' | 'active' | 'denied' | 'unavailable'>('prompt');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [lifecycle, setLifecycle] = useState<ScanLifecycleState>('idle');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setTorchSupported(false);
    setTorchEnabled(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCamera();
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setPermissionState('unavailable');
        setCameraError('Live camera streaming is not supported in this browser environment. You can upload a photo from your device or test a sample image.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const videoTrack = stream.getVideoTracks()[0];
        const caps = videoTrack?.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
        setTorchSupported(Boolean(caps && caps.torch));
        setPermissionState('active');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
          setPermissionState('denied');
          setCameraError('Camera permission was denied. Enable camera access in your browser settings or upload an image from your gallery.');
        } else {
          setPermissionState('unavailable');
          setCameraError('No active camera hardware was detected. Use gallery upload or sample photography below to scan with Gemini AI.');
        }
      }
    },
    [stopCamera],
  );

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    try {
      const next = !torchEnabled;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchEnabled(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSwitchCamera = async () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    if (permissionState === 'active') {
      await startCamera(nextMode);
    }
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current) return;
    onClearError();
    try {
      const dataUrl = captureVideoFrame(videoRef.current, compressUploads ? 1280 : 1920, 0.86);
      setCapturedImage(dataUrl);
      stopCamera();
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Unable to capture camera frame.');
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onClearError();
    setLifecycle('preparing');
    try {
      const compressed = await compressImageFile(file, compressUploads ? 1280 : 2048, 0.85);
      setCapturedImage(compressed);
      stopCamera();
      setLifecycle('idle');
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Could not read image file.');
      setLifecycle('error');
    } finally {
      e.target.value = '';
    }
  };

  const handleAnalyzeCaptured = async () => {
    if (!capturedImage || isAnalyzing) return;
    setLifecycle('analyzing');
    await onAnalyzeImage(capturedImage);
    setLifecycle('idle');
  };

  const handleLoadSampleImage = async (imagePath: string) => {
    onClearError();
    setLifecycle('preparing');
    try {
      const compressed = await compressDataUrl(imagePath, 1280, 0.86);
      setCapturedImage(compressed);
      stopCamera();
      setLifecycle('idle');
    } catch {
      setCameraError('Failed to load sample photograph.');
      setLifecycle('error');
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    onClearError();
    setLifecycle('idle');
    if (permissionState === 'active') {
      startCamera(facingMode);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Visual Scanner
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Point at anything you want to understand, or upload a photo from your device.
          </p>
        </div>
        {!aiConfigured && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
            AI Key Missing: Configure <span className="font-mono">GEMINI_API_KEY</span> in Settings &gt; Secrets to run live scans.
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Viewfinder Stage */}
        <div className="lg:col-span-8 space-y-4">
          <div
            data-testid="scanner-viewport"
            className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0D1119]"
          >
            {/* Active Video Stream */}
            {!capturedImage && (
              <video
                ref={videoRef}
                playsInline
                muted
                className={`h-full w-full object-cover ${
                  permissionState === 'active' ? 'block' : 'hidden'
                }`}
              />
            )}

            {/* Captured Still Image */}
            {capturedImage && (
              <img
                src={capturedImage}
                alt="Captured subject ready for AI analysis"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain bg-black"
              />
            )}

            {/* Minimal Scanning Reticle Corners (visible during live preview or active AI scan) */}
            {(permissionState === 'active' || isAnalyzing) && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-6 sm:inset-10">
                <div className="absolute top-0 left-0 h-7 w-7 border-t-2 border-l-2 border-cyan-400/80 rounded-tl-md" />
                <div className="absolute top-0 right-0 h-7 w-7 border-t-2 border-r-2 border-cyan-400/80 rounded-tr-md" />
                <div className="absolute bottom-0 left-0 h-7 w-7 border-b-2 border-l-2 border-cyan-400/80 rounded-bl-md" />
                <div className="absolute bottom-0 right-0 h-7 w-7 border-b-2 border-r-2 border-cyan-400/80 rounded-br-md" />
              </div>
            )}

            {/* Real Processing Scan Sweep tied strictly to actual AI request */}
            {isAnalyzing && (
              <div
                role="status"
                aria-live="polite"
                className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#090C12]/70 backdrop-blur-[2px]"
              >
                <div className="pointer-events-none absolute inset-x-10 top-8 h-16 overflow-hidden">
                  <div className="h-0.5 w-full bg-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.8)] animate-scan-sweep" />
                </div>
                <div className="rounded-xl border border-cyan-400/30 bg-[#111622]/95 px-6 py-4 text-center space-y-1.5">
                  <div className="text-sm font-semibold text-white">
                    Analyzing visual structure...
                  </div>
                  <div className="text-xs text-slate-400">
                    Identifying object, mapping visible components, and checking surface condition
                  </div>
                </div>
              </div>
            )}

            {/* Camera Permission / Fallback Prompt Overlay */}
            {!capturedImage && permissionState !== 'active' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#141B29] text-cyan-400">
                  <Camera className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <h2 className="text-base font-semibold text-white">
                    {permissionState === 'prompt'
                      ? 'Point at anything you want to understand'
                      : 'Camera unavailable — upload or test a sample'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    {cameraError ||
                      'Grant camera permission for a live viewfinder, or choose an existing photo from your device.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {permissionState === 'prompt' && (
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Enable Camera</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-white hover:bg-white/[0.12] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <ImageIcon className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <span>Upload from Gallery</span>
                  </button>
                </div>
              </div>
            )}

            {/* Top Overlay Instruction */}
            {!capturedImage && permissionState === 'active' && (
              <div className="pointer-events-none absolute top-4 inset-x-0 flex justify-center px-4">
                <span className="rounded-lg bg-black/60 backdrop-blur-sm px-3.5 py-1.5 text-xs font-medium text-slate-200 border border-white/10">
                  Point at anything you want to understand.
                </span>
              </div>
            )}
          </div>

          {/* Primary Camera Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#111622] p-3.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelected}
              aria-label="Upload image from gallery"
              className="hidden"
            />

            {!capturedImage ? (
              <>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Choose photo from gallery"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.08] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <ImageIcon className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <span>Gallery</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    aria-label="Switch front or rear camera"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <FlipHorizontal className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {torchSupported && (
                    <button
                      type="button"
                      onClick={handleToggleTorch}
                      aria-label={torchEnabled ? 'Turn off flashlight' : 'Turn on flashlight'}
                      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/10 ${
                        torchEnabled
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]'
                      } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400`}
                    >
                      {torchEnabled ? (
                        <Zap className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ZapOff className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>

                {permissionState === 'active' ? (
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Capture Photo</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    {permissionState === 'prompt' ? (
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{permissionState === 'prompt' ? 'Enable Camera' : 'Retry Camera'}</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleRetake}
                  disabled={isAnalyzing}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Retake / Choose Another</span>
                </button>
                <button
                  type="button"
                  onClick={handleAnalyzeCaptured}
                  disabled={isAnalyzing}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{isAnalyzing ? 'Analyzing...' : 'Analyze Object'}</span>
                </button>
              </>
            )}
          </div>

          {/* Error Banner */}
          {(analysisError || (lifecycle === 'error' && cameraError)) && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>{analysisError || cameraError}</div>
              </div>
              {capturedImage && (
                <button
                  type="button"
                  onClick={handleAnalyzeCaptured}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-3.5 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry Scan</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Sample Photos & Privacy Explanation */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Test Live AI With Sample Photos
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              No object nearby? Load any sample photograph below into the viewfinder and run a real Gemini multimodal scan.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {DEMO_SCANS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSampleImage(sample.imageDataUrl)}
                  className="group overflow-hidden rounded-lg border border-white/10 bg-[#0D1119] text-left hover:border-cyan-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={sample.imageDataUrl}
                      alt={sample.objectName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-2">
                    <div className="text-xs font-medium text-slate-200 truncate">
                      {sample.objectName}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <span>Privacy & Capture Handling</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Reality Scanner never uploads video streams continuously. Images are compressed locally and sent to our secure backend only when you press <span className="text-slate-200 font-medium">Analyze Object</span>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
