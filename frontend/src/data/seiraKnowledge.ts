export interface LocalCitation {
  source: string;
  section: string;
  title: string;
  start_line: number;
  end_line: number;
}

interface KnowledgeEntry {
  keywords: string[];
  answer: string;
  variants?: string[];
  citations: LocalCitation[];
}

const SOURCE = 'unified_knowledge_base.txt';

// Track last reply per bucket so SEIRA never repeats the exact same canned line twice in a row.
const lastVariantIdx = new Map<string, number>();

function pickReply(key: string, entry: KnowledgeEntry): string {
  const options = entry.variants && entry.variants.length > 0 ? entry.variants : [entry.answer];
  if (options.length === 1) return options[0];
  const prev = lastVariantIdx.get(key) ?? -1;
  const next = (prev + 1) % options.length;
  lastVariantIdx.set(key, next);
  return options[next];
}

const FRIENDLY_CHAT_ENTRIES: KnowledgeEntry[] = [
  {
    keywords: ['how are you', 'how about you', 'how r u', 'hru', 'how do you do', 'how is it going', 'whats up', "what's up", 'sup'],
    answer: "I'm doing great, thank you for asking! How are you doing today?",
    variants: [
      "I'm doing great, thank you for asking! How's your day going?",
      "All good here and happy to chat with you! How are you doing?",
      "Doing awesome today, thanks for asking! What's on your mind?",
    ],
    citations: [],
  },
  {
    keywords: ['sarah', 'seira', 'your name', 'call you'],
    answer: "It's SEIRA! Nice to meet you — how are you doing today?",
    variants: [
      "Haha, close — it's SEIRA! Lovely chatting with you. How are you doing?",
      "I'm SEIRA, your friendly AI assistant. Really nice to meet you — what can I help you with?",
    ],
    citations: [],
  },
  {
    keywords: ['good morning', 'morning'],
    answer: 'Good morning! Hope you have a wonderful day ahead. How can I help you?',
    variants: [
      'Good morning! Wishing you a bright, productive day. What shall we talk about?',
      'A very good morning to you! Ready when you are — how can I help?',
    ],
    citations: [],
  },
  {
    keywords: ['good afternoon', 'afternoon'],
    answer: 'Good afternoon! Great to talk to you. How is your day going?',
    citations: [],
  },
  {
    keywords: ['good evening', 'evening'],
    answer: 'Good evening! Nice to meet you. How can I help you tonight?',
    citations: [],
  },
  {
    keywords: ['good night', 'night', 'sleep'],
    answer: 'Good night! Take good rest and see you tomorrow.',
    citations: [],
  },
  {
    keywords: ['hi', 'hello', 'hey', 'hii', 'hlo', 'yo'],
    answer: 'Hello! Nice to meet you. How can I assist you today?',
    variants: [
      'Hey there! Welcome — how are you doing today?',
      'Hi! Good to hear from you. What would you like to chat about?',
    ],
    citations: [],
  },
  {
    keywords: ['thank you', 'thanks', 'tq', 'thx', 'appreciate'],
    answer: "You're very welcome! Let me know anytime you need anything.",
    variants: [
      'Anytime! Always happy to help you.',
      "My pleasure! Feel free to ask if anything else comes up.",
    ],
    citations: [],
  },
  {
    keywords: ['bye', 'goodbye', 'see you', 'cya', 'later'],
    answer: 'Bye! It was lovely chatting with you. Have a great day!',
    variants: [
      'See you soon! Take care and reach out anytime.',
    ],
    citations: [],
  },
  {
    keywords: ['nice to meet', 'pleasure', 'friend', 'friends'],
    answer: 'Nice to meet you too! I love making new friends — tell me a bit about what interests you.',
    citations: [],
  },
  {
    keywords: ['fine', 'i am good', "i'm good", 'doing good', 'doing great', 'great', 'awesome', 'happy', 'super', 'cool'],
    answer: "That's great to hear! What would you like to talk about or explore today?",
    variants: [
      'Glad to hear that! Anything interesting you are working on today?',
      'Awesome! I am right here whenever you want to chat or learn something new.',
    ],
    citations: [],
  },
  {
    keywords: ['nervous', 'scared', 'worried', 'confused', 'stuck', 'hard', 'difficult', 'stress', 'tired'],
    answer: "Hey, don't worry at all — everyone feels that way at the start! Take one small step at a time, and I'm right here to help you through it.",
    variants: [
      "It's completely okay to feel that way. Take a breath, tell me what's bothering you, and we'll sort it out together.",
    ],
    citations: [],
  },
  {
    keywords: ['joke', 'funny', 'laugh', 'bored'],
    answer: 'Why did the robot go on a diet? Because it had too many bytes! Want to hear another or talk about something cool?',
    variants: [
      'Why was the AI always calm? Because it had great neural balance! How are you feeling now?',
    ],
    citations: [],
  },
  {
    keywords: ['who are you', 'about you', 'what are you'],
    answer: "I'm SEIRA — your friendly AI assistant here to chat with you, answer questions, and help with Tech Elite Indian Award 2027 whenever you need!",
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 1: SYSTEM IDENTITY & ROLE INSTRUCTIONS]',
        title: 'SEIRA Identity',
        start_line: 7,
        end_line: 10,
      },
    ],
  },
];

