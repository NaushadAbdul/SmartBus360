import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  Keyboard,
  RefreshCw,
  SwitchCamera,
  XCircle,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { AvatarBox } from './AvatarBox';
import type { AttendanceSession, ScanResultPayload } from '../types';

interface MobileBarcodeScannerProps {
  sessions: AttendanceSession[];
  todayIST: string;
  onAttendanceRecorded?: () => void;
}

function playFeedbackTone(kind: 'success' | 'duplicate' | 'error') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'success') {
      osc.frequency.value = 880;
      gain.gain.value = 0.08;
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } else if (kind === 'duplicate') {
      osc.frequency.value = 520;
      gain.gain.value = 0.08;
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    } else {
      osc.frequency.value = 260;
      gain.gain.value = 0.08;
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    }
  } catch {
    // ignore audio restrictions
  }
}

export function MobileBarcodeScanner({
  sessions,
  todayIST,
  onAttendanceRecorded,
}: MobileBarcodeScannerProps) {
  const defaultSession = sessions.find((s) => s.isDefault) ?? sessions[0];
  const [selectedSessionId, setSelectedSessionId] = useState<string>(defaultSession?.id ?? '');
  const [isScanning, setIsScanning] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Scanner idle. Select session and press Start Scanning.');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [facingPreference, setFacingPreference] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResultPayload | null>(null);
  const [recentSessionScans, setRecentSessionScans] = useState<ScanResultPayload[]>([]);
  const [manualInput, setManualInput] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const cooldownRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const isStartingRef = useRef(false);

  useEffect(() => {
    if (!selectedSessionId && defaultSession?.id) {
      setSelectedSessionId(defaultSession.id);
    }
  }, [defaultSession?.id, selectedSessionId]);

  const stopCamera = useCallback(() => {
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch {
        // ignore stop error
      }
      controlsRef.current = null;
    }
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore track stop error
        }
      });
      activeStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
    setIsScanning(false);
    isStartingRef.current = false;
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && isScanning) {
        stopCamera();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopCamera();
    };
  }, [isScanning, stopCamera]);

  const verifyAndRecord = useCallback(
    async (code: string, source: 'BARCODE_SCAN' | 'MANUAL') => {
      const cleaned = code.trim();
      if (!cleaned || submitting) return;

      setSubmitting(true);
      setStatusMessage(
        source === 'MANUAL' ? `Verifying ${cleaned}...` : `Barcode detected: ${cleaned}. Verifying...`,
      );
      try {
        const res = await authFetch('/api/scan', {
          method: 'POST',
          body: JSON.stringify({
            barcodeValue: cleaned,
            sessionId: selectedSessionId || undefined,
            source,
          }),
        });
        const data = (await res.json()) as ScanResultPayload;
        setLastResult(data);
        setRecentSessionScans((prev) => [data, ...prev].slice(0, 8));

        if (data.status === 'RECORDED') {
          playFeedbackTone('success');
          setStatusMessage(`Recorded Present: ${data.student?.fullName ?? cleaned}`);
          onAttendanceRecorded?.();
        } else if (data.status === 'DUPLICATE') {
          playFeedbackTone('duplicate');
          setStatusMessage(`Already marked present: ${data.student?.fullName ?? cleaned}`);
        } else {
          playFeedbackTone('error');
          setStatusMessage(data.message || 'Verification failed.');
        }
      } catch {
        playFeedbackTone('error');
        const errPayload: ScanResultPayload = {
          status: 'ERROR',
          message: 'Network connection error. Please check your connection and try again.',
        };
        setLastResult(errPayload);
        setStatusMessage(errPayload.message);
      } finally {
        setSubmitting(false);
      }
    },
    [onAttendanceRecorded, selectedSessionId, submitting],
  );

  const startCamera = useCallback(
    async (overrideDeviceId?: string, overrideFacing?: 'environment' | 'user') => {
      if (isStartingRef.current) return;
      isStartingRef.current = true;
      stopCamera();
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Camera unavailable in this browser or context. Please use HTTPS or manual entry below.');
        setStatusMessage('Camera unavailable');
        isStartingRef.current = false;
        return;
      }

      try {
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const reader = new BrowserMultiFormatReader(hints, {
          delayBetweenScanAttempts: 180,
          delayBetweenScanSuccess: 900,
        });

        const facing = overrideFacing ?? facingPreference;
        const constraints: MediaStreamConstraints = overrideDeviceId
          ? {
              video: {
                deviceId: { exact: overrideDeviceId },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            }
          : {
              video: {
                facingMode: { ideal: facing },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            };

        setStatusMessage('Requesting camera permission...');
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        activeStreamRef.current = stream;

        // Detect torch capability safely
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
          const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
          setTorchSupported(Boolean(caps?.torch));
        }

        // Enumerate devices once permission granted
        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
          setDevices(videoInputs);
          if (videoTrack?.getSettings()?.deviceId) {
            setSelectedDeviceId(videoTrack.getSettings().deviceId ?? '');
          }
        } catch {
          // ignore enumeration errors
        }

        if (!videoRef.current) {
          stopCamera();
          return;
        }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        setIsScanning(true);
        setStatusMessage('Camera active. Align student Code 128 barcode inside the frame.');

        const controls = await reader.decodeFromStream(stream, videoRef.current, (result) => {
          if (result) {
            const text = result.getText().trim();
            const now = Date.now();
            if (text && (cooldownRef.current.code !== text || now - cooldownRef.current.time > 2800)) {
              cooldownRef.current = { code: text, time: now };
              void verifyAndRecord(text, 'BARCODE_SCAN');
            }
          }
        });
        controlsRef.current = controls;
      } catch (err: unknown) {
        stopCamera();
        const name = (err as { name?: string })?.name ?? '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Camera permission denied. Allow camera access in your browser site settings, then tap Start Scanning.',
          );
          setStatusMessage('Camera permission denied');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('No camera device found on this device. Use manual student ID entry below.');
          setStatusMessage('Camera unavailable');
        } else {
          setCameraError('Unable to start camera preview. Close other apps using the camera and retry.');
          setStatusMessage('Camera error');
        }
      } finally {
        isStartingRef.current = false;
      }
    },
    [facingPreference, stopCamera, verifyAndRecord],
  );

  const toggleTorch = async () => {
    const track = activeStreamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSwitchFacing = () => {
    const next = facingPreference === 'environment' ? 'user' : 'environment';
    setFacingPreference(next);
    setSelectedDeviceId('');
    if (isScanning) {
      void startCamera(undefined, next);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    void verifyAndRecord(manualInput.trim(), 'MANUAL');
    setManualInput('');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Live Camera Viewport */}
      <div className="xl:col-span-7 space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          {/* Session & Date Toolbar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Attendance Session
              </label>
              <select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.startTime}–{s.endTime})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Official Attendance Date (IST)
              </label>
              <div className="px-3 py-2 text-sm font-mono font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-md tabular-nums">
                {todayIST}
              </div>
            </div>
          </div>

          {/* Camera Preview Box */}
          <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] bg-slate-950 rounded-lg overflow-hidden border border-slate-800 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${isScanning ? 'block' : 'hidden'}`}
            />

            {!isScanning && (
              <div className="text-center px-6 py-8 max-w-sm">
                <div className="w-14 h-14 mx-auto rounded-full bg-slate-800 flex items-center justify-center text-slate-300 mb-3">
                  <Camera className="w-7 h-7" />
                </div>
                <p className="text-sm font-semibold text-white">Mobile Barcode Scanner Ready</p>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Point your rear camera at a student&apos;s Code 128 ID card barcode to verify and mark Present automatically.
                </p>
              </div>
            )}

            {/* Scanning Frame Overlay */}
            {isScanning && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <div className="relative w-full max-w-[340px] h-[150px] border-2 border-white/75 rounded-lg shadow-[0_0_0_9999px_rgba(9,22,43,0.45)]">
                  <div className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-md" />
                  <div className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-md" />
                  <div className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-md" />
                  <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-md" />
                  <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-[2px] bg-emerald-400/90" />
                </div>
              </div>
            )}
          </div>

          {/* Scan Status Bar */}
          <div className="flex items-center justify-between gap-3 px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
            <span className="truncate font-medium">{statusMessage}</span>
            {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#0F2342] shrink-0" />}
          </div>

          {cameraError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Camera Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {!isScanning ? (
              <button
                type="button"
                onClick={() => void startCamera(selectedDeviceId || undefined)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] transition-colors cursor-pointer min-h-[44px]"
              >
                <Camera className="w-4 h-4" />
                Start Scanning
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-700 rounded-md hover:bg-red-800 transition-colors cursor-pointer min-h-[44px]"
              >
                <CameraOff className="w-4 h-4" />
                Stop Scanning
              </button>
            )}

            <button
              type="button"
              onClick={handleSwitchFacing}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px]"
            >
              <SwitchCamera className="w-4 h-4" />
              {facingPreference === 'environment' ? 'Use Front Camera' : 'Use Rear Camera'}
            </button>

            {torchSupported && (
              <button
                type="button"
                onClick={() => void toggleTorch()}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px]"
              >
                {torchOn ? <FlashlightOff className="w-4 h-4" /> : <Flashlight className="w-4 h-4" />}
                {torchOn ? 'Flashlight Off' : 'Flashlight On'}
              </button>
            )}

            {devices.length > 1 && (
              <select
                value={selectedDeviceId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedDeviceId(id);
                  if (isScanning) void startCamera(id);
                }}
                aria-label="Select Camera Device"
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-md min-h-[44px]"
              >
                {devices.map((d, idx) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Manual Fallback Entry */}
        <form
          onSubmit={handleManualSubmit}
          className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Keyboard className="w-4 h-4 text-slate-500" />
            Manual Fallback Entry
          </div>
          <p className="text-xs text-slate-500">
            If camera scanning is unavailable, enter the student&apos;s barcode value, Student ID, or Roll Number.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="e.g. NIET-A1B2C3D4E5 or Roll Number"
              className="flex-1 px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
            />
            <button
              type="submit"
              disabled={submitting || !manualInput.trim()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer min-h-[44px]"
            >
              Verify &amp; Mark Present
            </button>
          </div>
        </form>
      </div>

      {/* Right: Student Verification Result & Recent Scans */}
      <div className="xl:col-span-5 space-y-4">
        {lastResult ? (
          <div
            className={`rounded-lg border p-5 ${
              lastResult.status === 'RECORDED'
                ? 'bg-emerald-50 border-emerald-300'
                : lastResult.status === 'DUPLICATE'
                ? 'bg-amber-50 border-amber-300'
                : 'bg-red-50 border-red-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {lastResult.status === 'RECORDED' && (
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
              )}
              {lastResult.status === 'DUPLICATE' && (
                <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0" />
              )}
              {(lastResult.status === 'NOT_FOUND' ||
                lastResult.status === 'INACTIVE' ||
                lastResult.status === 'INVALID' ||
                lastResult.status === 'ERROR') && (
                <XCircle className="w-6 h-6 text-red-700 shrink-0" />
              )}
              <div>
                <h3
                  className={`text-base font-bold ${
                    lastResult.status === 'RECORDED'
                      ? 'text-emerald-900'
                      : lastResult.status === 'DUPLICATE'
                      ? 'text-amber-900'
                      : 'text-red-900'
                  }`}
                >
                  {lastResult.status === 'RECORDED'
                    ? 'Attendance Recorded — PRESENT'
                    : lastResult.status === 'DUPLICATE'
                    ? 'ALREADY MARKED PRESENT'
                    : lastResult.message}
                </h3>
                {lastResult.status === 'DUPLICATE' && (
                  <p className="text-xs text-amber-800">
                    Duplicate scan blocked. No additional attendance record was created.
                  </p>
                )}
              </div>
            </div>

            {lastResult.student && (
              <div className="mt-4 pt-4 border-t border-black/10 flex items-start gap-4">
                <AvatarBox
                  name={lastResult.student.fullName}
                  photoUrl={lastResult.student.photoUrl}
                  size="xl"
                />
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="font-bold text-slate-900 text-base truncate">
                    {lastResult.student.fullName}
                  </p>
                  <p className="text-xs font-mono text-slate-700 tabular-nums">
                    ID: {lastResult.student.studentId} · Roll: {lastResult.student.rollNumber}
                  </p>
                  <p className="text-xs text-slate-700">
                    {lastResult.student.departmentName} ({lastResult.student.departmentCode})
                  </p>
                  <p className="text-xs text-slate-700">
                    {lastResult.student.year} · Section {lastResult.student.section}
                  </p>
                  {lastResult.attendanceDate && (
                    <div className="pt-2 mt-2 border-t border-black/10 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-600 block">Date</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {lastResult.attendanceDate}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-600 block">Time (IST)</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {lastResult.attendanceTime}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-600 block">Session</span>
                        <span className="font-semibold text-slate-900">
                          {lastResult.sessionName}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-600 block">Status</span>
                        <span className="font-bold text-emerald-800">
                          {lastResult.attendanceStatus || 'PRESENT'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center">
            <p className="text-sm font-semibold text-slate-800">Awaiting First Scan</p>
            <p className="text-xs text-slate-500 mt-1">
              Scanned student photo, roll number, department, and verification status will appear here instantly.
            </p>
          </div>
        )}

        {/* Recent Scans in This Session */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">Recent Scans</h3>
          </div>
          {recentSessionScans.length === 0 ? (
            <p className="px-4 py-6 text-xs text-slate-500 text-center">
              No scans performed in this session yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentSessionScans.map((item, idx) => (
                <li key={idx} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {item.student?.fullName || 'Unrecognized Barcode'}
                    </p>
                    <p className="text-slate-500 font-mono tabular-nums truncate">
                      {item.student?.rollNumber || item.message}
                      {item.attendanceTime ? ` · ${item.attendanceTime}` : ''}
                    </p>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap shrink-0 ${
                      item.status === 'RECORDED'
                        ? 'text-emerald-700'
                        : item.status === 'DUPLICATE'
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }`}
                  >
                    {item.status === 'RECORDED'
                      ? 'Present'
                      : item.status === 'DUPLICATE'
                      ? 'Duplicate'
                      : 'Rejected'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
