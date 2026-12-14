import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Square,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Save,
  Code2,
  FolderOpen,
  Sparkles,
  RotateCcw,
  Repeat,
  Clock,
  Lightbulb,
  Volume2,
  Gauge,
  Navigation,
  Cpu,
  Check
} from 'lucide-react';
import toast from 'react-hot-toast';

export type AmsDirection = 'FORWARD' | 'BACKWARD' | 'LEFT' | 'RIGHT' | 'STOP';
export type AmsSpeed = 'LOW' | 'MED' | 'HIGH';

export interface CodeBlock {
  id: string;
  type: 'MOVE' | 'STOP' | 'SET_SPEED' | 'WAIT' | 'LED' | 'BUZZER' | 'REPEAT_START' | 'REPEAT_END';
  direction?: AmsDirection;
  speed?: AmsSpeed;
  duration?: number;
  state?: 'ON' | 'OFF';
  count?: number;
}

export interface SavedBlockProgram {
  id: string;
  name: string;
  description?: string;
  blocks: CodeBlock[];
  createdBy?: string;
  updatedAt?: string;
}

interface BlockCodingStudioProps {
  currentSpeed: AmsSpeed;
  savedPrograms: SavedBlockProgram[];
  onExecuteCommand: (cmd: {
    direction?: AmsDirection;
    speed?: AmsSpeed;
    ledOn?: boolean;
    buzzerActive?: boolean;
    source?: string;
    note?: string;
  }) => Promise<void>;
  onSaveProgram: (program: { id?: string; name: string; description: string; blocks: CodeBlock[] }) => Promise<void>;
  onDeleteProgram: (id: string) => Promise<void>;
  onLogRun: (programName: string, blockCount: number, status: string) => Promise<void>;
  onResetArena?: () => void;
}

const makeId = () => `blk-${Math.random().toString(36).slice(2, 9)}`;

const PRESET_PROGRAMS: { id: string; name: string; description: string; blocks: Omit<CodeBlock, 'id'>[] }[] = [
  {
    id: 'preset-speed-ramp',
    name: '3-Speed Acceleration Test',
    description: 'Drives forward in LOW → MED → HIGH speeds and stops safely.',
    blocks: [
      { type: 'LED', state: 'ON' },
      { type: 'MOVE', direction: 'FORWARD', speed: 'LOW', duration: 1.5 },
      { type: 'MOVE', direction: 'FORWARD', speed: 'MED', duration: 1.5 },
      { type: 'MOVE', direction: 'FORWARD', speed: 'HIGH', duration: 1.5 },
      { type: 'BUZZER', duration: 0.5 },
      { type: 'STOP' },
      { type: 'LED', state: 'OFF' }
    ]
  },
  {
    id: 'preset-square',
    name: 'Autonomous Square Loop',
    description: 'Uses a Repeat (4x) loop to drive a square path.',
    blocks: [
      { type: 'LED', state: 'ON' },
      { type: 'REPEAT_START', count: 4 },
      { type: 'MOVE', direction: 'FORWARD', speed: 'MED', duration: 1.5 },
      { type: 'MOVE', direction: 'RIGHT', speed: 'LOW', duration: 1 },
      { type: 'REPEAT_END' },
      { type: 'STOP' },
      { type: 'LED', state: 'OFF' }
    ]
  },
  {
    id: 'preset-zigzag',
    name: 'Obstacle Avoidance Zig-Zag',
    description: 'Alternates left and right turns at medium and high speed.',
    blocks: [
      { type: 'SET_SPEED', speed: 'MED' },
      { type: 'MOVE', direction: 'FORWARD', speed: 'MED', duration: 1 },
      { type: 'MOVE', direction: 'LEFT', speed: 'MED', duration: 0.8 },
      { type: 'MOVE', direction: 'FORWARD', speed: 'HIGH', duration: 1.2 },
      { type: 'MOVE', direction: 'RIGHT', speed: 'MED', duration: 0.8 },
      { type: 'STOP' }
    ]
  }
];

