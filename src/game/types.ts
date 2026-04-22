export type CharacterClass = 'fighter' | 'wizard' | 'rogue' | 'cleric' | 'ranger' | 'paladin';

export type GameMode = 'solo' | 'multiplayer';

// Maps seat index → ElevenLabs agent ID
export type AgentRegistry = Record<number, string>;

export interface ChatEntry {
  id: string;
  seatIndex: number;   // -1 = DM
  speakerName: string;
  className?: CharacterClass;
  text: string;
  timestamp: number;
}

export type TurnState = 'idle' | 'human-input' | 'agent-thinking' | 'dm-narrating';

export interface ClassDef {
  id: CharacterClass;
  name: string;
  voice: string;
  ability: string;
  color: string;           // hsl var name (e.g. "var(--ember)")
  accentHex: string;       // for three.js
  weapon: string;
}

export const CLASSES: ClassDef[] = [
  { id: 'fighter',  name: 'Fighter',  voice: 'Speaks plain and iron-hard, each word a hammer stroke.',         ability: 'Second Wind — recover in the heat of battle.',      color: 'var(--ember)',     accentHex: '#c85a2a', weapon: 'battle axe' },
  { id: 'wizard',   name: 'Wizard',   voice: 'Measured, ancient, as if reading from a half-forgotten scroll.', ability: 'Fireball — a sphere of fire consumes all it touches.', color: 'var(--rune-cold)', accentHex: '#4aa3e0', weapon: 'arcane staff' },
  { id: 'rogue',    name: 'Rogue',    voice: 'Low, quick, always a half-smile hidden in it.',                   ability: 'Sneak Attack — strike from the shadow you already are.', color: 'var(--rune)',     accentHex: '#e8c03a', weapon: 'twin daggers' },
  { id: 'cleric',   name: 'Cleric',   voice: 'Soft, warm, the cadence of prayer.',                               ability: 'Healing Word — the light mends what the world breaks.', color: 'var(--candle)',   accentHex: '#f0c266', weapon: 'warhammer' },
  { id: 'ranger',   name: 'Ranger',   voice: 'Spare, observant, weather in the vowels.',                         ability: 'Hunter\'s Mark — the hunt ends only one way.',          color: 'var(--parchment)',accentHex: '#c8b48a', weapon: 'longbow' },
  { id: 'paladin',  name: 'Paladin',  voice: 'Solemn, resonant, each word an oath.',                             ability: 'Divine Smite — the blade carries the light of judgment.', color: '#d8d8e8',        accentHex: '#d8d8e8', weapon: 'greatsword' },
];

export const CLASS_BY_ID: Record<CharacterClass, ClassDef> =
  CLASSES.reduce((acc, c) => ((acc[c.id] = c), acc), {} as Record<CharacterClass, ClassDef>);

export interface Seat {
  index: number;           // 0..5
  claimed: boolean;
  className?: CharacterClass;
  charName?: string;
  isAgent?: boolean;       // true for AI-controlled seats
}

export interface SessionConfig {
  players: number;          // 2..6
  aiDM: boolean;
  code: string;             // 4-letter
  seats: Seat[];
  mySeat: number;           // which seat is "me" viewing
  gameMode: GameMode;
  agentRegistry: AgentRegistry;
  dmAgentId?: string;
}
