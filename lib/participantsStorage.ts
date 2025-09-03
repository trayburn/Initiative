export type Participant = { id: string; name: string; initiative?: number; initiativeModifier?: number; factionId?: string };

const STORAGE_KEY = 'initiative.participants';

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

export function loadParticipants(): Participant[] {
  if (!hasLocalStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Participant[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p): p is Participant => {
      const base = !!p && typeof p.id === 'string' && typeof p.name === 'string';
      if (!base) return false;
      const okInitiative =
        p.initiative == null || (typeof p.initiative === 'number' && Number.isFinite(p.initiative));
      const okModifier =
        p.initiativeModifier == null || (typeof p.initiativeModifier === 'number' && Number.isFinite(p.initiativeModifier));
      const okFaction = p.factionId == null || typeof p.factionId === 'string';
      return okInitiative && okModifier && okFaction;
    });
  } catch {
    return [];
  }
}

export function saveParticipants(list: Participant[]): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function clearParticipants(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