const KNOWLEDGE_ENTRIES: KnowledgeEntry[] = [
  {
    keywords: ['event', 'overview', 'award', 'tech elite', 'league', 'portal', 'website', 'register', 'registration link', 'saieliteindia'],
    answer:
      'Tech Elite Indian Award 2027 is a Robotic & AI League by Sai Elite India and SEIRA, starting 26 December 2026 in Chennai with finals on 27 June 2027. The fee is ₹500 non-refundable, with up to ₹50,00,000 in prizes across 120 winners. Full details are at www.saieliteindia.com/info.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Official Event Overview',
        start_line: 21,
        end_line: 40,
      },
    ],
  },
  {
    keywords: ['registration fee', 'entry fee', 'fee', 'fees', 'cost', 'refund', 'refundable', 'pay', 'payment', '500', 'non-refundable'],
    answer: 'The registration fee is ₹500 and it is strictly non-refundable. Full rules are at www.saieliteindia.com/info.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Registration Fee & Mandatory Disclaimers',
        start_line: 29,
        end_line: 45,
      },
    ],
  },
  {
    keywords: ['date', 'when', 'start', 'final', 'finals', 'ceremony', 'schedule', 'deadline', '2026', '2027'],
    answer: 'The event starts on 26 December 2026 in Chennai, and the Finals are on 27 June 2027.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Event Dates',
        start_line: 27,
        end_line: 28,
      },
    ],
  },
  {
    keywords: [
      'prize',
      'prizes',
      'winning amount',
      'win amount',
      'prize amount',
      'prize money',
      'prize pool',
      'winning',
      'scholarship',
      'scholarships',
      'cash prize',
      'cash',
      'rank',
      'ranks',
      'winner',
      'winners',
      'reward',
      'trophy',
      'award tier',
      '50 lakh',
      '120',
      'first prize',
      'top prize',
    ],
    answer:
      'There are 120 winners with a total prize pool worth up to ₹50,00,000: Ranks 1 to 15 get ₹1,50,000 Flagship Course Scholarship + trophy + confirmed sponsor cash prize, Ranks 16 to 40 get ₹25,000 Advanced Course Scholarship + merit certificate + cash prize, and Ranks 41 to 120 get ₹6,250 Foundation Course Scholarship + certificate + cash prize.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Prize Tiers (120 Ranked Award Recipients)',
        start_line: 30,
        end_line: 35,
      },
    ],
  },
  {
    keywords: ['stage 2', 'stage2', '4-hour', '4 hour', '240', 'challenge', 'track', 'tracks', 'judged round', 'coaching'],
    answer:
      'Stage 2 is a 4-hour live industrial team challenge worth 40% across 5 tracks. During official judged Stage 2 rounds, I cannot give coaching, hints, or answers — everything is video-recorded for fair evaluation.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Selection & Scoring Framework',
        start_line: 37,
        end_line: 45,
      },
    ],
  },
  {
    keywords: ['stage 1', 'stage1', 'stage 3', 'stage3', 'judging', 'judge', 'fair', 'score', 'scoring', 'weight', 'recorded', 'video', 'evaluation', 'stages'],
    answer:
      'There are 3 video-recorded stages judged independently: Stage 1 is 30% objective test, Stage 2 is 40% live team challenge, and Stage 3 is 30% prototype pitch.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Selection & Scoring Framework',
        start_line: 37,
        end_line: 45,
      },
    ],
  },
  {
    keywords: ['job', 'jobs', 'internship', 'internships', 'placement', 'placements', 'career', 'hire', 'guarantee', 'guaranteed'],
    answer: 'No, winning does not guarantee a job or placement. Sponsor-backed opportunities have separate selection criteria.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 4: QUICK FAQ RESPONSES]',
        title: 'Career Opportunities Disclaimer',
        start_line: 268,
        end_line: 269,
      },
    ],
  },
  {
    keywords: ['founder', 'leader', 'thangarajanand', 'sampath', 'where', 'location', 'address', 'chennai', 'office', 'hub', 'senneerkuppam', 'organizer'],
    answer: 'It is organized by Sai Elite India and SEIRA under Founder Thangarajanand Sampath, based at Senneerkuppam in Chennai, Tamil Nadu.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Organizer, Leadership & Location',
        start_line: 23,
        end_line: 26,
      },
    ],
  },
  {
    keywords: ['project', 'idea', 'ideas', 'blueprint', 'sih', 'hackathon', 'superpower', 'prototype', 'concept', 'concepts', 'precognition', 'recommended'],
    answer:
      'We have 34 Superpower-to-AI project blueprints! Concept 09, Precognition for predictive motor maintenance, is our top recommendation using MPU6050, DS18B20, ESP32, and Isolation Forest.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 3: THE 34 SUPERPOWER-TO-AI CONCEPTS]',
        title: 'SIH Hackathon Project Blueprints',
        start_line: 49,
        end_line: 254,
      },
    ],
  },
];