const PALETTE_ITEMS: {
  label: string;
  category: 'motion' | 'speed' | 'control' | 'hardware';
  colorClass: string;
  template: Omit<CodeBlock, 'id'>;
}[] = [
  {
    label: 'Move Forward',
    category: 'motion',
    colorClass: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25',
    template: { type: 'MOVE', direction: 'FORWARD', speed: 'MED', duration: 1.5 }
  },
  {
    label: 'Move Backward',
    category: 'motion',
    colorClass: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25',
    template: { type: 'MOVE', direction: 'BACKWARD', speed: 'LOW', duration: 1.5 }
  },
  {
    label: 'Turn Left',
    category: 'motion',
    colorClass: 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200 hover:bg-indigo-500/25',
    template: { type: 'MOVE', direction: 'LEFT', speed: 'LOW', duration: 1 }
  },
  {
    label: 'Turn Right',
    category: 'motion',
    colorClass: 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200 hover:bg-indigo-500/25',
    template: { type: 'MOVE', direction: 'RIGHT', speed: 'LOW', duration: 1 }
  },
  {
    label: 'Stop Vehicle',
    category: 'motion',
    colorClass: 'bg-rose-500/15 border-rose-500/40 text-rose-200 hover:bg-rose-500/25',
    template: { type: 'STOP' }
  },
  {
    label: 'Set Speed (Low/Med/High)',
    category: 'speed',
    colorClass: 'bg-amber-500/15 border-amber-500/40 text-amber-200 hover:bg-amber-500/25',
    template: { type: 'SET_SPEED', speed: 'HIGH' }
  },
  {
    label: 'Wait (Seconds)',
    category: 'control',
    colorClass: 'bg-purple-500/15 border-purple-500/40 text-purple-200 hover:bg-purple-500/25',
    template: { type: 'WAIT', duration: 1 }
  },
  {
    label: 'Repeat Loop (Start + End)',
    category: 'control',
    colorClass: 'bg-purple-500/15 border-purple-500/40 text-purple-200 hover:bg-purple-500/25',
    template: { type: 'REPEAT_START', count: 2 }
  },
  {
    label: 'Headlight LED On/Off',
    category: 'hardware',
    colorClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/25',
    template: { type: 'LED', state: 'ON' }
  },
  {
    label: 'Horn Buzzer Beep',
    category: 'hardware',
    colorClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/25',
    template: { type: 'BUZZER', duration: 0.5 }
  }
];

