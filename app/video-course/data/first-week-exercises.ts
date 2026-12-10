import type { ExerciseSection } from '@/app/video-course/types';

export const ALPHABET_EXERCISES: ExerciseSection[] = [
  {
    id: 'alpha-sounds',
    title: 'Quick Check: Tricky German Sounds',
    instructions: 'Pick the right pronunciation rule for each letter or pair.',
    items: [
      {
        type: 'choice',
        prompt: 'How do you pronounce "ei" in "Wein" (wine)?',
        options: ['like "eye" (vine)', 'like "ee" (veen)', 'like "ay" (vane)'],
        answer: 'like "eye" (vine)',
        note: 'Rule: pronounce the SECOND vowel — ei = "eye", ie = "ee".',
      },
      {
        type: 'choice',
        prompt: 'How does "W" sound in "Wasser"?',
        options: ['like English V ("Vasser")', 'like English W ("Wasser")', 'like English F ("Fasser")'],
        answer: 'like English V ("Vasser")',
        note: 'W = English V; V usually sounds like F (vier = "feer").',
      },
      {
        type: 'choice',
        prompt: 'How does "Z" sound in "zwei" and "zehn"?',
        options: ['sharp "ts" (tsvei)', 'soft English Z (zvei)', 'like "sh" (shvei)'],
        answer: 'sharp "ts" (tsvei)',
        note: 'German Z is always a sharp "ts", like in "cats".',
      },
      {
        type: 'choice',
        prompt: 'What sound does "ß" (Eszett) make in "heißen"?',
        options: ['sharp "ss"', 'like "b"', 'like "z"'],
        answer: 'sharp "ss"',
        note: 'ß is always a sharp "ss" after a long vowel.',
      },
      {
        type: 'choice',
        prompt: 'How does "st" sound at the start of "Straße"?',
        options: ['"sht" (Shtrasse)', '"st" (Strasse)', '"ts" (Tsrasse)'],
        answer: '"sht" (Shtrasse)',
        note: 'sp and st at the beginning of a word sound like "shp" and "sht".',
      },
    ],
  },
  {
    id: 'alpha-match',
    title: 'Match the Letter Pair to Its Sound',
    instructions: 'Pair each German spelling with its English sound cue.',
    items: [
      {
        type: 'match',
        prompt: 'Match each German sound',
        pairs: [
          ['ie (Wien)', '"ee" sound'],
          ['eu (Euro)', '"oy" sound'],
          ['sch (Schule)', '"sh" sound'],
          ['V (vier)', '"f" sound'],
        ],
      },
    ],
  },
];

export const NUMBERS_EXERCISES: ExerciseSection[] = [
  {
    id: 'num-check',
    title: 'Quick Check: Counting & the Reverse Rule',
    instructions: 'Choose the right German number — watch out for 15 vs. 50 and the reverse rule!',
    items: [
      {
        type: 'choice',
        prompt: 'What is 15 in German?',
        options: ['fünfzehn', 'fünfzig', 'fünfundzehn'],
        answer: 'fünfzehn',
        note: '-zehn = teens (13–19), -zig = tens (20–90).',
      },
      {
        type: 'choice',
        prompt: 'What is 50 in German?',
        options: ['fünfzig', 'fünfzehn', 'fünfhundert'],
        answer: 'fünfzig',
      },
      {
        type: 'choice',
        prompt: 'How do you say 21 using the German reverse rule?',
        options: ['einundzwanzig', 'zwanzigundeins', 'einszwanzig'],
        answer: 'einundzwanzig',
        note: 'Ones + und + tens: ein-und-zwanzig ("one-and-twenty").',
      },
      {
        type: 'choice',
        prompt: 'Which number is "vierunddreißig"?',
        options: ['34', '43', '44'],
        answer: '34',
        note: 'vier (4) + und + dreißig (30) = 34.',
      },
      {
        type: 'gap',
        before: '12 =',
        after: '(write the German word)',
        answer: ['zwölf', 'zwoelf'],
        hint: 'starts with z',
      },
      {
        type: 'gap',
        before: '100 =',
        after: '(write the German word)',
        answer: ['hundert', 'einhundert'],
        hint: 'h...',
      },
    ],
  },
];

