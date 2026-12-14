import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Cpu,
  Gamepad2,
  Blocks,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Square,
  Gauge,
  BatteryCharging,
  Radio,
  Thermometer,
  Radar,
  Lightbulb,
  Volume2,
  RefreshCw,
  Copy,
  Check,
  RotateCcw,
  Activity,
  Server
} from 'lucide-react';
import toast from 'react-hot-toast';
import { API_BASE_URL, getAccessToken } from '../lib/supabase';
import { BlockCodingStudio, AmsDirection, AmsSpeed, CodeBlock, SavedBlockProgram } from './BlockCodingStudio';

interface AmsPins {
  IN1_LEFT_FWD: number;
  IN2_LEFT_REV: number;
  IN3_RIGHT_FWD: number;
  IN4_RIGHT_REV: number;
  ENA_PWM: number;
  ENB_PWM: number;
  LED_HEADLIGHT: number;
  BUZZER_HORN: number;
}

interface CommandHistoryItem {
  id: string;
  direction: AmsDirection;
  speed: AmsSpeed;
  pwm: number;
  source: string;
  by: string;
  note?: string;
  timestamp: string;
}

interface AmsHardwareState {
  vehicleId: string;
  vehicleName: string;
  firmwareVersion: string;
  connected: boolean;
  direction: AmsDirection;
  speedLevel: AmsSpeed;
  pwmDutyCycle: number;
  dutyPercent: number;
  leftMotorRpm: number;
  rightMotorRpm: number;
  speedKmh: number;
  ledOn: boolean;
  buzzerActive: boolean;
  batteryPercent: number;
  obstacleDistanceCm: number;
  temperatureC: number;
  pins: AmsPins;
  lastCommandBy: string | null;
  lastCommandSource: string;
  lastUpdatedAt: string;
  commandHistory: CommandHistoryItem[];
  savedPrograms: SavedBlockProgram[];
}

interface AmsPageProps {
  session?: any;
}

const SPEED_CONFIG: Record<AmsSpeed, { label: string; pwm: number; percent: number; rpm: number; kmh: number; badge: string }> = {
  LOW: {
    label: 'LOW',
    pwm: 90,
    percent: 35,
    rpm: 60,
    kmh: 2.5,
    badge: 'from-emerald-500 to-teal-500 text-slate-950'
  },
  MED: {
    label: 'MED',
    pwm: 166,
    percent: 65,
    rpm: 120,
    kmh: 5.5,
    badge: 'from-amber-400 to-orange-500 text-slate-950'
  },
  HIGH: {
    label: 'HIGH',
    pwm: 255,
    percent: 100,
    rpm: 200,
    kmh: 10.0,
    badge: 'from-rose-500 to-pink-500 text-white'
  }
};

