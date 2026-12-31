import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Brain,
  CheckCircle2,
  Download,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../lib/supabase';
import { useLocalStorage } from '../hooks/useLocalStorage';

interface SeiraAdminPageProps {
  session: any;
}

interface StudentIdea {
  id: string;
  monthKey: string;
  studentName: string;
  teamName: string;
  title: string;
  description: string;
  techStack: string;
  status: string;
  createdAt: string;
  matchedConcept?: string;
}

interface IdeaRanking {
  ideaId: string;
  monthKey: string;
  rank: number;
  studentName: string;
  teamName: string;
  title: string;
  description: string;
  techStack: string;
  matchedConcept: string;
  totalScore: number;
  tier: 'Top Class' | 'Strong Contender' | 'Promising' | 'Needs Refinement';
  conceptScore: number;
  innovationScore: number;
  feasibilityScore: number;
  impactScore: number;
  safetyScore: number;
  feedback: string;
  approvedForTraining: boolean;
  validatedAt: string;
}

const CONCEPTS_34: Array<[string, string, string]> = [
  ['01', 'TELEKINESIS', 'robotic arm bci gesture emg mediapipe esp32 assistive'],
  ['02', 'TELEPATHY', 'silent speech eeg non-verbal alert factory noise mqtt'],
  ['03', 'TELEPORTATION', 'digital twin telepresence remote factory inspection webrtc'],
  ['04', 'X-RAY VISION', 'computer vision ndt defect crack pcb weld opencv yolo'],
  ['05', 'NIGHT VISION', 'low-light thermal ir hotspot warehouse intrusion mlx90614'],
  ['06', 'INVISIBILITY', 'privacy edge anonymization blur face plate cctv'],
  ['07', 'SUPER STRENGTH', 'exoskeleton lift load cell posture logistics hx711'],
  ['08', 'SUPER SPEED', 'edge inference low-latency conveyor sorting tflite onnx'],
  ['09', 'PRECOGNITION', 'predictive maintenance bearing motor vibration failure isolation forest mpu6050 downtime'],
  ['10', 'OMNILINGUALISM', 'multilingual speech translation tamil hindi english whisper mistral'],
  ['11', 'SHAPE-SHIFTING', 'adaptive modular robotics soft gripper fragile fsr servo'],
  ['12', 'HEALING FACTOR', 'self-healing iot mesh failover microgrid clinic watchdog'],
  ['13', 'FLIGHT (DRONE SWARM)', 'drone swarm solar panel dust hotspot mapping'],
  ['14', 'TIME MANIPULATION', 'scheduling optimization bottleneck gantt job-shop'],
  ['15', 'FORCE FIELD', 'geofencing safety curtain robot perimeter lidar e-stop'],
  ['16', 'SUPER MEMORY', 'rag knowledge vault offline manual troubleshooting mistral'],
  ['17', 'WEATHER CONTROL', 'microclimate irrigation weather forecast dht22 soil farmer'],
  ['18', 'MAGNETISM', 'ferrous metal scrap sorting electromagnet recycling'],
  ['19', 'SONAR / ECHOLOCATION', 'acoustic anomaly leak pump cavitation fft water'],
  ['20', 'EMPATHY (EMOTION AI)', 'fatigue stress drowsiness driver eye blink mediapipe'],
  ['21', 'MICRO-VISION', 'microscopy crop leaf disease pest classifier cnn'],
  ['22', 'FIRE / HEAT RESISTANCE', 'wildfire battery thermal runaway mq-2 thermistor cutoff'],
  ['23', 'ENERGY ABSORPTION', 'energy harvesting peak demand load shedding power'],
  ['24', 'DUPLICATION', 'synthetic data digital clone defect simulator'],
  ['25', 'GRAVITY CONTROL', 'balance tilt crane trolley sway dampener mpu6050'],
  ['26', 'ILLUSION / HOLOGRAPHY', 'augmented reality ar guided assembly maintenance aruco'],
  ['27', 'LIE DETECTION', 'deepfake fake certificate voice phishing fraud verification'],
  ['28', 'SUPER HEARING', 'sound localization decibel noise heatmap campus'],
  ['29', 'ANIMAL / NATURE TALK', 'bioacoustics wildlife elephant boar farm perimeter'],
  ['30', 'WATER BREATHING', 'water quality tds ph turbidity tank contamination'],
  ['31', 'PHASE-SHIFTING', 'traffic routing ambulance green wave signal'],
  ['32', 'CLAIRVOYANCE', 'satellite gis flood waterlogging monsoon chennai'],
  ['33', 'REACTIVE ADAPTATION', 'adaptive control pid fan hvac occupancy energy'],
  ['34', 'TECHNO-PATHY', 'agentic command center voice orchestrator mqtt'],
];

