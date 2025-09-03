import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Random from 'expo-random';
import { Modal, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View, Keyboard, ScrollView } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import DraggableFlatList, { RenderItemParams } from 'react-native-draggable-flatlist';
import { loadParticipants, saveParticipants, type Participant } from '@/lib/participantsStorage';
import { Ionicons } from '@expo/vector-icons';
import { loadFactions, type Faction } from '@/lib/factionsStorage';
import { useRouter, Link } from 'expo-router';

// Color helpers for contrast-aware text on faction backgrounds
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const m = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex);
  if (!m) return null;
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}

function getReadableTextColor(bgHex: string): string {
  const rgb = hexToRgb(bgHex);
  if (!rgb) return '#E5E7EB';
  // Relative luminance approximation on 0..1
  const lum = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  // If background is light, use dark text; else light text
  return lum > 0.6 ? '#0b1222' : '#E5E7EB';
}

function rgbaFromHexText(textHex: string, alpha: number): string {
  const rgb = hexToRgb(textHex);
  if (!rgb) return `rgba(229, 231, 235, ${alpha})`; // fallback from #E5E7EB
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

// Cryptographically-strong uniform integer in [min, max], using Web Crypto when available
function secureRandomInt(min: number, max: number): number {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (!(hi >= lo)) return lo;
  const range = hi - lo + 1;
  try {
    // Prefer expo-random when available (native + web)
    const maxUint = 0xffffffff;
    const buckets = Math.floor(maxUint / range) * range; // largest multiple of range <= maxUint
    while (true) {
      const bytes = Random.getRandomBytes(4);
      const dv = new DataView(bytes.buffer);
      const x = dv.getUint32(0, false); // big-endian unsigned 32-bit
      if (x < buckets) {
        return lo + (x % range);
      }
    }
  } catch {}
  try {
    // @ts-ignore: window may not exist in native runtime
    const cryptoObj = typeof window !== 'undefined' && (window.crypto || (window as any).msCrypto);
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      const maxUint = 0xffffffff;
      const buckets = Math.floor(maxUint / range) * range; // largest multiple of range <= maxUint
      let x = 0;
      const arr = new Uint32Array(1);
      do {
        cryptoObj.getRandomValues(arr);
        x = arr[0];
      } while (x >= buckets);
      return lo + (x % range);
    }
  } catch {
    // ignore
  }
  // Fallback (not crypto-strong)
  return lo + Math.floor(Math.random() * range);
}