export function AmsPage({ session }: AmsPageProps) {
  const userEmail = session?.user?.email || '';
  const [hardwareTab, setHardwareTab] = useState<'controller' | 'blockcoding'>('controller');
  const [hwState, setHwState] = useState<AmsHardwareState | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  // Live 2D Hardware Rover Arena Position (visualizes motion from both controller and block coding)
  const [roverPos, setRoverPos] = useState({ x: 0, y: 0, angle: 0 });

  const buildAuthHeaders = useCallback(async () => {
    const token = await getAccessToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (token) {
      if (token.startsWith('apikey:')) {
        headers['x-api-key'] = token.replace('apikey:', '');
      } else {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
    if (userEmail) {
      headers['x-user-email'] = userEmail;
    }
    return headers;
  }, [userEmail]);

  const fetchStatus = useCallback(async () => {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/ams/status`, { headers });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load AMS hardware status.');
      }
      setHwState(data.state);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to reach AMS Render backend.');
    } finally {
      setLoading(false);
    }
  }, [buildAuthHeaders]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Animate simulated rover position on the hardware arena grid whenever moving
  useEffect(() => {
    if (!hwState || hwState.direction === 'STOP') return;
    const speedFactor = hwState.speedLevel === 'HIGH' ? 5.5 : hwState.speedLevel === 'MED' ? 3.2 : 1.6;
    const interval = setInterval(() => {
      setRoverPos((prev) => {
        let nextAngle = prev.angle;
        let nextX = prev.x;
        let nextY = prev.y;
        const rad = (nextAngle * Math.PI) / 180;

        if (hwState.direction === 'FORWARD') {
          nextX += Math.sin(rad) * speedFactor;
          nextY -= Math.cos(rad) * speedFactor;
        } else if (hwState.direction === 'BACKWARD') {
          nextX -= Math.sin(rad) * speedFactor;
          nextY += Math.cos(rad) * speedFactor;
        } else if (hwState.direction === 'LEFT') {
          nextAngle -= speedFactor * 2.2;
        } else if (hwState.direction === 'RIGHT') {
          nextAngle += speedFactor * 2.2;
        }

        // Keep rover inside [-95, 95] arena bounds
        nextX = Math.max(-95, Math.min(95, nextX));
        nextY = Math.max(-70, Math.min(70, nextY));
        return { x: nextX, y: nextY, angle: nextAngle };
      });
    }, 60);

    return () => clearInterval(interval);
  }, [hwState?.direction, hwState?.speedLevel]);

  const sendControlCommand = useCallback(
    async (cmd: {
      direction?: AmsDirection;
      speed?: AmsSpeed;
      ledOn?: boolean;
      buzzerActive?: boolean;
      source?: string;
      note?: string;
    }) => {
      setSending(true);
      try {
        const headers = await buildAuthHeaders();
        const res = await fetch(`${API_BASE_URL}/api/ams/control`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ...cmd,
            email: userEmail
          })
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Command rejected by Render backend.');
        }
        setHwState(data.state);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to send AMS control command.');
      } finally {
        setSending(false);
      }
    },
    [buildAuthHeaders, userEmail]
  );

  const handleEmergencyStop = useCallback(async () => {
    setSending(true);
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/ams/stop`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ email: userEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Stop failed');
      setHwState(data.state);
      toast.success('Vehicle motors stopped');
    } catch (err: any) {
      toast.error(err?.message || 'Emergency stop error');
    } finally {
      setSending(false);
    }
  }, [buildAuthHeaders, userEmail]);

  const handleSaveProgram = async (program: { id?: string; name: string; description: string; blocks: CodeBlock[] }) => {
    const headers = await buildAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/ams/blockcode/programs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...program, email: userEmail })
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Failed to save block program');
      return;
    }
    setHwState((prev) => (prev ? { ...prev, savedPrograms: data.programs } : prev));
    toast.success(`Saved "${program.name}" to Render backend!`);
  };

  const handleDeleteProgram = async (id: string) => {
    const headers = await buildAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/ams/blockcode/programs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Failed to delete program');
      return;
    }
    setHwState((prev) => (prev ? { ...prev, savedPrograms: data.programs } : prev));
    toast.success('Deleted saved program');
  };

  const handleLogBlockRun = async (programName: string, blockCount: number, status: string) => {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/ams/blockcode/log`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ programName, blockCount, status, email: userEmail })
      });
      const data = await res.json();
      if (res.ok && data.commandHistory) {
        setHwState((prev) => (prev ? { ...prev, commandHistory: data.commandHistory } : prev));
      }
    } catch {
      // ignore non-critical log failure
    }
  };

  // Keyboard shortcuts for Controller tab
  useEffect(() => {
    if (hardwareTab !== 'controller') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (key === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        sendControlCommand({ direction: 'FORWARD', source: 'keyboard' });
      } else if (key === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        sendControlCommand({ direction: 'BACKWARD', source: 'keyboard' });
      } else if (key === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        sendControlCommand({ direction: 'LEFT', source: 'keyboard' });
      } else if (key === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        sendControlCommand({ direction: 'RIGHT', source: 'keyboard' });
      } else if (e.key === ' ') {
        e.preventDefault();
        handleEmergencyStop();
      } else if (key === '1') {
        sendControlCommand({ speed: 'LOW', source: 'keyboard' });
      } else if (key === '2') {
        sendControlCommand({ speed: 'MED', source: 'keyboard' });
      } else if (key === '3') {
        sendControlCommand({ speed: 'HIGH', source: 'keyboard' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hardwareTab, sendControlCommand, handleEmergencyStop]);

  const activeSpeed = hwState?.speedLevel || 'MED';
  const activeDir = hwState?.direction || 'STOP';
  const hardwareEndpointUrl = `${API_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '')}/api/ams/hardware/command`;

  if (loading && !hwState) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
        <p className="text-sm font-semibold text-cyan-300">Connecting to AMS Render Hardware Backend...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* AMS Hardware Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-slate-900 via-emerald-950/50 to-cyan-950/70 border border-emerald-500/30 shadow-2xl"
      >
        <div className="absolute -right-24 -top-24 w-80 h-80 bg-emerald-500/15 rounded-full blur-[90px] pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold uppercase tracking-wider">
              <Cpu className="w-3.5 h-3.5" /> AMS Hardware Console • Render Connected
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white font-heading tracking-tight">
              {hwState?.vehicleName || 'Thambi AMS Hardware Rover'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Live hardware telemetry, 3-speed vehicle direction controller (High / Med / Low), and fully accessible Block Coding studio inside hardware.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Render Link</p>
                <p className="text-xs font-bold text-emerald-300">{hwState?.vehicleId || 'AMS-ROVER-01'} • Online</p>
              </div>
            </div>
            <button
              type="button"
              onClick={fetchStatus}
              className="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-cyan-300 flex items-center gap-2 transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${sending ? 'animate-spin' : ''}`} />
              Sync Hardware
            </button>
          </div>
        </div>
      </motion.div>

      {/* Hardware Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="glass-card p-3.5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold uppercase">
            <span>Direction</span>
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-cyan-300 font-mono mt-1">{activeDir}</p>
        </div>

        <div className="glass-card p-3.5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold uppercase">
            <span>Speed Gear</span>
            <Gauge className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-amber-300 font-mono mt-1">
            {activeSpeed} ({hwState?.dutyPercent ?? 0}%)
          </p>
        </div>

        <div className="glass-card p-3.5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold uppercase">
            <span>Motor PWM</span>
            <Activity className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-purple-300 font-mono mt-1">
            {hwState?.pwmDutyCycle ?? 0} / 255
          </p>
        </div>

        <div className="glass-card p-3.5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold uppercase">
            <span>Battery</span>
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-emerald-300 font-mono mt-1">
            {hwState?.batteryPercent ?? 94}%
          </p>
        </div>

        <div className="glass-card p-3.5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold uppercase">
            <span>LiDAR Dist</span>
            <Radar className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-indigo-300 font-mono mt-1">
            {hwState?.obstacleDistanceCm ?? 145} cm
          </p>
        </div>

        <div className="glass-card p-3.5 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold uppercase">
            <span>MCU Temp</span>
            <Thermometer className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-rose-300 font-mono mt-1">
            {hwState?.temperatureC ?? 36.2}°C
          </p>
        </div>
      </div>

      {/* HARDWARE SCREEN: Live Hardware Twin + GPIO Pin Matrix */}
      <div className="glass-panel p-5 sm:p-6 rounded-3xl border border-slate-800 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white font-heading">
                Hardware Twin &amp; GPIO Motor Driver
              </h2>
              <p className="text-xs text-slate-400">
                Real-time L298N H-Bridge pin state &amp; vehicle arena synced with Render backend
              </p>
            </div>
          </div>

          {/* Mode Switcher INSIDE Hardware */}
          <div
            className="inline-flex p-1.5 rounded-2xl bg-slate-950 border border-slate-800 gap-1.5"
            role="tablist"
            aria-label="Hardware Control Modes"
          >
            <button
              type="button"
              role="tab"
              aria-selected={hardwareTab === 'controller'}
              onClick={() => setHardwareTab('controller')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
                hardwareTab === 'controller'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 shadow-lg shadow-cyan-500/20'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              Vehicle Controller
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={hardwareTab === 'blockcoding'}
              onClick={() => setHardwareTab('blockcoding')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
                hardwareTab === 'blockcoding'
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Blocks className="w-4 h-4" />
              Block Coding
            </button>
          </div>
        </div>

        {/* Hardware Twin Grid: Live Vehicle Stage + Hardware Pinout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Live Hardware Vehicle Arena */}
          <div className="lg:col-span-7 bg-slate-950 rounded-2xl border border-slate-800 p-4 relative h-64 overflow-hidden flex flex-col justify-between">
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] opacity-30" />

            <div className="relative z-10 flex items-center justify-between text-[11px] font-mono">
              <span className="px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-cyan-300 font-bold">
                L-RPM: {hwState?.leftMotorRpm ?? 0} | R-RPM: {hwState?.rightMotorRpm ?? 0}
              </span>
              <button
                type="button"
                onClick={() => setRoverPos({ x: 0, y: 0, angle: 0 })}
                className="px-2.5 py-1 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Center Rover
              </button>
            </div>

            {/* Hardware Rover Model */}
            <div className="relative z-10 flex-1 flex items-center justify-center">
              <motion.div
                animate={{ x: roverPos.x, y: roverPos.y, rotate: roverPos.angle }}
                transition={{ type: 'spring', stiffness: 180, damping: 20 }}
                className="relative w-20 h-24 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-900 border-2 border-cyan-400 shadow-[0_0_25px_rgba(34,211,238,0.35)] flex flex-col items-center justify-between p-2"
              >
                {/* Headlights */}
                <div className="w-full flex justify-between px-1">
                  <span
                    className={`w-3 h-1.5 rounded-full transition-all ${
                      hwState?.ledOn
                        ? 'bg-amber-300 shadow-[0_0_15px_#fcd34d]'
                        : 'bg-slate-700'
                    }`}
                  />
                  <span
                    className={`w-3 h-1.5 rounded-full transition-all ${
                      hwState?.ledOn
                        ? 'bg-amber-300 shadow-[0_0_15px_#fcd34d]'
                        : 'bg-slate-700'
                    }`}
                  />
                </div>

                {/* 4 Wheels */}
                <div className="absolute -left-2 top-3 w-2 h-5 bg-slate-600 rounded-l border border-slate-400" />
                <div className="absolute -right-2 top-3 w-2 h-5 bg-slate-600 rounded-r border border-slate-400" />
                <div className="absolute -left-2 bottom-3 w-2 h-5 bg-slate-600 rounded-l border border-slate-400" />
                <div className="absolute -right-2 bottom-3 w-2 h-5 bg-slate-600 rounded-r border border-slate-400" />

                <div className="text-center">
                  <div className="text-[9px] font-mono font-black text-cyan-300">AMS</div>
                  <div className="text-[8px] font-mono text-emerald-300">{activeSpeed}</div>
                </div>

                <div className="text-[9px] font-mono text-slate-400">
                  {activeDir === 'STOP' ? '■ IDLE' : `▲ ${activeDir}`}
                </div>
              </motion.div>
            </div>

            <div className="relative z-10 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-800">
              <span>Speed: {hwState?.speedKmh ?? 0} km/h</span>
              <span>LED: {hwState?.ledOn ? 'ON' : 'OFF'} | Horn: {hwState?.buzzerActive ? 'ACTIVE' : 'OFF'}</span>
            </div>
          </div>

          {/* GPIO Pins & Render Hardware Polling Endpoint */}
          <div className="lg:col-span-5 bg-slate-950 rounded-2xl border border-slate-800 p-4 flex flex-col justify-between space-y-3">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-2.5 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-400" /> L298N Motor Driver &amp; Hardware Pins
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
                {Object.entries(
                  hwState?.pins || {
                    IN1_LEFT_FWD: 0,
                    IN2_LEFT_REV: 0,
                    IN3_RIGHT_FWD: 0,
                    IN4_RIGHT_REV: 0,
                    ENA_PWM: 0,
                    ENB_PWM: 0,
                    LED_HEADLIGHT: 0,
                    BUZZER_HORN: 0
                  }
                ).map(([pin, val]) => (
                  <div
                    key={pin}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono flex items-center justify-between ${
                      Number(val) > 0
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="truncate mr-1">{pin}</span>
                    <span className="font-bold">{val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Hardware Poll Endpoint Info */}
            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  Render Hardware Poll Endpoint (GET)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(hardwareEndpointUrl);
                    setCopiedEndpoint(true);
                    setTimeout(() => setCopiedEndpoint(false), 1800);
                  }}
                  className="text-[10px] font-bold text-slate-300 hover:text-white flex items-center gap-1"
                >
                  {copiedEndpoint ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedEndpoint ? 'Copied' : 'Copy'}
                </button>
              </div>
              <code className="block text-[10px] font-mono text-slate-300 truncate">{hardwareEndpointUrl}</code>
            </div>
          </div>
        </div>

        {/* INSIDE HARDWARE TAB 1: VEHICLE DIRECTION CONTROLLER (HIGH / MED / LOW) */}
        {hardwareTab === 'controller' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            {/* Left/Center: 3-Speed Gear + Direction D-Pad */}
            <div className="lg:col-span-7 bg-slate-950/80 p-5 sm:p-6 rounded-2xl border border-slate-800 space-y-6">
              {/* 3-Speed Selector: LOW / MED / HIGH */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-amber-400" /> Vehicle Speed Mode (3 Gears)
                  </h3>
                  <span className="text-[11px] text-slate-400 font-mono">Keys: 1 (Low) • 2 (Med) • 3 (High)</span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {(['LOW', 'MED', 'HIGH'] as AmsSpeed[]).map((spd) => {
                    const cfg = SPEED_CONFIG[spd];
                    const selected = activeSpeed === spd;
                    return (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => sendControlCommand({ speed: spd, source: 'manual', note: `Speed changed to ${spd}` })}
                        className={`p-3.5 rounded-2xl border transition-all text-left ${
                          selected
                            ? `bg-gradient-to-br ${cfg.badge} border-white/40 shadow-lg scale-[1.02]`
                            : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-200'
                        }`}
                        aria-pressed={selected}
                      >
                        <div className="text-sm font-black tracking-wider">{cfg.label}</div>
                        <div className={`text-[11px] font-mono mt-0.5 ${selected ? 'opacity-90 font-bold' : 'text-slate-400'}`}>
                          {cfg.percent}% PWM • {cfg.rpm} RPM
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Direction D-Pad Controller */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-cyan-400" /> Vehicle Direction Controller
                  </h3>
                  <span className="text-[11px] text-slate-400 font-mono">WASD / Arrows • Space = Stop</span>
                </div>

                <div className="max-w-xs mx-auto grid grid-cols-3 gap-3 py-2">
                  <div />
                  <button
                    type="button"
                    onClick={() => sendControlCommand({ direction: 'FORWARD', speed: activeSpeed, source: 'manual' })}
                    className={`h-20 rounded-2xl border flex flex-col items-center justify-center gap-1 font-extrabold text-xs transition-all active:scale-95 ${
                      activeDir === 'FORWARD'
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-[0_0_25px_rgba(34,211,238,0.5)]'
                        : 'bg-slate-900 hover:bg-slate-800 text-cyan-300 border-slate-700'
                    }`}
                    aria-label="Move Vehicle Forward"
                  >
                    <ArrowUp className="w-6 h-6" />
                    FORWARD
                  </button>
                  <div />

                  <button
                    type="button"
                    onClick={() => sendControlCommand({ direction: 'LEFT', speed: activeSpeed, source: 'manual' })}
                    className={`h-20 rounded-2xl border flex flex-col items-center justify-center gap-1 font-extrabold text-xs transition-all active:scale-95 ${
                      activeDir === 'LEFT'
                        ? 'bg-indigo-500 text-white border-indigo-300 shadow-[0_0_25px_rgba(99,102,241,0.5)]'
                        : 'bg-slate-900 hover:bg-slate-800 text-indigo-300 border-slate-700'
                    }`}
                    aria-label="Turn Vehicle Left"
                  >
                    <ArrowLeft className="w-6 h-6" />
                    LEFT
                  </button>

                  <button
                    type="button"
                    onClick={handleEmergencyStop}
                    className={`h-20 rounded-2xl border flex flex-col items-center justify-center gap-1 font-black text-xs transition-all active:scale-95 ${
                      activeDir === 'STOP'
                        ? 'bg-rose-600 text-white border-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.4)]'
                        : 'bg-rose-950/70 hover:bg-rose-600 text-rose-200 hover:text-white border-rose-500/50'
                    }`}
                    aria-label="Emergency Stop Vehicle"
                  >
                    <Square className="w-6 h-6 fill-current" />
                    STOP
                  </button>

                  <button
                    type="button"
                    onClick={() => sendControlCommand({ direction: 'RIGHT', speed: activeSpeed, source: 'manual' })}
                    className={`h-20 rounded-2xl border flex flex-col items-center justify-center gap-1 font-extrabold text-xs transition-all active:scale-95 ${
                      activeDir === 'RIGHT'
                        ? 'bg-indigo-500 text-white border-indigo-300 shadow-[0_0_25px_rgba(99,102,241,0.5)]'
                        : 'bg-slate-900 hover:bg-slate-800 text-indigo-300 border-slate-700'
                    }`}
                    aria-label="Turn Vehicle Right"
                  >
                    <ArrowRight className="w-6 h-6" />
                    RIGHT
                  </button>

                  <div />
                  <button
                    type="button"
                    onClick={() => sendControlCommand({ direction: 'BACKWARD', speed: activeSpeed, source: 'manual' })}
                    className={`h-20 rounded-2xl border flex flex-col items-center justify-center gap-1 font-extrabold text-xs transition-all active:scale-95 ${
                      activeDir === 'BACKWARD'
                        ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_25px_rgba(245,158,11,0.5)]'
                        : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-slate-700'
                    }`}
                    aria-label="Move Vehicle Backward"
                  >
                    <ArrowDown className="w-6 h-6" />
                    BACKWARD
                  </button>
                  <div />
                </div>
              </div>

              {/* Hardware Auxiliary Controls */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => sendControlCommand({ ledOn: !hwState?.ledOn, source: 'manual' })}
                  className={`py-3 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    hwState?.ledOn
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <Lightbulb className="w-4 h-4" />
                  Headlight LED: {hwState?.ledOn ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await sendControlCommand({ buzzerActive: true, source: 'manual', note: 'Horn Beep' });
                    setTimeout(() => {
                      sendControlCommand({ buzzerActive: false, source: 'manual' });
                    }, 500);
                  }}
                  className={`py-3 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    hwState?.buzzerActive
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                  Sound Horn Buzzer
                </button>
              </div>
            </div>

            {/* Right: Live Render Backend Command Feed */}
            <div className="lg:col-span-5 bg-slate-950/80 p-5 sm:p-6 rounded-2xl border border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-400" /> Render Backend Command Log
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {hwState?.commandHistory?.length || 0} Events
                  </span>
                </div>

                {!hwState?.commandHistory || hwState.commandHistory.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    No commands dispatched yet. Use the speed gears and D-pad to control the vehicle.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                    {hwState.commandHistory.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-bold text-white">
                            <span className="text-cyan-300 font-mono">{item.direction}</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono">
                              {item.speed}
                            </span>
                            <span className="text-[10px] text-slate-400 uppercase">{item.source}</span>
                          </div>
                          {item.note && <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.note}</p>}
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 flex-shrink-0">
                          {new Date(item.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span>Need autonomous sequences?</span>
                <button
                  type="button"
                  onClick={() => setHardwareTab('blockcoding')}
                  className="text-emerald-300 hover:text-emerald-200 font-bold flex items-center gap-1"
                >
                  <Blocks className="w-3.5 h-3.5" /> Open Block Coding →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* INSIDE HARDWARE TAB 2: FULLY ACCESSIBLE BLOCK CODING STUDIO */}
        {hardwareTab === 'blockcoding' && (
          <div className="pt-2">
            <BlockCodingStudio
              currentSpeed={activeSpeed}
              savedPrograms={hwState?.savedPrograms || []}
              onExecuteCommand={sendControlCommand}
              onSaveProgram={handleSaveProgram}
              onDeleteProgram={handleDeleteProgram}
              onLogRun={handleLogBlockRun}
              onResetArena={() => setRoverPos({ x: 0, y: 0, angle: 0 })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