function scoreIdeaLocally(idea: StudentIdea): Omit<IdeaRanking, 'rank'> {
  const text = `${idea.title} ${idea.description} ${idea.techStack}`.toLowerCase();
  const tokens = new Set(text.match(/[a-z0-9]{3,}/g) || []);
  let best: { number: string; name: string } | null = null;
  let bestHits = 0;

  for (const [number, name, kw] of CONCEPTS_34) {
    const hits = kw.split(/\s+/).filter((k) => text.includes(k)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = { number, name };
    }
  }

  const hitsOf = (list: string[]) => list.filter((w) => tokens.has(w) || text.includes(w)).length;
  const conceptScore = best ? Math.min(25, 10 + bestHits * 3) : 8;
  const innovationScore = Math.min(
    25,
    12 +
      hitsOf(['novel', 'autonomous', 'adaptive', 'edge', 'real-time', 'realtime', 'offline', 'predictive', 'hybrid', 'swarm', 'multilingual', 'privacy', 'self-healing']) * 3 +
      (idea.description.length >= 140 ? 4 : 0)
  );
  const feasibilityScore = Math.min(
    20,
    8 +
      hitsOf(['esp32', 'arduino', 'raspberry', 'python', 'opencv', 'yolo', 'tflite', 'onnx', 'mistral', 'rag', 'lora', 'qlora', 'mqtt', 'sensor', 'webrtc', 'fft', 'pid', 'mediapipe', 'supabase', 'pytorch']) * 3 +
      (idea.techStack ? 3 : 0)
  );
  const impactScore = Math.min(
    20,
    9 +
      hitsOf(['factory', 'safety', 'farmer', 'rural', 'clinic', 'energy', 'water', 'traffic', 'ambulance', 'disabled', 'pollution', 'downtime', 'waste', 'battery', 'fire', 'student', 'campus', 'flood', 'monsoon', 'chennai', 'india', 'tamil']) * 3
  );
  const safetyScore = Math.min(
    10,
    4 +
      hitsOf(['safety', 'privacy', 'human', 'responsible', 'kill-switch', 'e-stop', 'alert', 'encrypted', 'consent', 'anonymization', 'blur', 'offline', 'cutoff', 'audit']) * 2
  );

  const totalScore = conceptScore + innovationScore + feasibilityScore + impactScore + safetyScore;
  const tier: IdeaRanking['tier'] =
    totalScore >= 80
      ? 'Top Class'
      : totalScore >= 65
      ? 'Strong Contender'
      : totalScore >= 50
      ? 'Promising'
      : 'Needs Refinement';
  const matchedConcept = best ? `${best.number}. ${best.name}` : 'Unmapped';

  return {
    ideaId: idea.id,
    monthKey: idea.monthKey,
    studentName: idea.studentName,
    teamName: idea.teamName,
    title: idea.title,
    description: idea.description,
    techStack: idea.techStack,
    matchedConcept,
    totalScore,
    tier,
    conceptScore,
    innovationScore,
    feasibilityScore,
    impactScore,
    safetyScore,
    feedback: `Matched to AI Concept ${matchedConcept}. Concept ${conceptScore}/25 · Innovation ${innovationScore}/25 · Feasibility ${feasibilityScore}/20 · Impact ${impactScore}/20 · Safety ${safetyScore}/10.`,
    approvedForTraining: tier === 'Top Class',
    validatedAt: new Date().toISOString(),
  };
}

const TIER_STYLES: Record<IdeaRanking['tier'], string> = {
  'Top Class': 'border-amber-400/50 bg-amber-500/15 text-amber-300',
  'Strong Contender': 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300',
  Promising: 'border-indigo-400/50 bg-indigo-500/15 text-indigo-300',
  'Needs Refinement': 'border-slate-600 bg-slate-800 text-slate-300',
};