export default function InitiativeScreen() {
  const router = useRouter();
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [factions, setFactions] = useState<Faction[]>([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [initiativeInput, setInitiativeInput] = useState(''); // stores Initiative Modifier when adding
  const [selectedFactionId, setSelectedFactionId] = useState<string | null>(null);
  const [menuForId, setMenuForId] = useState<string | null>(null);
  const [appMenuOpen, setAppMenuOpen] = useState(false);
  const [confirmDeleteAllOpen, setConfirmDeleteAllOpen] = useState(false);
  const [isEditOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editInitiative, setEditInitiative] = useState('');
  const [editFactionId, setEditFactionId] = useState<string | null>(null);
  const [rollOpen, setRollOpen] = useState(false);
  const [rollInputs, setRollInputs] = useState<Record<string, string>>({});
  const rollRefs = useRef<Array<TextInput | null>>([]);
  const [rollIndex, setRollIndex] = useState(0);
  const rollInputRef = useRef<TextInput | null>(null);
  const [rollFocusIndex, setRollFocusIndex] = useState(0);

  // Derived: list of PCs and current PC record
  const pcList = useMemo(() => participants.filter((p) => p.factionId === 'pc'), [participants]);
  const currentPc = pcList[rollIndex];

  const data = useMemo(() => participants, [participants]);

  // Note: we rely on autoFocus + user tap on iOS number pad; no extra focus hacks.

  // Load from storage on mount (web)
  useEffect(() => {
    const stored = loadParticipants();
    if (stored.length > 0) {
      setParticipants(stored);
    }
    setFactions(loadFactions());
  }, []);

  const addParticipant = useCallback(() => {
    const name = nameInput.trim();
    if (!name) return;
    const parsed = parseInt(initiativeInput.trim(), 10);
    const hasValue = Number.isFinite(parsed);
    setParticipants((prev) => {
      const next = [
        {
          id: Math.random().toString(36).slice(2),
          name,
          initiativeModifier: hasValue ? parsed : undefined,
          factionId: selectedFactionId ?? undefined,
        },
        ...prev,
      ];
      saveParticipants(next);
      return next;
    });
    setNameInput('');
    setInitiativeInput('');
    setSelectedFactionId(null);
    setModalOpen(false);
  }, [nameInput, initiativeInput, selectedFactionId]);

  const openEditParticipant = useCallback((id: string) => {
    const p = participants.find((x) => x.id === id);
    if (!p) return;
    setEditId(id);
    setEditName(p.name);
    setEditInitiative(p.initiativeModifier != null ? String(p.initiativeModifier) : '');
    setEditFactionId(p.factionId ?? null);
    setMenuForId(null);
    setEditOpen(true);
  }, [participants]);

  const saveEditParticipant = useCallback(() => {
    if (!editId) return;
    const name = editName.trim();
    if (!name) return;
    const parsed = parseInt(editInitiative.trim(), 10);
    const hasValue = Number.isFinite(parsed);
    setParticipants((prev) => {
      const next = prev.map((p) =>
        p.id === editId
          ? { ...p, name, initiativeModifier: hasValue ? parsed : undefined, factionId: editFactionId ?? undefined }
          : p
      );
      saveParticipants(next);
      return next;
    });
    setEditOpen(false);
    setEditId(null);
  }, [editId, editName, editInitiative, editFactionId]);

  const deleteById = useCallback((id: string) => {
    setParticipants((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveParticipants(next);
      return next;
    });
    if (menuForId === id) setMenuForId(null);
  }, [menuForId]);

  const openRollDialog = useCallback(() => {
    // Only prompt for PCs; auto-roll others
    const pcs = participants.filter((p) => p.factionId === 'pc');
    if (pcs.length === 0) {
      // No PCs to prompt for: apply auto-rolls immediately
      const next = participants.map((p) => {
        const mod = p.initiativeModifier ?? 0;
        // Use cryptographically strong d20 when possible
        const roll = secureRandomInt(1, 20);
        return { ...p, initiative: roll + mod } as Participant;
      });
      next.sort((a, b) => {
        if ((b.initiative ?? 0) !== (a.initiative ?? 0)) return (b.initiative ?? 0) - (a.initiative ?? 0);
        const am = a.initiativeModifier ?? 0;
        const bm = b.initiativeModifier ?? 0;
        return bm - am;
      });
      setParticipants(next);
      saveParticipants(next);
      setAppMenuOpen(false);
      return;
    }
    const seed: Record<string, string> = {};
    for (const p of pcs) {
      seed[p.id] = '1';
    }
    setRollInputs(seed);
    setRollFocusIndex(0);
    setRollIndex(0);
    setRollOpen(true);
  }, [participants]);

  const submitRollInitiative = useCallback(() => {
    const pcIds = new Set(participants.filter((p) => p.factionId === 'pc').map((p) => p.id));
    const next = participants.map((p) => {
      const mod = p.initiativeModifier ?? 0;
      if (pcIds.has(p.id)) {
        const rollVal = parseInt((rollInputs[p.id] ?? '').trim(), 10);
        const roll = Number.isFinite(rollVal) ? rollVal : 1; // PCs: allow any integer value
        return { ...p, initiative: roll } as Participant; // PCs: do NOT add modifier
      } else {
        const roll = secureRandomInt(1, 20); // Non-PCs: true d20
        return { ...p, initiative: roll + mod } as Participant;
      }
    });
    next.sort((a, b) => {
      if ((b.initiative ?? 0) !== (a.initiative ?? 0)) return (b.initiative ?? 0) - (a.initiative ?? 0);
      const am = a.initiativeModifier ?? 0;
      const bm = b.initiativeModifier ?? 0;
      return bm - am;
    });
    setParticipants(next);
    saveParticipants(next);
    // Dismiss keyboard and blur to avoid mobile viewport staying zoomed
    try { Keyboard.dismiss(); } catch {}
    rollRefs.current.forEach((r) => r?.blur?.());
    setRollOpen(false);
    setAppMenuOpen(false);
  }, [participants, rollInputs]);

  const deleteAll = useCallback(() => {
    setParticipants([]);
    saveParticipants([]);
    setConfirmDeleteAllOpen(false);
    setAppMenuOpen(false);
  }, []);

  const renderLeftAction = useCallback(() => (
    <View style={styles.leftAction}> 
      <Text style={styles.leftActionText}>Delete</Text>
    </View>
  ), []);

  const renderItem = useCallback(
    ({ item, drag, isActive }: RenderItemParams<Participant>) => {
      const faction = factions.find((f) => f.id === item.factionId);
      const rowBg = faction?.color ?? '#0e1628';
      const textColor = getReadableTextColor(rowBg);
      const badgeBg = rgbaFromHexText(textColor, 0.2);
      const badgeBorder = rgbaFromHexText(textColor, 0.35);
      return (
        <Swipeable
          renderLeftActions={renderLeftAction}
          onSwipeableOpen={(direction) => {
            if (direction === 'left') {
              deleteById(item.id);
            }
          }}
          overshootLeft={false}
        >
        <View style={[styles.row, isActive && styles.rowActive, { backgroundColor: rowBg }]}> 
          <Pressable
            accessibilityLabel="Drag handle"
            onLongPress={drag}
            onPressIn={drag}
            style={styles.handle}
          >
            <Ionicons name="reorder-three" size={18} color={textColor} />
          </Pressable>
          <View style={styles.nameWrap}>
            <Text style={[styles.name, { color: textColor }]}>{item.name}</Text>
            {typeof item.initiativeModifier === 'number' ? (
              <Text style={[styles.modBadge, { backgroundColor: badgeBg, borderColor: badgeBorder, color: textColor }]}>
                {item.initiativeModifier >= 0 ? `+${item.initiativeModifier}` : `${item.initiativeModifier}`}
              </Text>
            ) : null}
          </View>
          {typeof item.initiative === 'number' ? (
            <Text style={[styles.initiativeBadge, { backgroundColor: badgeBg, borderColor: badgeBorder, color: textColor }]}>
              {item.initiative}
            </Text>
          ) : (
            <View style={{ width: 1 }} />
          )}
          <Pressable
            accessibilityLabel="More actions"
            onPress={() => setMenuForId(item.id)}
            style={styles.moreBtn}
          >
            <Ionicons name="ellipsis-vertical" size={18} color={textColor} />
          </Pressable>
        </View>
      </Swipeable>
      );
    },
    [deleteById, renderLeftAction, factions]
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Initiative</Text>
        <View style={styles.headerRight}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Application actions"
            onPress={() => setAppMenuOpen(true)}
            style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color="#E5E7EB" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add participant"
            onPress={() => setModalOpen(true)}
            style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
          >
            <Ionicons name="add" size={22} color="#E5E7EB" />
          </Pressable>
        </View>
      </View>

      {data.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>No participants yet. Tap + to add one.</Text>
        </View>
      ) : (
        <DraggableFlatList<Participant>
          containerStyle={styles.list}
          data={data}
          keyExtractor={(item: Participant) => item.id}
          onDragEnd={({ data }) => {
            const next = data as Participant[];
            setParticipants(next);
            saveParticipants(next);
          }}
          renderItem={renderItem}
          activationDistance={6}
        />
      )}

      <Modal visible={isModalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add participant</Text>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              placeholder="Name"
              placeholderTextColor="#9CA3AF"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={addParticipant}
              style={styles.input}
            />
            <TextInput
              value={initiativeInput}
              onChangeText={setInitiativeInput}
              placeholder="Initiative Modifier (optional)"
              placeholderTextColor="#9CA3AF"
              keyboardType="number-pad"
              inputMode="numeric"
              returnKeyType="done"
              onSubmitEditing={addParticipant}
              style={[styles.input, { marginTop: 8 }]}
            />
            <Text style={{ color: '#9CA3AF', marginTop: 10, marginBottom: 4 }}>Faction (one):</Text>
            <ScrollView horizontal contentContainerStyle={{ gap: 8 }} showsHorizontalScrollIndicator={false}>
              {factions.map((f) => (
                <Pressable
                  key={f.id}
                  onPress={() => setSelectedFactionId(f.id)}
                  style={[styles.factionChip, selectedFactionId === f.id && { borderColor: '#E5E7EB' }]}
                >
                  <View style={[styles.factionSwatch, { backgroundColor: f.color }]} />
                  <Text style={styles.factionChipText}>{f.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable style={styles.secondaryBtn} onPress={() => setModalOpen(false)}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} onPress={addParticipant}>
                <Text style={styles.primaryBtnText}>Add</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Row action menu */}
      <Modal
        visible={menuForId !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuForId(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>Actions</Text>
            <Pressable style={styles.secondaryBtn} onPress={() => { if (menuForId) { openEditParticipant(menuForId); } }}>
              <Text style={styles.secondaryBtnText}>Edit Participant…</Text>
            </Pressable>
            <Pressable style={styles.menuItemDanger} onPress={() => menuForId && deleteById(menuForId)}>
              <Text style={styles.menuItemDangerText}>Delete</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => setMenuForId(null)}>
              <Text style={styles.secondaryBtnText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {/* Edit participant */}
      <Modal
        visible={isEditOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setEditOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit participant</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Name"
              placeholderTextColor="#9CA3AF"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={saveEditParticipant}
              style={styles.input}
            />
            <TextInput
              value={editInitiative}
              onChangeText={setEditInitiative}
              placeholder="Initiative Modifier (optional)"
              placeholderTextColor="#9CA3AF"
              keyboardType="number-pad"
              inputMode="numeric"
              returnKeyType="done"
              onSubmitEditing={saveEditParticipant}
              style={[styles.input, { marginTop: 8 }]}
            />
            <Text style={{ color: '#9CA3AF', marginTop: 10, marginBottom: 4 }}>Faction (one):</Text>
            <ScrollView horizontal contentContainerStyle={{ gap: 8 }} showsHorizontalScrollIndicator={false}>
              {factions.map((f) => (
                <Pressable
                  key={f.id}
                  onPress={() => setEditFactionId(f.id)}
                  style={[styles.factionChip, editFactionId === f.id && { borderColor: '#E5E7EB' }]}
                >
                  <View style={[styles.factionSwatch, { backgroundColor: f.color }]} />
                  <Text style={styles.factionChipText}>{f.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable style={styles.secondaryBtn} onPress={() => setEditOpen(false)}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} onPress={saveEditParticipant}>
                <Text style={styles.primaryBtnText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      {/* App actions menu */}
      <Modal
        visible={appMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAppMenuOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>App actions</Text>
            <Pressable style={styles.secondaryBtn} onPress={() => { setConfirmDeleteAllOpen(true); setAppMenuOpen(false); }}>
              <Text style={styles.secondaryBtnText}>Delete All…</Text>
            </Pressable>
            <Link href="/factions" asChild>
              <Pressable style={styles.secondaryBtn} onPress={() => setAppMenuOpen(false)}>
                <Text style={styles.secondaryBtnText}>Manage Factions…</Text>
              </Pressable>
            </Link>
            <Pressable style={styles.primaryBtn} onPress={() => { setAppMenuOpen(false); openRollDialog(); }}>
              <Text style={styles.primaryBtnText}>Roll for Initiative…</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => setAppMenuOpen(false)}>
              <Text style={styles.secondaryBtnText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Confirm delete all */}
      <Modal
        visible={confirmDeleteAllOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDeleteAllOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>Delete all participants?</Text>
            <Text style={{ color: '#9CA3AF', marginBottom: 8 }}>This cannot be undone.</Text>
            <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'flex-end' }}>
              <Pressable style={styles.secondaryBtn} onPress={() => setConfirmDeleteAllOpen(false)}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.menuItemDanger} onPress={deleteAll}>
                <Text style={styles.menuItemDangerText}>Delete All</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Roll for Initiative modal */}
      <Modal
        visible={rollOpen}
        transparent
        animationType="fade"
        onRequestClose={() => { try { Keyboard.dismiss(); } catch {}; setRollOpen(false); }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>
              {`Roll for Initiative (${pcList.length === 0 ? 0 : Math.min(rollIndex + 1, pcList.length)}/${pcList.length})`}
            </Text>
            {currentPc ? (
              <View style={{ gap: 10 }}>
                <Text style={{ color: '#9CA3AF' }}>
                  {(() => {
                    const p = currentPc;
                    const mod = p.initiativeModifier ?? 0;
                    const modTxt = mod ? ` (${mod > 0 ? '+' : ''}${mod})` : '';
                    return `${p.name}${modTxt}`;
                  })()}
                </Text>
                <TextInput
                  key={currentPc.id}
                  ref={(el) => { rollInputRef.current = el; }}
                  value={rollInputs[currentPc.id] ?? ''}
                  onChangeText={(t) => setRollInputs((prev) => ({ ...prev, [currentPc.id]: t }))}
                  placeholder="1"
                  placeholderTextColor="#6B7280"
                  keyboardType="number-pad"
                  inputMode="numeric"
                  returnKeyType={rollIndex === pcList.length - 1 ? 'done' : 'next'}
                  blurOnSubmit={rollIndex === pcList.length - 1}
                  onFocus={() => setRollFocusIndex(rollIndex)}
                  onLayout={() => { /* no-op */ }}
                  onSubmitEditing={() => {
                    if (rollIndex < pcList.length - 1) {
                      setRollIndex((i) => {
                        const ni = Math.min(pcList.length - 1, i + 1);
                        // rely on autoFocus when index changes
                        return ni;
                      });
                    } else {
                      submitRollInitiative();
                    }
                  }}
                  selectTextOnFocus
                  autoFocus
                  style={styles.input}
                />
            </View>
              ) : null}
            <View style={styles.modalActions}>
              <Pressable style={styles.secondaryBtn} onPress={() => { try { Keyboard.dismiss(); } catch {}; setRollOpen(false); }}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={() => {
                  if (rollIndex < pcList.length - 1) {
                    setRollIndex((i) => {
                      const ni = Math.min(pcList.length - 1, i + 1);
                      // rely on autoFocus when index changes
                      return ni;
                    });
                  } else {
                    submitRollInitiative();
                  }
                }}
              >
                <Text style={styles.primaryBtnText}>{rollIndex === pcList.length - 1 ? 'Apply' : 'Next'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1220' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#233043',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { color: '#E5E7EB', fontSize: 18, fontWeight: '600' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0a1020',
  },
  iconButtonPressed: { opacity: 0.8 },
  icon: { color: '#E5E7EB', fontSize: 22, lineHeight: 22 },

  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { color: '#9CA3AF' },

  list: { padding: 12 },
  row: {
    backgroundColor: '#0e1628',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#223149',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 14,
    marginVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowActive: { opacity: 0.85 },
  handle: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 0,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleText: { color: '#94A3B8', fontSize: 16 },
  nameWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#E5E7EB', fontSize: 16 },
  initiativeBadge: {
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
    color: '#E5E7EB',
    textAlign: 'center',
    overflow: 'hidden',
  },
  modBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#0a1020',
    borderWidth: 1,
    borderColor: '#334155',
    color: '#9CA3AF',
    marginRight: 6,
    textAlign: 'center',
  },

  factionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 999,
    backgroundColor: '#0b1222',
  },
  factionSwatch: {
    width: 12,
    height: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#0b1222',
  },
  factionChipText: { color: '#E5E7EB', fontSize: 14 },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#0b1220',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#233043',
    padding: 16,
  },
  modalTitle: { color: '#E5E7EB', fontSize: 16, marginBottom: 8, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#E5E7EB',
    backgroundColor: '#0a1020',
  },
  modalActions: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  secondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#0a1020',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryBtnText: { color: '#E5E7EB' },
  primaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#22c55e',
  },
  primaryBtnText: { color: '#052e16', fontWeight: '700' },

  // Swipe-to-delete left action
  leftAction: {
    flex: 1,
    backgroundColor: '#ef4444',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 10,
    marginVertical: 6,
    marginHorizontal: 12,
  },
  leftActionText: { color: '#fff', fontWeight: '700' },

  // Row more actions button
  moreBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  moreIcon: { color: '#E5E7EB', fontSize: 18, lineHeight: 18 },

  // Context menu modal styles
  menuCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#0b1220',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#233043',
    padding: 16,
    gap: 10,
  },
  menuTitle: { color: '#E5E7EB', fontSize: 16, fontWeight: '600' },
  menuItemDanger: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#7f1d1d',
    borderWidth: 1,
    borderColor: '#991b1b',
  },
  menuItemDangerText: { color: '#fecaca', fontWeight: '700' },
});