const TANGLISH_KEYWORDS = [
  'tanglish',
  'tamil',
  'evlo',
  'irukka',
  'iruku',
  'eppo',
  'epdi',
  'enna',
  'sollu',
  'sollunga',
  'vanakkam',
  'nanba',
  'machan',
  'thambi',
  'kedaikkuma',
  'venum',
  'panna',
  'pannanum',
  'enga',
  'nadakkum',
  'eppadi',
  'nalla',
  'nandri',
];

const TANGLISH_ENTRIES: KnowledgeEntry[] = [
  {
    keywords: ['vanakkam', 'eppadi', 'epdi', 'nalla', 'tanglish', 'tamil', 'speak'],
    answer: 'Vanakkam! Naan romba nalla irukken, neenga eppadi irukkinga? Tanglish-layum English-layum sandhoshamaa pesalam!',
    variants: [
      'Vanakkam! Ungaloda pesurathu romba sandhosham. Sollunga, enna help venum?',
      'Aama, naan Tanglish-layum pesuven! Neenga eppadi irukkinga?',
    ],
    citations: [],
  },
  {
    keywords: ['nandri', 'thanks', 'thank'],
    answer: 'Nandri! Eppo venumnaalum kelunga, naan ingaye irukken.',
    citations: [],
  },
  {
    keywords: ['job', 'placement', 'internship', 'kedaikkuma', 'guaranteed', 'sure'],
    answer: 'Illa bro, winning-ku guaranteed job or placement illa. Sponsor companies thani selection process follow pannuvanga.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 4: QUICK FAQ RESPONSES]',
        title: 'Career Opportunities Disclaimer',
        start_line: 268,
        end_line: 269,
      },
    ],
  },
  {
    keywords: ['fee', 'evlo', 'refund', '500', 'kaasu'],
    answer: 'Registration fee ₹500 thaan, aana strictly non-refundable. Full details www.saieliteindia.com/info-la irukku.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Registration Fee',
        start_line: 29,
        end_line: 45,
      },
    ],
  },
  {
    keywords: ['date', 'eppo', 'start', 'final', 'finals', 'nadakkum'],
    answer: 'Event 26 December 2026-la Chennai-la start aaguthu, Finals 27 June 2027-la nadakkum.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Event Dates',
        start_line: 27,
        end_line: 28,
      },
    ],
  },
  {
    keywords: ['prize', 'prizes', 'winning', 'winning amount', 'amount', 'scholarship', 'rank', 'winner', 'cash', 'first prize'],
    answer: '120 winners-ku up to ₹50,00,000 prize pool: Ranks 1–15 ₹1,50,000, Ranks 16–40 ₹25,000, Ranks 41–120 ₹6,250 (plus trophy/certificate & confirmed sponsor cash prize).',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Prize Tiers',
        start_line: 30,
        end_line: 35,
      },
    ],
  },
  {
    keywords: ['stage 2', 'stage2', 'hint', 'help', 'judged', 'coaching', 'answer'],
    answer: 'Official judged Stage 2 round-la naan coaching, hints, allathu answers kudukka maaten. Training time-la eppo venumnaalum kelunga!',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Stage 2 Fairness Rule',
        start_line: 37,
        end_line: 45,
      },
    ],
  },
  {
    keywords: ['event', 'about', 'enna', 'sollu', 'sollunga', 'overview', 'details', 'award'],
    answer: 'Tech Elite Indian Award 2027 Chennai-la 26 Dec 2026 start aaguthu, Finals 27 Jun 2027. Fee ₹500 non-refundable, prizes up to ₹50,00,000. Portal: www.saieliteindia.com/info.',
    citations: [
      {
        source: SOURCE,
        section: '[SECTION 2: OFFICIAL EVENT OVERVIEW]',
        title: 'Official Event Overview',
        start_line: 21,
        end_line: 40,
      },
    ],
  },
];