function generateCodePreview(blocks: CodeBlock[], lang: 'js' | 'python' | 'arduino'): string {
  const lines: string[] = [];
  let indent = 0;
  const pad = () => '  '.repeat(indent);

  if (lang === 'arduino') {
    lines.push('// AMS Hardware Rover - Arduino / ESP32 Sketch');
    lines.push('void runProgram() {');
    indent = 1;
  } else if (lang === 'python') {
    lines.push('# AMS Hardware Rover - Python Render Controller');
    lines.push('import time');
    lines.push('');
  } else {
    lines.push('// AMS Hardware Rover - JavaScript Render API');
    lines.push('async function runAmsSequence() {');
    indent = 1;
  }

  blocks.forEach((b, idx) => {
    if (b.type === 'REPEAT_END') {
      indent = Math.max(lang === 'python' ? 0 : 1, indent - 1);
      if (lang !== 'python') lines.push(`${pad()}}`);
      return;
    }

    if (b.type === 'REPEAT_START') {
      const count = b.count || 2;
      if (lang === 'python') {
        lines.push(`${pad()}for _i_${idx} in range(${count}):`);
      } else if (lang === 'arduino') {
        lines.push(`${pad()}for (int i${idx} = 0; i${idx} < ${count}; i${idx}++) {`);
      } else {
        lines.push(`${pad()}for (let i${idx} = 0; i${idx} < ${count}; i${idx}++) {`);
      }
      indent++;
      return;
    }

    if (b.type === 'MOVE') {
      const dir = b.direction || 'FORWARD';
      const spd = b.speed || 'MED';
      const dur = b.duration ?? 1;
      if (lang === 'python') {
        lines.push(`${pad()}ams.control(direction="${dir}", speed="${spd}")`);
        lines.push(`${pad()}time.sleep(${dur})`);
      } else if (lang === 'arduino') {
        const pwm = spd === 'HIGH' ? 255 : spd === 'MED' ? 166 : 90;
        lines.push(`${pad()}driveVehicle("${dir}", ${pwm}); // ${spd}`);
        lines.push(`${pad()}delay(${Math.round(dur * 1000)});`);
      } else {
        lines.push(`${pad()}await ams.control({ direction: '${dir}', speed: '${spd}' });`);
        lines.push(`${pad()}await wait(${Math.round(dur * 1000)});`);
      }
    } else if (b.type === 'STOP') {
      if (lang === 'python') lines.push(`${pad()}ams.stop()`);
      else if (lang === 'arduino') lines.push(`${pad()}stopMotors();`);
      else lines.push(`${pad()}await ams.stop();`);
    } else if (b.type === 'SET_SPEED') {
      const spd = b.speed || 'MED';
      if (lang === 'python') lines.push(`${pad()}ams.set_speed("${spd}")`);
      else if (lang === 'arduino') lines.push(`${pad()}setSpeedGear("${spd}");`);
      else lines.push(`${pad()}await ams.setSpeed('${spd}');`);
    } else if (b.type === 'WAIT') {
      const dur = b.duration ?? 1;
      if (lang === 'python') lines.push(`${pad()}time.sleep(${dur})`);
      else if (lang === 'arduino') lines.push(`${pad()}delay(${Math.round(dur * 1000)});`);
      else lines.push(`${pad()}await wait(${Math.round(dur * 1000)});`);
    } else if (b.type === 'LED') {
      const st = b.state === 'ON';
      if (lang === 'python') lines.push(`${pad()}ams.set_led(${st ? 'True' : 'False'})`);
      else if (lang === 'arduino') lines.push(`${pad()}digitalWrite(LED_PIN, ${st ? 'HIGH' : 'LOW'});`);
      else lines.push(`${pad()}await ams.control({ ledOn: ${st} });`);
    } else if (b.type === 'BUZZER') {
      const dur = b.duration ?? 0.5;
      if (lang === 'python') lines.push(`${pad()}ams.beep(${dur})`);
      else if (lang === 'arduino') lines.push(`${pad()}tone(BUZZER_PIN, 1000, ${Math.round(dur * 1000)});`);
      else lines.push(`${pad()}await ams.beep(${Math.round(dur * 1000)});`);
    }
  });

  if (lang !== 'python') {
    lines.push('}');
  }
  return lines.join('\n');
}