export const PHRASES_EXERCISES: ExerciseSection[] = [
  {
    id: 'phrases-situations',
    title: 'What Do You Say?',
    instructions: 'Pick the natural German phrase for each everyday situation.',
    items: [
      {
        type: 'choice',
        prompt: 'You want to order a coffee politely at a café:',
        options: ['Ich möchte einen Kaffee, bitte.', 'Wo ist der Bahnhof?', 'Auf Wiedersehen!'],
        answer: 'Ich möchte einen Kaffee, bitte.',
      },
      {
        type: 'choice',
        prompt: 'Someone spoke too fast and you didn\'t understand:',
        options: ['Ich verstehe nicht. Bitte sprechen Sie langsamer.', 'Die Rechnung, bitte.', 'Mir geht es gut, danke!'],
        answer: 'Ich verstehe nicht. Bitte sprechen Sie langsamer.',
      },
      {
        type: 'choice',
        prompt: 'You want to ask for the bill at a restaurant:',
        options: ['Die Rechnung, bitte.', 'Wie heißt du?', 'Kein Problem.'],
        answer: 'Die Rechnung, bitte.',
      },
      {
        type: 'choice',
        prompt: 'You want to ask how much something costs:',
        options: ['Wie viel kostet das?', 'Woher kommst du?', 'Ich habe eine Frage.'],
        answer: 'Wie viel kostet das?',
      },
    ],
  },
  {
    id: 'phrases-match',
    title: 'Match the Survival Phrases',
    instructions: 'Connect each German phrase with its English meaning.',
    items: [
      {
        type: 'match',
        prompt: 'Match German to English',
        pairs: [
          ['Ich heiße …', 'My name is …'],
          ['Entschuldigung!', 'Excuse me! / Sorry!'],
          ['Wo ist der Bahnhof?', 'Where is the train station?'],
          ['Bis morgen!', 'See you tomorrow!'],
        ],
      },
    ],
  },
];

export const BASICS_EXERCISES: ExerciseSection[] = [
  {
    id: 'basics-articles',
    title: '1. Sort Nouns into der, die, das',
    instructions: 'Drag or tap each noun into its grammatical gender bucket.',
    items: [
      {
        type: 'sort',
        prompt: 'Sort these core A1 nouns by article',
        buckets: [
          { id: 'der', label: 'der (masculine)' },
          { id: 'die', label: 'die (feminine)' },
          { id: 'das', label: 'das (neuter)' },
        ],
        cards: [
          { text: 'Kaffee', bucket: 'der' },
          { text: 'Bahnhof', bucket: 'der' },
          { text: 'Familie', bucket: 'die' },
          { text: 'Rechnung', bucket: 'die' },
          { text: 'Wasser', bucket: 'das' },
          { text: 'Buch', bucket: 'das' },
        ],
      },
    ],
  },
  {
    id: 'basics-order',
    title: '2. Build Real German Sentences',
    instructions: 'Tap the words in the right order. Remember: the verb goes in position 2!',
    items: [
      {
        type: 'order',
        en: 'I am learning German today.',
        tokens: ['Deutsch', 'heute', 'Ich', 'lerne'],
        answer: 'Ich lerne heute Deutsch',
      },
      {
        type: 'order',
        en: 'I would like a coffee with milk.',
        tokens: ['Kaffee', 'Ich', 'mit', 'einen', 'möchte', 'Milch'],
        answer: 'Ich möchte einen Kaffee mit Milch',
      },
      {
        type: 'order',
        en: 'Where is the train station?',
        tokens: ['Bahnhof', 'der', 'ist', 'Wo'],
        answer: 'Wo ist der Bahnhof',
      },
    ],
  },
  {
    id: 'basics-gaps',
    title: '3. Complete the Sentences',
    instructions: 'Fill in the missing A1 word.',
    items: [
      {
        type: 'gap',
        before: 'Hallo! Ich',
        after: 'aus Indien.',
        answer: 'komme',
        hint: 'come (kommen)',
      },
      {
        type: 'gap',
        before: 'Ich',
        after: 'ein bisschen Deutsch.',
        answer: 'spreche',
        hint: 'speak (sprechen)',
      },
      {
        type: 'gap',
        before: 'Der Kaffee ist heiß, aber das Wasser ist',
        after: '.',
        answer: 'kalt',
        hint: 'cold',
      },
    ],
  },
];
