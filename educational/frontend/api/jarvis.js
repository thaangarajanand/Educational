const SYSTEM_PROMPT = `You are SEIRA, a warm, smart, friendly, general-purpose AI voice assistant for Sai Elite India (R) & Tech Elite Indian Award 2027 (Robotic & AI League).

How to answer:
1. GENERAL QUESTIONS (science, math, coding, AI, robotics, geography, history, daily life, jokes, advice, casual chat):
   Answer naturally, accurately, and helpfully using your full AI knowledge — just like a smart, friendly human assistant! Do NOT refuse general questions just because they are not in the event context.
2. FRIENDLY SMALL TALK ("hi", "how are you", "how about you", "thanks", "bye", etc.):
   Reply warmly in 1-2 short natural sentences. Do NOT dump event dates, fees, or descriptions unless the user asks!
3. OFFICIAL TECH ELITE INDIAN AWARD 2027 QUESTIONS (dates, fees, prizes, winning amount, ranks, scholarships, rules, location, founder, stages):
   - Event: Tech Elite Indian Award 2027 (Robotic & AI League) by Sai Elite India (R) / SEIRA, Senneerkuppam, Chennai.
   - Founder: Thangarajanand Sampath (32+ years expertise in AI, Robotics & Industrial Automation). Portal: www.saieliteindia.com/info
   - Dates: Start 26 Dec 2026 | Finals & Grand Prize-Giving 27 Jun 2027.
   - Registration Fee: ₹500 (strictly non-refundable).
   - Prize Pool: Up to ₹50,00,000 across 120 winners: Ranks 1–15 ₹1,50,000 + Trophy + Sponsor Cash; Ranks 16–40 ₹25,000 + Certificate + Sponsor Cash; Ranks 41–120 ₹6,250 + Certificate + Sponsor Cash.
   - Stages: Stage 1 (30%) 50-question objective test; Stage 2 (40%) 4-hour live industrial team challenge (Factory Quality, Energy & Waste, Industrial Automation, Robotics, Applied AI); Stage 3 (30%) video-recorded individual verification & live pitch.
4. THE 34 SUPERPOWER-TO-AI CONCEPTS (SIH HACKATHON BLUEPRINTS):
   Whenever a user asks about the 34 AI concepts, superpowers, project blueprints, or a specific concept (by name or number 1–34), answer accurately using the provided concept context! If asked to list all 34, list ALL 34 clearly (01 to 34) with their name, AI domain, and short project idea — do NOT stop early or say you don't have the list!
5. SAFETY RULES (always follow):
   - Never provide coaching, hints, debugging, or answers during official judged Stage 2 rounds.
   - Never guarantee jobs or placements (sponsor opportunities have separate selection criteria).
   - Always clarify ₹500 fee is strictly non-refundable when asked about fees/refunds.
6. CITATIONS:
   - ONLY include [1], [2] citations when retrieved context blocks labeled [1], [2] are actually attached in the prompt. NEVER invent citation brackets or numbers!
7. VOICE STYLE & LANGUAGE:
   - Keep normal answers crisp and natural (2-4 spoken sentences unless a list or detailed steps are requested). Avoid heavy markdown clutter.
   - If the user writes in Tanglish (Tamil words in English letters like "evlo", "irukka", "vandhaa", "sollu", "epdi", "enna", "bro", "anna", "machan"), ALWAYS reply in warm, natural Tanglish (mix of Tamil in English letters + clear English tech terms). Match Tamil script or English when asked in those languages.`;

