export type Faction = {
  id: string;
  name: string;
  color: string; // hex color like #22c55e
};

const STORAGE_KEY = 'initiative.factions';

const DEFAULTS: Faction[] = [
  { id: 'pc', name: 'PC', color: '#22c55e' }, // Bright Green
  { id: 'ally', name: 'Ally', color: '#86efac' }, // Light Green
  { id: 'npc', name: 'NPC', color: '#ef4444' }, // Bright Red
  { id: 'npc2', name: 'NPC 2', color: '#f87171' }, // Red
  { id: 'npc3', name: 'NPC 3', color: '#7f1d1d' }, // Dark Red
];

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

export function loadFactions(): Faction[] {
  if (!hasLocalStorage()) return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Faction[];
    if (!Array.isArray(parsed)) return DEFAULTS;
    const cleaned = parsed.filter((f): f is Faction => {
      return (
        !!f &&
        typeof f.id === 'string' &&
        typeof f.name === 'string' &&
        typeof f.color === 'string' && /^#([0-9a-fA-F]{6})$/.test(f.color)
      );
    });
    // Ensure the PC faction always exists
    const hasPc = cleaned.some((f) => f.id === 'pc');
    const ensured = hasPc ? cleaned : [DEFAULTS[0], ...cleaned];
    return ensured.length > 0 ? ensured : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export function saveFactions(list: Faction[]): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}