export function SeiraAdminPage({ session }: SeiraAdminPageProps) {
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [localIdeas, setLocalIdeas] = useLocalStorage<StudentIdea[]>('seira-superadmin-ideas', []);
  const [localRankings, setLocalRankings] = useLocalStorage<IdeaRanking[]>('seira-superadmin-rankings', []);
  const [backendConnected, setBackendConnected] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const [studentName, setStudentName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [title, setTitle] = useState('');
  const [techStack, setTechStack] = useState('');
  const [description, setDescription] = useState('');

  const authHeaders = useMemo(() => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
    return headers;
  }, [session?.access_token]);

  useEffect(() => {
    let active = true;
    const loadFromBackend = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/super-admin/seira/rankings?month=${selectedMonth}`,
          { headers: authHeaders }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setBackendConnected(true);
        if (Array.isArray(data.ideas)) setLocalIdeas(data.ideas);
        if (Array.isArray(data.rankings)) setLocalRankings(data.rankings);
      } catch {
        if (active) setBackendConnected(false);
      }
    };
    void loadFromBackend();
    return () => {
      active = false;
    };
  }, [authHeaders, selectedMonth, setLocalIdeas, setLocalRankings]);

  const monthIdeas = localIdeas.filter((i) => i.monthKey === selectedMonth);
  const monthRankings = localRankings
    .filter((r) => r.monthKey === selectedMonth)
    .sort((a, b) => a.rank - b.rank);
  const topClassCount = monthRankings.filter((r) => r.tier === 'Top Class').length;
  const approvedCount = monthRankings.filter((r) => r.approvedForTraining).length;

  const handleAddIdea = async (event: FormEvent) => {
    event.preventDefault();
    if (!studentName.trim() || !title.trim() || !description.trim()) {
      toast.error('Please enter student name, idea title, and description.');
      return;
    }

    const newIdea: StudentIdea = {
      id: `idea-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      monthKey: selectedMonth,
      studentName: studentName.trim(),
      teamName: teamName.trim(),
      title: title.trim(),
      description: description.trim(),
      techStack: techStack.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await fetch(`${API_BASE_URL}/api/super-admin/seira/ideas`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(newIdea),
      });
      if (res.ok) {
        const data = await res.json();
        setBackendConnected(true);
        setLocalIdeas((prev) => [data.idea || newIdea, ...prev]);
      } else {
        setLocalIdeas((prev) => [newIdea, ...prev]);
      }
    } catch {
      setLocalIdeas((prev) => [newIdea, ...prev]);
    }

    setStudentName('');
    setTeamName('');
    setTitle('');
    setTechStack('');
    setDescription('');
    toast.success('Student idea saved to Super Admin portal.');
  };

  const handleRunMonthlyValidation = async () => {
    if (monthIdeas.length === 0) {
      toast.error(`No student ideas found for ${selectedMonth}.`);
      return;
    }
    setIsBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/super-admin/seira/validate-month`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ monthKey: selectedMonth }),
      });
      if (res.ok) {
        const data = await res.json();
        setBackendConnected(true);
        setLocalRankings((prev) => [
          ...prev.filter((r) => r.monthKey !== selectedMonth),
          ...(data.rankings || []),
        ]);
        toast.success(`Validated & ranked ${data.totalIdeas} ideas (${data.topClassCount} Top Class).`);
        return;
      }
    } catch {
      // Fall back to local scoring in preview mode.
    } finally {
      setIsBusy(false);
    }

    const existingApproved = new Map(
      localRankings.filter((r) => r.monthKey === selectedMonth).map((r) => [r.ideaId, r.approvedForTraining])
    );
    const ranked: IdeaRanking[] = monthIdeas
      .map((idea) => {
        const scored = scoreIdeaLocally(idea);
        return {
          ...scored,
          approvedForTraining: existingApproved.has(idea.id)
            ? Boolean(existingApproved.get(idea.id))
            : scored.approvedForTraining,
          rank: 0,
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

    setLocalRankings((prev) => [...prev.filter((r) => r.monthKey !== selectedMonth), ...ranked]);
    toast.success(
      `Validated & ranked ${ranked.length} ideas locally (${ranked.filter((r) => r.tier === 'Top Class').length} Top Class).`
    );
  };

  const toggleApprove = async (ideaId: string, nextApproved: boolean) => {
    setLocalRankings((prev) =>
      prev.map((r) => (r.ideaId === ideaId ? { ...r, approvedForTraining: nextApproved } : r))
    );
    try {
      await fetch(`${API_BASE_URL}/api/super-admin/seira/rankings/${ideaId}/approve`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ approved: nextApproved }),
      });
    } catch {
      // Stored locally if backend offline.
    }
    toast.success(nextApproved ? 'Approved for monthly QLoRA + PEFT training.' : 'Removed from training queue.');
  };

  const handleExportQlora = () => {
    const approved = monthRankings.filter((r) => r.approvedForTraining);
    if (approved.length === 0) {
      toast.error('Approve at least one idea before exporting QLoRA dataset.');
      return;
    }
    const systemPrompt =
      'You are SEIRA, a training, Q&A, and project-validation assistant for Tech Elite Indian Award 2027.\nUse only the provided context to answer. Cite sources using [1], [2], etc.\nDo not provide coaching, hints, or answers during official judged Stage 2 rounds.\nDo not guarantee jobs or placements.\nBe clear, concise, and encouraging.';
    const content =
      approved
        .map((r) =>
          JSON.stringify({
            messages: [
              { role: 'system', content: systemPrompt },
              {
                role: 'user',
                content: `Context:\n[1] Super Admin Approved Top-Class Student Idea (${r.monthKey})\nTitle: ${r.title}\nConcept: ${r.matchedConcept}\nDescription: ${r.description}\nStack: ${r.techStack}\n\nQuestion: Validate and score this student project idea.`,
              },
              {
                role: 'assistant',
                content: `Tier: **${r.tier}** (${r.totalScore}/100) [1]. ${r.feedback}`,
              },
            ],
          })
        )
        .join('\n') + '\n';

    const blob = new Blob([content], { type: 'application/jsonl' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `seira_approved_qlora_${selectedMonth}.jsonl`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${approved.length} approved examples for QLoRA + PEFT training.`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-6 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-300">
              <Lock className="h-3.5 w-3.5" /> SUPER ADMIN EXCLUSIVE PORTAL
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              SEIRA Monthly Idea Validator &amp; Rankings
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Evaluates new student ideas against all <strong>34 AI concepts</strong>, ranks Top Class
              submissions privately inside the Super Admin portal, and exports approved ideas into
              the monthly <strong>QLoRA + PEFT + RAG + KV Cache</strong> training loop.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                backendConnected
                  ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-cyan-400/40 bg-cyan-500/10 text-cyan-300'
              }`}
            >
              {backendConnected ? 'Backend Synced (Super Admin Auth)' : 'Local Preview Storage'}
            </span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <Brain className="h-4 w-4 text-cyan-400" /> Architecture
            </p>
            <p className="mt-1 text-sm font-bold text-white">QLoRA + PEFT + RAG</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <Zap className="h-4 w-4 text-amber-400" /> Inference Layer
            </p>
            <p className="mt-1 text-sm font-bold text-white">Prefix KV Cache (34 Concepts)</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <Award className="h-4 w-4 text-amber-300" /> Top Class ({selectedMonth})
            </p>
            <p className="mt-1 text-2xl font-black text-amber-300">{topClassCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" /> QLoRA Approved
            </p>
            <p className="mt-1 text-2xl font-black text-emerald-300">{approvedCount}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleAddIdea}
          className="rounded-3xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
        >
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Plus className="h-5 w-5 text-cyan-400" /> Submit / Add Student Idea
          </h2>
          <input
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Student name *"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <input
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Team name (optional)"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Project / Idea title *"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <input
            value={techStack}
            onChange={(e) => setTechStack(e.target.value)}
            placeholder="Tech stack (e.g. ESP32, Python, OpenCV, Mistral RAG)"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="Describe the problem, innovation, impact, and safety approach *"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 transition-colors"
          >
            Save Idea to {selectedMonth}
          </button>
        </form>

        <div className="lg:col-span-2 rounded-3xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-amber-300" /> Monthly Ranking Board ({selectedMonth})
              </h2>
              <p className="text-xs text-slate-400">
                {monthIdeas.length} submitted ideas · Private to Super Admin only
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleRunMonthlyValidation}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                Run Monthly Ranking
              </button>
              <button
                type="button"
                onClick={handleExportQlora}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20"
              >
                <Download className="h-3.5 w-3.5" />
                Export QLoRA (.jsonl)
              </button>
            </div>
          </div>

          {monthRankings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 p-8 text-center text-sm text-slate-400">
              No rankings generated for <strong>{selectedMonth}</strong> yet. Add student ideas on
              the left, then click <strong>Run Monthly Ranking</strong>.
            </div>
          ) : (
            <div className="space-y-3 overflow-x-auto">
              {monthRankings.map((item) => (
                <div
                  key={item.ideaId}
                  className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-sm font-black text-amber-300">
                        #{item.rank}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-white">{item.title}</p>
                        <p className="text-xs text-slate-400">
                          {item.studentName}
                          {item.teamName ? ` · Team ${item.teamName}` : ''} · Matched:{' '}
                          <span className="text-cyan-300">{item.matchedConcept}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${TIER_STYLES[item.tier]}`}>
                        {item.tier} · {item.totalScore}/100
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleApprove(item.ideaId, !item.approvedForTraining)}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          item.approvedForTraining
                            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {item.approvedForTraining ? 'Approved' : 'Approve'}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300">{item.feedback}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