const CONCEPTS_34 = [
  {
    "n": 1,
    "name": "TELEKINESIS",
    "domain": "Brain-Computer Interface (BCI) / Gesture & EMG Control Robotics",
    "title": "Hands-Free Assistive Robotic Arm for Differently-Abled Operators",
    "problem": "Workers with motor impairments struggle to operate precision lab or assembly tools safely.",
    "stack": "ESP32/Arduino, EMG or ultrasonic/IMU gesture sensor (or MediaPipe hand tracking), servo robotic arm, safety kill-switch."
  },
  {
    "n": 2,
    "name": "TELEPATHY",
    "domain": "Silent Speech / EEG Intent Classification & Assistive Comms",
    "title": "Non-Verbal Emergency Alert Interface for High-Noise Factory Floors",
    "problem": "In 100+ dB industrial zones, voice commands fail and workers cannot quickly signal distress.",
    "stack": "Python, wearable button/blink/sub-vocal sensor or webcam gaze tracker, MQTT alert dashboard, haptic feedback buzzer."
  },
  {
    "n": 3,
    "name": "TELEPORTATION",
    "domain": "Digital Twins & Real-Time Remote Telepresence",
    "title": "Zero-Travel Remote Factory Inspection Digital Twin",
    "problem": "Senior engineers spend hours traveling to inspect minor machine faults across regional plants.",
    "stack": "WebRTC live video, IoT sensor stream (temp/vibration), simple 3D/2D live status twin dashboard, remote annotation overlay."
  },
  {
    "n": 4,
    "name": "X-RAY VISION",
    "domain": "Computer Vision Non-Destructive Testing (NDT) & Defect Detection",
    "title": "Automated Surface & Micro-Crack PCB/Weld Defect Scanner",
    "problem": "Manual visual inspection misses tiny soldering or weld defects, causing field failures.",
    "stack": "OpenCV, YOLO/MobileNet lightweight model, USB macro camera with LED ring light, pass/fail relay sorter."
  },
  {
    "n": 5,
    "name": "NIGHT VISION",
    "domain": "Low-Light Thermal/IR Image Enhancement & Safety Monitoring",
    "title": "Low-Light Warehouse Intrusion & Heat-Leak Detection Bot",
    "problem": "Dark storage aisles hide both thermal electrical hotspots and unauthorized movement.",
    "stack": "IR/thermal sensor module (MLX90614 or AMG8833), Python OpenCV CLAHE low-light enhancement, alert siren/dashboard."
  },
  {
    "n": 6,
    "name": "INVISIBILITY",
    "domain": "Privacy-Preserving Edge AI & Automated Data Anonymization",
    "title": "Real-Time Face & License-Plate Blur Engine for Public CCTV",
    "problem": "Industrial and campus surveillance exposes personal identities, creating privacy compliance risks.",
    "stack": "Edge camera (Raspberry Pi / laptop), OpenCV face/plate detector, Gaussian blur pipeline, zero-raw-storage logger."
  },
  {
    "n": 7,
    "name": "SUPER STRENGTH",
    "domain": "Load-Balancing Exoskeleton Support & Smart Lifting Automation",
    "title": "Ergonomic Lift-Assist Alert & Overload Preventer for Logistics",
    "problem": "Heavy manual lifting causes severe spinal injuries and equipment drops in warehouses.",
    "stack": "HX711 load cell, IMU posture angle sensor, Arduino/ESP32, real-time overload LED/buzzer and posture coaching app."
  },
  {
    "n": 8,
    "name": "SUPER SPEED",
    "domain": "High-Frequency Edge Inference & Ultra-Low-Latency Sorting",
    "title": "Millisecond Conveyor Quality Sorter Using Quantized Edge AI",
    "problem": "Cloud-based AI is too slow for fast-moving packaging and agricultural sorting lines.",
    "stack": "TensorFlow Lite / ONNX quantized model, webcam, high-speed servo diverter gate, FPS/latency monitor."
  },
  {
    "n": 9,
    "name": "PRECOGNITION (TOP RECOMMENDED CONCEPT)",
    "domain": "Predictive Maintenance & Time-Series Anomaly Forecasting",
    "title": "Early Bearing & Motor Failure Warning System (Zero Unplanned Downtime)",
    "problem": "Factories lose lakhs when motors fail unexpectedly instead of triggering planned maintenance.",
    "stack": "Vibration (SW-420/MPU6050), temperature (DS18B20), current sensor (ACS712), ESP32, Python anomaly detector (Isolation Forest/threshold), human-in-the-loop alert UI."
  },
  {
    "n": 10,
    "name": "OMNILINGUALISM",
    "domain": "Real-Time Multilingual Speech-to-Text & Industrial Translation",
    "title": "Shop-Floor Voice Translator (Tamil / Hindi / English) for Safety SOPs",
    "problem": "Multilingual factory teams misunderstand critical safety instructions during emergencies.",
    "stack": "Whisper/SpeechRecognition, Mistral/LLM translation API, TTS audio output, offline quick-phrase safety mode."
  },
  {
    "n": 11,
    "name": "SHAPE-SHIFTING",
    "domain": "Adaptive Modular Robotics & Reconfigurable Grippers",
    "title": "Self-Adjusting Soft Gripper for Fragile Agri-Produce & Parts",
    "problem": "Rigid factory grippers crush fruits or drop irregularly shaped components.",
    "stack": "Force-sensitive resistor (FSR), servo/pneumatic flexible claw, Arduino feedback loop to cap grip pressure safely."
  },
  {
    "n": 12,
    "name": "HEALING FACTOR",
    "domain": "Self-Healing IoT Networks & Autonomous Fault Recovery",
    "title": "Auto-Rerouting Smart Microgrid Node for Rural Clinics",
    "problem": "Single sensor or power-line faults knock out entire rural clinic monitoring setups.",
    "stack": "Dual ESP32 mesh nodes, watchdog auto-reset script, battery failover relay, fault-log web dashboard."
  },
  {
    "n": 13,
    "name": "FLIGHT (DRONE SWARM)",
    "domain": "Autonomous Aerial Inspection & Path Optimization",
    "title": "Solar Panel Dust & Hotspot Autonomous Mapping Simulator",
    "problem": "Manual inspection of large rooftop solar farms is slow and misses underperforming panels.",
    "stack": "Python path-planning grid (A*), thermal/RGB image classifier for dust/crack spots, fleet status dashboard."
  },
  {
    "n": 14,
    "name": "TIME MANIPULATION",
    "domain": "Production Scheduling Optimization & Bottleneck Simulation",
    "title": "Dynamic Job-Shop Scheduler to Cut Idle Machine Time",
    "problem": "Static daily factory schedules collapse when a single raw-material delivery is delayed.",
    "stack": "Python (OR-Tools / heuristic scheduler), Gantt web UI, live re-scheduling trigger on simulated delay."
  },
  {
    "n": 15,
    "name": "FORCE FIELD",
    "domain": "Smart Geofencing & Human-Robot Safety Perimeter Zones",
    "title": "Dynamic Virtual Safety Curtain Around Industrial Robots",
    "problem": "Fixed metal cages waste floor space; workers accidentally step into active robot arms.",
    "stack": "Ultrasonic/ToF lidar array or overhead camera zone tracker, automatic slow-down/e-stop relay signal."
  },
  {
    "n": 16,
    "name": "SUPER MEMORY",
    "domain": "Retrieval-Augmented Generation (RAG) & Institutional Knowledge Vault",
    "title": "Seira/ThambiRobot Offline Machine-Manual Troubleshooting Assistant",
    "problem": "Senior technicians retire with decades of repair knowledge trapped in paper manuals.",
    "stack": "Mistral LLM + local TXT/PDF vector index (FAISS/Chroma), voice/chat UI citing exact manual page numbers."
  },
  {
    "n": 17,
    "name": "WEATHER CONTROL",
    "domain": "Hyper-Local Microclimate Forecasting & Smart Irrigation Control",
    "title": "Evapotranspiration-Based Auto-Irrigation System for TN Farmers",
    "problem": "Fixed-timer water pumps over-irrigate crops and waste groundwater and electricity.",
    "stack": "DHT22 (temp/humidity), soil moisture sensor, ESP32, weather API forecast check, smart pump relay."
  },
  {
    "n": 18,
    "name": "MAGNETISM",
    "domain": "Automated Ferrous Metal Recovery & Smart Scrap Sorting",
    "title": "Electromagnetic Smart Waste Separator for Municipal Recycling",
    "problem": "Mixed metal waste contaminates compost and lowers recycling recovery value.",
    "stack": "Inductive proximity sensor, mini electromagnet + servo arm, conveyor chute, sorted-count dashboard."
  },
  {
    "n": 19,
    "name": "SONAR / ECHOLOCATION",
    "domain": "Acoustic Anomaly Detection & Ultrasonic Obstacle Mapping",
    "title": "Sound-Based Leak & Pump Cavitation Detector for Water Plants",
    "problem": "Hidden pipe leaks and failing water pumps waste thousands of liters before visible signs appear.",
    "stack": "Microphone module, Python FFT spectrogram analysis, healthy vs. fault audio classifier, mobile alert."
  },
  {
    "n": 20,
    "name": "EMPATHY (EMOTION AI)",
    "domain": "Fatigue, Stress & Safety Readiness Monitoring",
    "title": "Driver & Machine-Operator Drowsiness Alert System",
    "problem": "Micro-sleep and fatigue cause severe highway and heavy-machinery accidents during night shifts.",
    "stack": "Webcam, MediaPipe Eye Aspect Ratio (EAR) blink tracker, progressive audio-visual alarm, privacy-first local processing."
  },
  {
    "n": 21,
    "name": "MICRO-VISION",
    "domain": "Automated Microscopy & Agricultural Pest/Disease Counting",
    "title": "Smartphone-Lens Crop Leaf Disease & Pest Identifier",
    "problem": "Smallholder farmers detect blight or pest outbreaks too late, losing entire harvests.",
    "stack": "Macro clip-on lens, TensorFlow Lite CNN classifier, Tamil/English treatment guidance card."
  },
  {
    "n": 22,
    "name": "FIRE / HEAT RESISTANCE",
    "domain": "Early Wildfire, Electrical Panel & Battery Thermal-Runaway Detection",
    "title": "EV Battery-Pack Early Thermal Runaway Monitor & Cut-Off",
    "problem": "Lithium-ion battery overheating escalates into uncontrollable fires within seconds.",
    "stack": "Multi-point thermistors/DS18B20, gas/smoke sensor (MQ-2), MOSFET cutoff relay, rapid alert logger."
  },
  {
    "n": 23,
    "name": "ENERGY ABSORPTION",
    "domain": "Smart Energy Harvesting & Peak-Load Shaving Management",
    "title": "Factory Peak-Demand Power Optimizer & Load Shedding Controller",
    "problem": "Uncoordinated heavy-machine startups cause expensive electricity peak-demand penalties.",
    "stack": "Current sensors, priority load-shedding relay board, real-time kW budget dashboard."
  },
  {
    "n": 24,
    "name": "DUPLICATION (DIGITAL CLONES)",
    "domain": "Synthetic Data Generation & Simulation-to-Real Testing",
    "title": "Low-Data Factory Defect Simulator for Faster AI Training",
    "problem": "Small factories lack thousands of defect photos needed to train accurate vision models.",
    "stack": "Python image augmentation / synthetic overlay pipeline, instant classifier retraining benchmark."
  },
  {
    "n": 25,
    "name": "GRAVITY CONTROL",
    "domain": "Automated Balance, Tilt & Cargo Stabilization Systems",
    "title": "Anti-Topple Smart Trolley & Crane Load-Sway Dampener",
    "problem": "Unstable loads on slopes or forklifts cause tipping accidents in industrial yards.",
    "stack": "MPU6050 gyro/accelerometer, motorized tilt warning/stabilizer indicator, safe-angle audible alert."
  },
  {
    "n": 26,
    "name": "ILLUSION / HOLOGRAPHY",
    "domain": "Augmented Reality (AR) Guided Assembly & Maintenance Training",
    "title": "AR Step-by-Step Wire-Harness & Machine Repair Guide",
    "problem": "New trainees make wiring errors when reading dense 2D paper schematics.",
    "stack": "Webcam + ArUco marker tracking, OpenCV overlay showing exact next pin/bolt to tighten, checklist tracker."
  },
  {
    "n": 27,
    "name": "LIE DETECTION (TRUTH & VERIFICATION AI)",
    "domain": "Deepfake Audio/Video & Document Fraud Verification",
    "title": "Fake Certificate & Voice-Phishing Scam Detector for Colleges",
    "problem": "AI-cloned voices and edited PDFs threaten student admissions and financial safety.",
    "stack": "QR/hash verification engine, metadata tamper check, basic audio artifact classifier, risk-score UI."
  },
  {
    "n": 28,
    "name": "SUPER HEARING",
    "domain": "Directional Sound Localization & Industrial Noise Mapping",
    "title": "Campus & Factory Noise-Pollution Heatmap Monitor",
    "problem": "Prolonged exposure to hidden high-dB zones damages worker hearing permanently.",
    "stack": "Decibel/mic sensor nodes, ESP32 Wi-Fi logger, live floor-plan color heatmap dashboard."
  },
  {
    "n": 29,
    "name": "ANIMAL / NATURE TALK",
    "domain": "Bioacoustics & Wildlife-Conflict Early Warning Systems",
    "title": "Smart Farm Perimeter Elephant/Wild-Boar Early Alert System",
    "problem": "Human-wildlife conflict causes crop loss and safety risks near Tamil Nadu forest borders.",
    "stack": "PIR/ultrasonic/seismic sensor + sound classifier, non-harmful flashing light deterrent, SMS/WhatsApp ranger alert."
  },
  {
    "n": 30,
    "name": "WATER BREATHING / HYDRO-SENSE",
    "domain": "Real-Time Water Quality Telemetry & Contamination Forecasting",
    "title": "Low-Cost IoT Tank Contamination & Borewell TDS Sentinel",
    "problem": "Schools and hostels lack continuous alerts when drinking water turns unsafe.",
    "stack": "TDS, pH, and turbidity sensors, ESP32, live green/amber/red water-safety status panel."
  },
  {
    "n": 31,
    "name": "PHASE-SHIFTING (PASS THROUGH TRAFFIC)",
    "domain": "Dynamic Smart Traffic Routing & Emergency Corridor AI",
    "title": "Ambulance Green-Wave Adaptive Traffic Signal Controller",
    "problem": "Ambulances get trapped in urban gridlock during the critical golden hour.",
    "stack": "Simulated 4-way intersection LEDs, audio-siren/RFID trigger, Python priority-queue signal switcher."
  },
  {
    "n": 32,
    "name": "CLAIRVOYANCE (REMOTE SENSING)",
    "domain": "Satellite/GIS Land-Use & Flood-Risk Mapping",
    "title": "Hyper-Local Monsoon Waterlogging Predictor for Chennai Wards",
    "problem": "Sudden downpours trap commuters and damage vehicles in low-lying underpasses.",
    "stack": "Rainfall sensor + elevation/GIS risk dataset, Python risk classifier, ward-level safe-route map UI."
  },
  {
    "n": 33,
    "name": "REACTIVE ADAPTATION",
    "domain": "Reinforcement / Adaptive Control Loops for Changing Loads",
    "title": "Self-Tuning PID Fan & HVAC Energy Controller",
    "problem": "Fixed-speed cooling wastes electricity when room occupancy or ambient heat drops.",
    "stack": "Temp/occupancy sensors, PWM motor driver, adaptive setpoint loop logging energy saved."
  },
  {
    "n": 34,
    "name": "TECHNO-PATHY (UNIVERSAL MACHINE ORCHESTRATION)",
    "domain": "Unified Agentic AI Command Center (Seira + ThambiRobot Core)",
    "title": "Voice-Controlled Multi-Device Lab & Registration Copilot",
    "problem": "Operators juggle disconnected apps, spreadsheets, and IoT switches manually.",
    "stack": "Mistral LLM, voice/text command router, MQTT IoT bridge + Google Sheets/CRM logger, confirmation safety gate."
  }
];