function matchBest(normalized: string, pool: KnowledgeEntry[], poolKey: string) {
  let bestEntry: KnowledgeEntry | null = null;
  let bestScore = 0;
  let bestIdx = -1;

  pool.forEach((entry, idx) => {
    let score = 0;
    for (const kw of entry.keywords) {
      if (normalized.includes(kw)) {
        // Require word boundary for short English greetings like "hi" so "this" doesn't match "hi".
        if (kw.length <= 3 && !kw.includes(' ')) {
          const re = new RegExp(`\\b${kw}\\b`, 'i');
          if (!re.test(normalized)) continue;
        }
        score += kw.includes(' ') ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
      bestIdx = idx;
    }
  });

  if (!bestEntry) return null;
  const chosen = bestEntry as KnowledgeEntry;
  return {
    answer: pickReply(`${poolKey}-${bestIdx}`, chosen),
    citations: chosen.citations,
  };
}

export function answerFromLocalKnowledge(question: string): {
  answer: string;
  citations: LocalCitation[];
} {
  const normalized = question.toLowerCase().trim();
  const useTanglish = TANGLISH_KEYWORDS.some((kw) => normalized.includes(kw));

  // Prioritize natural friendly conversation first!
  const pools: Array<[KnowledgeEntry[], string]> = useTanglish
    ? [
        [TANGLISH_ENTRIES, 'ta'],
        [FRIENDLY_CHAT_ENTRIES, 'chat'],
        [KNOWLEDGE_ENTRIES, 'en'],
      ]
    : [
        [FRIENDLY_CHAT_ENTRIES, 'chat'],
        [KNOWLEDGE_ENTRIES, 'en'],
        [TANGLISH_ENTRIES, 'ta'],
      ];

  for (const [pool, key] of pools) {
    const match = matchBest(normalized, pool, key);
    if (match) return match;
  }

  const gentleOpeners = useTanglish
    ? [
        'Oh nice! Konjam clear-aa sollunga, naan udane help panren!',
        'Sollunga nanba, adhu pathi enna theriyanum?',
      ]
    : [
        "That's interesting! Could you tell me a little more so I can help properly?",
        "I'd love to chat about that! Tell me a bit more — or connect a free Groq key with the key icon above for open-ended AI chat.",
        "I'm listening! Ask me anything or share a bit more about what you mean.",
      ];

  const key = useTanglish ? 'fallback-ta' : 'fallback-en';
  const prev = lastVariantIdx.get(key) ?? -1;
  const next = (prev + 1) % gentleOpeners.length;
  lastVariantIdx.set(key, next);
  return { answer: gentleOpeners[next], citations: [] };
}