export function BlockCodingStudio({
  currentSpeed,
  savedPrograms,
  onExecuteCommand,
  onSaveProgram,
  onDeleteProgram,
  onLogRun,
  onResetArena
}: BlockCodingStudioProps) {
  const [blocks, setBlocks] = useState<CodeBlock[]>(() =>
    PRESET_PROGRAMS[0].blocks.map((b) => ({ ...b, id: makeId() }))
  );
  const [programName, setProgramName] = useState('3-Speed Acceleration Test');
  const [isRunning, setIsRunning] = useState(false);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState('Block Coding workspace ready.');
  const [showCodeTab, setShowCodeTab] = useState(false);
  const [codeLang, setCodeLang] = useState<'js' | 'python' | 'arduino'>('js');
  const [copiedCode, setCopiedCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const stopRequestedRef = useRef(false);

  useEffect(() => {
    return () => {
      stopRequestedRef.current = true;
    };
  }, []);

  const addBlockFromTemplate = (template: Omit<CodeBlock, 'id'>) => {
    if (template.type === 'REPEAT_START') {
      setBlocks((prev) => [
        ...prev,
        { ...template, id: makeId(), count: template.count || 2 },
        { id: makeId(), type: 'MOVE', direction: 'FORWARD', speed: currentSpeed, duration: 1 },
        { id: makeId(), type: 'REPEAT_END' }
      ]);
      setStatusAnnouncement('Added Repeat loop block pair to workspace.');
      return;
    }
    const newBlock: CodeBlock = {
      ...template,
      id: makeId(),
      ...(template.type === 'MOVE' && !template.speed ? { speed: currentSpeed } : {})
    };
    setBlocks((prev) => [...prev, newBlock]);
    setStatusAnnouncement(`Added ${template.type} block to workspace.`);
  };

  const updateBlock = (id: string, patch: Partial<CodeBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const duplicateBlock = (index: number) => {
    setBlocks((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, { ...prev[index], id: makeId() });
      return next;
    });
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      const start = Date.now();
      const tick = () => {
        if (stopRequestedRef.current || Date.now() - start >= ms) {
          resolve();
        } else {
          setTimeout(tick, 50);
        }
      };
      tick();
    });

  // Expand REPEAT_START / REPEAT_END into a flat execution sequence with original block IDs
  const expandExecutionQueue = (list: CodeBlock[]): CodeBlock[] => {
    const resolveRange = (startIdx: number, endIdx: number): CodeBlock[] => {
      const out: CodeBlock[] = [];
      let i = startIdx;
      while (i <= endIdx) {
        const blk = list[i];
        if (blk.type === 'REPEAT_START') {
          let depth = 1;
          let matchEnd = i + 1;
          while (matchEnd <= endIdx && depth > 0) {
            if (list[matchEnd].type === 'REPEAT_START') depth++;
            else if (list[matchEnd].type === 'REPEAT_END') depth--;
            if (depth > 0) matchEnd++;
          }
          const innerEnd = depth === 0 ? matchEnd - 1 : endIdx;
          const times = Math.max(1, Math.min(10, blk.count || 2));
          for (let r = 0; r < times; r++) {
            out.push(...resolveRange(i + 1, innerEnd));
          }
          i = depth === 0 ? matchEnd + 1 : endIdx + 1;
        } else if (blk.type !== 'REPEAT_END') {
          out.push(blk);
          i++;
        } else {
          i++;
        }
      }
      return out;
    };
    return resolveRange(0, list.length - 1);
  };

  const handleRunProgram = async () => {
    if (isRunning || blocks.length === 0) return;
    stopRequestedRef.current = false;
    setIsRunning(true);
    let activeGear: AmsSpeed = currentSpeed;
    const queue = expandExecutionQueue(blocks);
    setStatusAnnouncement(`Running ${programName} (${queue.length} steps)...`);

    try {
      for (const blk of queue) {
        if (stopRequestedRef.current) break;
        setActiveBlockId(blk.id);

        if (blk.type === 'SET_SPEED') {
          activeGear = blk.speed || 'MED';
          setStatusAnnouncement(`Setting speed gear to ${activeGear}`);
          await onExecuteCommand({
            speed: activeGear,
            source: 'blockcode',
            note: `Block: Set Speed ${activeGear}`
          });
          await sleep(250);
        } else if (blk.type === 'MOVE') {
          const spd = blk.speed || activeGear;
          const dir = blk.direction || 'FORWARD';
          const durSec = Math.max(0.2, Math.min(10, blk.duration ?? 1));
          setStatusAnnouncement(`Moving ${dir} at ${spd} speed for ${durSec}s`);
          await onExecuteCommand({
            direction: dir,
            speed: spd,
            source: 'blockcode',
            note: `Block: ${dir} (${spd}) ${durSec}s`
          });
          await sleep(durSec * 1000);
        } else if (blk.type === 'WAIT') {
          const durSec = Math.max(0.2, Math.min(10, blk.duration ?? 1));
          setStatusAnnouncement(`Waiting ${durSec} seconds`);
          await sleep(durSec * 1000);
        } else if (blk.type === 'LED') {
          const on = blk.state === 'ON';
          setStatusAnnouncement(`Turning Headlight LED ${on ? 'ON' : 'OFF'}`);
          await onExecuteCommand({
            ledOn: on,
            source: 'blockcode',
            note: `Block: LED ${on ? 'ON' : 'OFF'}`
          });
          await sleep(250);
        } else if (blk.type === 'BUZZER') {
          const durSec = Math.max(0.2, Math.min(3, blk.duration ?? 0.5));
          setStatusAnnouncement(`Sounding Horn Buzzer for ${durSec}s`);
          await onExecuteCommand({
            buzzerActive: true,
            source: 'blockcode',
            note: `Block: Buzzer ON (${durSec}s)`
          });
          await sleep(durSec * 1000);
          await onExecuteCommand({
            buzzerActive: false,
            source: 'blockcode',
            note: 'Block: Buzzer OFF'
          });
        } else if (blk.type === 'STOP') {
          setStatusAnnouncement('Stopping vehicle');
          await onExecuteCommand({
            direction: 'STOP',
            source: 'blockcode',
            note: 'Block: STOP'
          });
          await sleep(250);
        }
      }

      // Ensure vehicle stops cleanly after sequence unless aborted earlier
      if (!stopRequestedRef.current) {
        await onExecuteCommand({
          direction: 'STOP',
          buzzerActive: false,
          source: 'blockcode',
          note: `Completed "${programName}"`
        });
        await onLogRun(programName, blocks.length, 'COMPLETED');
        setStatusAnnouncement(`Completed program "${programName}".`);
        toast.success(`Block program "${programName}" executed!`);
      } else {
        await onExecuteCommand({
          direction: 'STOP',
          buzzerActive: false,
          source: 'blockcode',
          note: `Stopped "${programName}"`
        });
        await onLogRun(programName, blocks.length, 'STOPPED');
        setStatusAnnouncement(`Stopped program "${programName}".`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error running block code');
    } finally {
      setIsRunning(false);
      setActiveBlockId(null);
    }
  };

  const handleStopProgram = async () => {
    stopRequestedRef.current = true;
    setIsRunning(false);
    setActiveBlockId(null);
    await onExecuteCommand({
      direction: 'STOP',
      buzzerActive: false,
      source: 'blockcode',
      note: 'Block coding execution aborted'
    });
    setStatusAnnouncement('Execution stopped.');
  };

  const handleSaveCurrent = async () => {
    if (!programName.trim()) {
      toast.error('Please enter a program name.');
      return;
    }
    setSaving(true);
    try {
      await onSaveProgram({
        name: programName.trim(),
        description: `${blocks.length} hardware blocks`,
        blocks
      });
    } finally {
      setSaving(false);
    }
  };

  const loadBlocksPreset = (name: string, rawBlocks: Omit<CodeBlock, 'id'>[] | CodeBlock[]) => {
    if (isRunning) return;
    setProgramName(name);
    setBlocks(rawBlocks.map((b) => ({ ...b, id: makeId() })));
    setStatusAnnouncement(`Loaded "${name}" into workspace.`);
    toast.success(`Loaded "${name}"`);
  };

  // Compute nesting depth for visual indentation
  let depthCounter = 0;
  const blockDepths = blocks.map((b) => {
    if (b.type === 'REPEAT_END') {
      depthCounter = Math.max(0, depthCounter - 1);
      return depthCounter;
    }
    const current = depthCounter;
    if (b.type === 'REPEAT_START') {
      depthCounter++;
    }
    return current;
  });

  const codeText = generateCodePreview(blocks, codeLang);

  return (
    <div className="space-y-5" role="region" aria-label="AMS Hardware Block Coding Studio">
      {/* Screen Reader Live Execution Status */}
      <div className="sr-only" aria-live="polite">
        {statusAnnouncement}
      </div>

      {/* Top Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-slate-950/80 p-4 rounded-2xl border border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-300">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <label htmlFor="ams-program-name" className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Hardware Block Program Name
            </label>
            <input
              id="ams-program-name"
              type="text"
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              disabled={isRunning}
              className="mt-0.5 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none w-56 sm:w-64"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunProgram}
            disabled={isRunning || blocks.length === 0}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 disabled:opacity-50 transition-all"
            aria-label="Run block coding program on hardware"
          >
            <Play className="w-4 h-4 fill-current" />
            {isRunning ? 'Running Blocks...' : 'Run on Hardware'}
          </button>

          <button
            type="button"
            onClick={handleStopProgram}
            className="px-3.5 py-2.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all"
            aria-label="Stop block program and halt vehicle"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            Stop
          </button>

          <button
            type="button"
            onClick={handleSaveCurrent}
            disabled={saving || isRunning || blocks.length === 0}
            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 font-bold text-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
            aria-label="Save block program to Render backend"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save to Render'}
          </button>

          <button
            type="button"
            onClick={() => setShowCodeTab(!showCodeTab)}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
              showCodeTab
                ? 'bg-purple-500/20 border-purple-500/50 text-purple-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            aria-pressed={showCodeTab}
          >
            <Code2 className="w-3.5 h-3.5" />
            {showCodeTab ? 'Hide Code' : 'View Code'}
          </button>

          {onResetArena && (
            <button
              type="button"
              onClick={onResetArena}
              className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-semibold text-xs flex items-center gap-1.5"
              title="Reset vehicle simulator position"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Pos
            </button>
          )}
        </div>
      </div>

      {/* Preset & Cloud Programs Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-900/60 p-3 rounded-2xl border border-slate-800/80">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mr-1">
          <FolderOpen className="w-3.5 h-3.5 text-cyan-400" /> Presets &amp; Saved:
        </span>
        {PRESET_PROGRAMS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => loadBlocksPreset(preset.name, preset.blocks)}
            disabled={isRunning}
            className="px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-200 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {preset.name}
          </button>
        ))}
        {savedPrograms.map((prog) => (
          <div
            key={prog.id}
            className="inline-flex items-center rounded-lg bg-emerald-500/10 border border-emerald-500/30 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => loadBlocksPreset(prog.name, prog.blocks)}
              disabled={isRunning}
              className="px-2.5 py-1 text-emerald-200 hover:bg-emerald-500/20 text-xs font-semibold transition-colors"
            >
              ☁️ {prog.name}
            </button>
            <button
              type="button"
              onClick={() => onDeleteProgram(prog.id)}
              disabled={isRunning}
              aria-label={`Delete saved program ${prog.name}`}
              className="px-1.5 py-1 text-rose-400 hover:bg-rose-500/20 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Main Split Workspace: Toolbox Palette + Program Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Accessible Block Palette */}
        <div className="lg:col-span-4 bg-slate-950/80 p-4 rounded-2xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" /> Hardware Block Toolbox
            </h3>
            <span className="text-[10px] text-slate-400">Click to add</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {PALETTE_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => addBlockFromTemplate(item.template)}
                disabled={isRunning}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all active:scale-[0.98] disabled:opacity-50 ${item.colorClass}`}
                aria-label={`Add ${item.label} block`}
              >
                <span className="flex items-center gap-2">
                  {item.category === 'motion' && <Navigation className="w-3.5 h-3.5" />}
                  {item.category === 'speed' && <Gauge className="w-3.5 h-3.5" />}
                  {item.category === 'control' &&
                    (item.template.type === 'REPEAT_START' ? (
                      <Repeat className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    ))}
                  {item.category === 'hardware' &&
                    (item.template.type === 'LED' ? (
                      <Lightbulb className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    ))}
                  {item.label}
                </span>
                <Plus className="w-3.5 h-3.5 opacity-80" />
              </button>
            ))}
          </div>

          <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800 leading-relaxed">
            💡 Accessibility tip: Every block supports keyboard navigation, ↑/↓ reordering buttons, drag-and-drop, and direct speed (High / Med / Low) selection.
          </p>
        </div>

        {/* Right: Program Sequence Builder */}
        <div className="lg:col-span-8 bg-slate-950/80 p-4 rounded-2xl border border-slate-800 flex flex-col justify-between min-h-[420px]">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">Program Sequence</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-cyan-300 border border-slate-700">
                  {blocks.length} Blocks
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 hidden sm:inline">{statusAnnouncement}</span>
                {blocks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBlocks([])}
                    disabled={isRunning}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 text-[11px] font-semibold transition-colors disabled:opacity-50"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>

            {blocks.length === 0 ? (
              <div className="py-16 text-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40">
                <Sparkles className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-300">Workspace is empty</p>
                <p className="text-xs text-slate-500 mt-1">
                  Click any block in the Hardware Block Toolbox on the left or pick a Preset above.
                </p>
              </div>
            ) : (
              <ol className="space-y-2 max-h-[430px] overflow-y-auto pr-1" aria-label="Block sequence list">
                {blocks.map((block, index) => {
                  const isActive = activeBlockId === block.id;
                  const depth = blockDepths[index] || 0;

                  const blockTheme =
                    block.type === 'MOVE'
                      ? 'bg-cyan-950/60 border-cyan-500/40'
                      : block.type === 'STOP'
                      ? 'bg-rose-950/60 border-rose-500/40'
                      : block.type === 'SET_SPEED'
                      ? 'bg-amber-950/60 border-amber-500/40'
                      : block.type === 'WAIT' || block.type === 'REPEAT_START' || block.type === 'REPEAT_END'
                      ? 'bg-purple-950/60 border-purple-500/40'
                      : 'bg-emerald-950/60 border-emerald-500/40';

                  return (
                    <li
                      key={block.id}
                      draggable={!isRunning}
                      onDragStart={() => setDragIndex(index)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null && dragIndex !== index) {
                          setBlocks((prev) => {
                            const next = [...prev];
                            const [moved] = next.splice(dragIndex, 1);
                            next.splice(index, 0, moved);
                            return next;
                          });
                        }
                        setDragIndex(null);
                      }}
                      style={{ marginLeft: `${depth * 20}px` }}
                      className={`p-3 rounded-xl border transition-all flex flex-wrap items-center justify-between gap-2 ${blockTheme} ${
                        isActive ? 'ring-2 ring-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.35)] scale-[1.01]' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-white">
                        <span className="w-5 h-5 rounded-md bg-slate-950/80 border border-slate-700 text-[10px] font-mono flex items-center justify-center text-slate-400">
                          {index + 1}
                        </span>

                        {block.type === 'MOVE' && (
                          <>
                            <span className="text-cyan-300">MOVE</span>
                            <select
                              aria-label={`Block ${index + 1} direction`}
                              value={block.direction || 'FORWARD'}
                              disabled={isRunning}
                              onChange={(e) => updateBlock(block.id, { direction: e.target.value as AmsDirection })}
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white focus:ring-2 focus:ring-cyan-500"
                            >
                              <option value="FORWARD">Forward ↑</option>
                              <option value="BACKWARD">Backward ↓</option>
                              <option value="LEFT">Turn Left ←</option>
                              <option value="RIGHT">Turn Right →</option>
                            </select>
                            <span className="text-slate-400">at</span>
                            <select
                              aria-label={`Block ${index + 1} speed`}
                              value={block.speed || 'MED'}
                              disabled={isRunning}
                              onChange={(e) => updateBlock(block.id, { speed: e.target.value as AmsSpeed })}
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-amber-300 font-bold focus:ring-2 focus:ring-cyan-500"
                            >
                              <option value="LOW">LOW Speed</option>
                              <option value="MED">MED Speed</option>
                              <option value="HIGH">HIGH Speed</option>
                            </select>
                            <span className="text-slate-400">for</span>
                            <input
                              aria-label={`Block ${index + 1} duration seconds`}
                              type="number"
                              min={0.2}
                              max={10}
                              step={0.5}
                              disabled={isRunning}
                              value={block.duration ?? 1}
                              onChange={(e) => updateBlock(block.id, { duration: parseFloat(e.target.value) || 1 })}
                              className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono"
                            />
                            <span className="text-slate-400">sec</span>
                          </>
                        )}

                        {block.type === 'STOP' && <span className="text-rose-300">🛑 STOP VEHICLE MOTORS</span>}

                        {block.type === 'SET_SPEED' && (
                          <>
                            <span className="text-amber-300">SET SPEED GEAR</span>
                            <select
                              aria-label={`Block ${index + 1} speed gear`}
                              value={block.speed || 'MED'}
                              disabled={isRunning}
                              onChange={(e) => updateBlock(block.id, { speed: e.target.value as AmsSpeed })}
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-amber-300 font-bold"
                            >
                              <option value="LOW">LOW (35% PWM)</option>
                              <option value="MED">MED (65% PWM)</option>
                              <option value="HIGH">HIGH (100% PWM)</option>
                            </select>
                          </>
                        )}

                        {block.type === 'WAIT' && (
                          <>
                            <span className="text-purple-300">⏱️ WAIT</span>
                            <input
                              aria-label={`Block ${index + 1} wait seconds`}
                              type="number"
                              min={0.2}
                              max={10}
                              step={0.5}
                              disabled={isRunning}
                              value={block.duration ?? 1}
                              onChange={(e) => updateBlock(block.id, { duration: parseFloat(e.target.value) || 1 })}
                              className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono"
                            />
                            <span className="text-slate-400">seconds</span>
                          </>
                        )}

                        {block.type === 'REPEAT_START' && (
                          <>
                            <span className="text-purple-300">🔁 REPEAT LOOP</span>
                            <input
                              aria-label={`Block ${index + 1} repeat count`}
                              type="number"
                              min={1}
                              max={10}
                              step={1}
                              disabled={isRunning}
                              value={block.count ?? 2}
                              onChange={(e) => updateBlock(block.id, { count: parseInt(e.target.value, 10) || 2 })}
                              className="w-14 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono"
                            />
                            <span className="text-slate-400">times &#123;</span>
                          </>
                        )}

                        {block.type === 'REPEAT_END' && <span className="text-purple-300">&#125; END REPEAT</span>}

                        {block.type === 'LED' && (
                          <>
                            <span className="text-emerald-300">💡 HEADLIGHT LED</span>
                            <select
                              aria-label={`Block ${index + 1} LED state`}
                              value={block.state || 'ON'}
                              disabled={isRunning}
                              onChange={(e) => updateBlock(block.id, { state: e.target.value as 'ON' | 'OFF' })}
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-emerald-300 font-bold"
                            >
                              <option value="ON">ON</option>
                              <option value="OFF">OFF</option>
                            </select>
                          </>
                        )}

                        {block.type === 'BUZZER' && (
                          <>
                            <span className="text-emerald-300">🔊 HORN BEEP</span>
                            <input
                              aria-label={`Block ${index + 1} buzzer seconds`}
                              type="number"
                              min={0.2}
                              max={3}
                              step={0.1}
                              disabled={isRunning}
                              value={block.duration ?? 0.5}
                              onChange={(e) => updateBlock(block.id, { duration: parseFloat(e.target.value) || 0.5 })}
                              className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono"
                            />
                            <span className="text-slate-400">sec</span>
                          </>
                        )}
                      </div>

                      {/* Accessible Action Buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveBlock(index, -1)}
                          disabled={isRunning || index === 0}
                          aria-label={`Move block ${index + 1} up`}
                          className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveBlock(index, 1)}
                          disabled={isRunning || index === blocks.length - 1}
                          aria-label={`Move block ${index + 1} down`}
                          className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateBlock(index)}
                          disabled={isRunning}
                          aria-label={`Duplicate block ${index + 1}`}
                          className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 disabled:opacity-30"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBlock(block.id)}
                          disabled={isRunning}
                          aria-label={`Remove block ${index + 1}`}
                          className="p-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 disabled:opacity-30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Generated Code Preview Panel */}
          {showCodeTab && (
            <div className="mt-4 pt-4 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {(['js', 'python', 'arduino'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setCodeLang(lang)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase ${
                        codeLang === lang
                          ? 'bg-purple-500 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {lang === 'js' ? 'JavaScript' : lang === 'python' ? 'Python' : 'Arduino C++'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(codeText);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-300 flex items-center gap-1"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? 'Copied' : 'Copy Code'}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono text-cyan-200 overflow-x-auto max-h-48">
                {codeText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