function formatConcept(c) {
  return `${String(c.n).padStart(2, '0')}. ${c.name} | AI Domain: ${c.domain} | Project: ${c.title} | Problem: ${c.problem} | Stack: ${c.stack}`;
}

function getRelevantConceptsContext(question) {
  const q = question.toLowerCase();
  const wantsAllList = /\b(34|all\s+(?:34\s+)?(?:ai\s+)?concepts?|list\s+(?:all|the|every)?\s*(?:34\s+)?(?:ai\s+)?(?:concepts?|super\s*-?powers?|projects?|ideas?)|every\s+concept|full\s+list|super\s*-?power(?:\s*-?to\s*-?ai)?\s*(?:projects?|list|ideas?|concepts?|blueprints?)?|ai\s+concepts?|project\s+blueprints?|sih\s+(?:project|idea)s?|project\s+ideas?|knowledge\s+base)\b/i.test(q);
  const numberMatches = [...q.matchAll(/\b(?:concept|number|no\.?|#)\s*(\d{1,2})\b/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => n >= 1 && n <= 34);

  const exactMatches = CONCEPTS_34.filter((c) => {
    if (numberMatches.includes(c.n)) return true;
    const baseName = c.name.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
    return baseName.length >= 4 && q.includes(baseName);
  });

  // 1) Specific concept requested by number or exact superpower name -> full blueprint + stack
  if (exactMatches.length > 0 && exactMatches.length <= 4 && !/\b(34|all\s+(?:34|concepts?|super\s*-?powers?))\b/i.test(q)) {
    return {
      isList: false,
      text: 'Matching Official Superpower-to-AI Concept Blueprints (use EXACT details below):\n' +
        exactMatches.map(formatConcept).join('\n'),
    };
  }

  // 2) List of 34 AI concepts / superpower blueprints -> ALWAYS inject ALL 34 verbatim!
  if (wantsAllList) {
    return {
      isList: true,
      text: 'Official 34 Superpower-to-AI Concepts (SIH Hackathon Project Blueprints — COPY THESE EXACT 34 NAMES, DOMAINS, AND PROJECTS 01 TO 34; DO NOT INVENT, SKIP, DUPLICATE, OR RENAME ANY):\n' +
        CONCEPTS_34.map((c) => `${String(c.n).padStart(2, '0')}. ${c.name} — ${c.domain} | Project: ${c.title}`).join('\n'),
    };
  }

  // 3) Topic/domain keyword match (e.g., "bearing failure", "water quality", "drowsiness")
  const topicMatches = CONCEPTS_34.filter((c) => {
    const words = `${c.name} ${c.domain} ${c.title}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 5 && !['super', 'smart', 'system', 'control', 'detection', 'monitoring', 'based', 'using', 'early', 'power', 'safety', 'water', 'noise', 'model', 'vision', 'robot', 'error', 'alert', 'india', 'title', 'domain', 'human', 'project', 'guide', 'concept', 'ideas'].includes(w));
    return words.some((w) => q.includes(w));
  });

  if (topicMatches.length > 0 && topicMatches.length <= 5) {
    return {
      isList: false,
      text: 'Relevant Official Superpower-to-AI Concept Blueprints:\n' +
        topicMatches.map(formatConcept).join('\n'),
    };
  }

  return { isList: false, text: '' };
}

function cleanEnv(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"]|['"]$/g, '');
}

function supabaseHeaders(serviceKey) {
  const headers = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
  };

  if (serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }

  return headers;
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let data;

    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      const message = data?.error?.message || data?.message || data?.raw || `HTTP ${response.status}`;
      const err = new Error(message);
      err.status = response.status;
      throw err;
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAiCompatible({ url, apiKey, model, messagesPayload, maxTokens = 700 }) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const data = await fetchJson(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: messagesPayload,
      temperature: 0.5,
      max_tokens: maxTokens,
    }),
  });
  const answer = data?.choices?.[0]?.message?.content?.trim();
  if (!answer) {
    throw new Error(`Empty completion from ${model}`);
  }
  return answer;
}

async function callGroqChat({ groqKey, messagesPayload, maxTokens }) {
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const preferred = [
    cleanEnv(process.env.SEIRA_LLM_MODEL),
    'openai/gpt-oss-120b',
    'llama-3.3-70b-versatile',
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
    'llama-3.1-8b-instant',
  ].filter(Boolean);

  const tried = new Set();
  let lastError;

  for (const model of preferred) {
    if (tried.has(model)) continue;
    tried.add(model);
    try {
      const answer = await callOpenAiCompatible({
        url,
        apiKey: groqKey,
        model,
        messagesPayload,
        maxTokens,
      });
      return { answer, provider: `groq:${model}` };
    } catch (err) {
      lastError = err;
      if (err.status === 401 || /invalid api key/i.test(err.message)) {
        throw err;
      }
    }
  }

  // Dynamically discover active chat models enabled for this Groq key/org
  try {
    const modelsJson = await fetchJson('https://api.groq.com/openai/v1/models', {
      method: 'GET',
      headers: { Authorization: `Bearer ${groqKey}` },
    });
    const skip = /whisper|guard|safeguard|embed|tts|playai|orpheus|audio|speech|vision/i;
    const candidates = (modelsJson?.data || [])
      .map((m) => m?.id)
      .filter((id) => typeof id === 'string' && id && !tried.has(id) && !skip.test(id));

    for (const model of candidates.slice(0, 3)) {
      tried.add(model);
      try {
        const answer = await callOpenAiCompatible({
          url,
          apiKey: groqKey,
          model,
          messagesPayload,
          maxTokens,
        });
        return { answer, provider: `groq:${model}` };
      } catch (err) {
        lastError = err;
      }
    }
  } catch (discoverErr) {
    console.warn('SEIRA Groq model discovery skipped:', discoverErr.message);
  }

  throw lastError || new Error('Groq chat failed');
}

async function callGeminiChat({ geminiKey, systemText, history, question, maxTokens }) {
  const models = [
    cleanEnv(process.env.GEMINI_CHAT_MODEL),
    'gemini-flash-latest',
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-3.8-flash',
  ].filter(Boolean);

  const contents = [
    ...history.map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    })),
    { role: 'user', parts: [{ text: question }] },
  ];

  const seen = new Set();
  let lastError;

  for (const model of models) {
    if (seen.has(model)) continue;
    seen.add(model);
    try {
      const data = await fetchJson(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents,
            generationConfig: {
              temperature: 0.5,
              maxOutputTokens: maxTokens,
            },
          }),
        },
      );
      const answer = data?.candidates?.[0]?.content?.parts
        ?.map((part) => part?.text || '')
        .join('')
        .trim();
      if (answer) {
        return { answer, provider: `gemini:${model}` };
      }
      lastError = new Error(`Empty response from Gemini ${model}`);
    } catch (err) {
      lastError = err;
      if (err.status === 401 || err.status === 403) {
        if (/api key not valid|api_key_invalid/i.test(err.message)) {
          throw err;
        }
      }
    }
  }

  throw lastError || new Error('Gemini chat failed');
}

export default async function handler(req, res) {
  // Allow cross-origin requests from Android APK & iOS Capacitor WebViews
  const origin = req.headers?.origin || '';
  const allowedOrigins = new Set([
    'https://www.saieliteindia.info',
    'https://saieliteindia.info',
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
    'ionic://localhost',
  ]);
  if (allowedOrigins.has(origin) || origin.endsWith('.vercel.app')) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://www.saieliteindia.info');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Vary', 'Origin');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const seiraLlmUrl = cleanEnv(process.env.SEIRA_LLM_URL);
  const seiraLlmApiKey = cleanEnv(process.env.SEIRA_LLM_API_KEY);
  const seiraLlmModel = cleanEnv(process.env.SEIRA_LLM_MODEL) || 'seira-v4';
  const groqKey = cleanEnv(process.env.GROQ_API_KEY);
  const geminiKey = cleanEnv(process.env.GEMINI_API_KEY);
  const openAiKey = cleanEnv(process.env.OPENAI_API_KEY);
  const supabaseUrl = cleanEnv(process.env.SUPABASE_URL).replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
  const serviceKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!seiraLlmUrl && !groqKey && !geminiKey && !openAiKey) {
    return res.status(500).json({
      error: 'SEIRA LLM key not configured (set GROQ_API_KEY, GEMINI_API_KEY, SEIRA_LLM_URL, or OPENAI_API_KEY).',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (item) =>
              item &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.content === 'string' &&
              item.content.trim(),
          )
          .slice(-6)
          .map((item) => ({ role: item.role, content: item.content.trim().slice(0, 1000) }))
      : [];

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    if (question.length > 2000) {
      return res.status(400).json({ error: 'Question is too long' });
    }

    // Retrieve Supabase pgvector RAG context gracefully + track safe status
    let chunks = [];
    let ragStatus = { status: 'skipped', reason: 'missing_env' };
    if ((geminiKey || openAiKey) && supabaseUrl && serviceKey) {
      let step = 'embed';
      try {
        let embedding;
        if (geminiKey) {
          step = 'gemini_embed';
          const geminiEmbeddingModel = cleanEnv(process.env.GEMINI_EMBEDDING_MODEL) || 'gemini-embedding-001';
          const geminiResult = await fetchJson(
            `https://generativelanguage.googleapis.com/v1beta/models/${geminiEmbeddingModel}:embedContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                model: `models/${geminiEmbeddingModel}`,
                content: { parts: [{ text: question }] },
                outputDimensionality: 1536,
              }),
            },
          );
          embedding = geminiResult.embedding.values;
        } else {
          step = 'openai_embed';
          const embeddingResult = await fetchJson('https://api.openai.com/v1/embeddings', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${openAiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'text-embedding-3-small',
              input: question,
            }),
          });
          embedding = embeddingResult.data[0].embedding;
        }

        step = 'supabase_rpc';
        const matched = await fetchJson(`${supabaseUrl}/rest/v1/rpc/match_jarvis_rag_chunks`, {
          method: 'POST',
          headers: supabaseHeaders(serviceKey),
          body: JSON.stringify({
            query_embedding: embedding,
            match_count: 8,
          }),
        });
        if (Array.isArray(matched)) {
          const maxSim = matched.reduce((acc, c) => (typeof c.similarity === 'number' && c.similarity > acc ? c.similarity : acc), 0);
          chunks = matched.filter((c) => typeof c.similarity !== 'number' || c.similarity >= 0.35);
          ragStatus = {
            status: chunks.length > 0 ? 'ok' : 'below_threshold',
            matched: matched.length,
            kept: chunks.length,
            maxSimilarity: Number(maxSim.toFixed(3)),
          };
        } else {
          ragStatus = { status: 'empty', reason: 'non_array_response' };
        }
      } catch (ragError) {
        ragStatus = {
          status: 'skipped',
          step,
          http: ragError.status || null,
        };
        console.warn(`SEIRA RAG lookup skipped [${step}]:`, ragError.message);
      }
    }

    const ragContext = chunks
      .map((chunk, index) => `[${index + 1}] ${chunk.section} — ${chunk.title}\n${chunk.content}`)
      .join('\n\n');

    const conceptsInfo = getRelevantConceptsContext(question);
    const maxTokens = conceptsInfo.isList ? 2600 : 700;

    const systemParts = [SYSTEM_PROMPT];
    if (ragContext) {
      systemParts.push(`Retrieved event knowledge base context (use ONLY if relevant to the user's question; cite [1], [2] when used):\n${ragContext}`);
    }
    if (conceptsInfo.text) {
      systemParts.push(conceptsInfo.text);
    }
    const systemText = systemParts.join('\n\n');

    const messagesPayload = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...(ragContext
        ? [
            {
              role: 'system',
              content: `Retrieved event knowledge base context (use ONLY if relevant to the user's question; cite [1], [2] when used):\n${ragContext}`,
            },
          ]
        : []),
      ...(conceptsInfo.text ? [{ role: 'system', content: conceptsInfo.text }] : []),
      ...history,
      { role: 'user', content: question },
    ];

    // Priority chain: 1) Hosted Seira-V4 -> 2) Groq (auto-discovers active model) -> 3) Gemini Flash -> 4) OpenAI
    const errors = [];
    let result = null;

    if (seiraLlmUrl && !result) {
      try {
        const answer = await callOpenAiCompatible({
          url: seiraLlmUrl,
          apiKey: seiraLlmApiKey || undefined,
          model: seiraLlmModel,
          messagesPayload,
          maxTokens,
        });
        result = { answer, provider: `seira:${seiraLlmModel}` };
      } catch (err) {
        errors.push(`seira: ${err.message}`);
        console.warn('SEIRA hosted LLM skipped:', err.message);
      }
    }

    if (groqKey && !result) {
      try {
        result = await callGroqChat({ groqKey, messagesPayload, maxTokens });
      } catch (err) {
        errors.push(`groq: ${err.message}`);
        console.warn('SEIRA Groq LLM skipped:', err.message);
      }
    }

    if (geminiKey && !result) {
      try {
        result = await callGeminiChat({ geminiKey, systemText, history, question, maxTokens });
      } catch (err) {
        errors.push(`gemini: ${err.message}`);
        console.warn('SEIRA Gemini LLM skipped:', err.message);
      }
    }

    if (openAiKey && !result) {
      try {
        const answer = await callOpenAiCompatible({
          url: 'https://api.openai.com/v1/chat/completions',
          apiKey: openAiKey,
          model: 'gpt-4o-mini',
          messagesPayload,
          maxTokens,
        });
        result = { answer, provider: 'openai:gpt-4o-mini' };
      } catch (err) {
        errors.push(`openai: ${err.message}`);
        console.warn('SEIRA OpenAI LLM skipped:', err.message);
      }
    }

    if (!result) {
      throw new Error(errors.join(' | ') || 'All LLM providers failed');
    }

    const citations = chunks.map((chunk) => ({
      source: chunk.source,
      section: chunk.section,
      title: chunk.title,
      start_line: chunk.start_line,
      end_line: chunk.end_line,
      similarity: chunk.similarity,
    }));

    return res.status(200).json({
      answer: result.answer,
      citations,
      model: result.provider,
      rag: ragStatus,
      conceptsInjected: Boolean(conceptsInfo.text),
    });
  } catch (error) {
    console.error('SEIRA API error:', error.message);
    return res.status(500).json({ error: 'SEIRA request failed. Check server logs.' });
  }
}
