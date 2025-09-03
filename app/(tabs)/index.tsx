import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import DraggableFlatList, { RenderItemParams } from 'react-native-draggable-flatlist';
import { loadParticipants, saveParticipants, type Participant } from '@/lib/participantsStorage';

export default function InitiativeScreen() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');

  const data = useMemo(() => participants, [participants]);

  // Load from storage on mount (web)
  useEffect(() => {
    const stored = loadParticipants();
    if (stored.length > 0) {
      setParticipants(stored);
    }
  }, []);

  const addParticipant = useCallback(() => {
    const name = nameInput.trim();
    if (!name) return;
    setParticipants((prev) => {
      const next = [{ id: Math.random().toString(36).slice(2), name }, ...prev];
      saveParticipants(next);
      return next;
    });
    setNameInput('');
    setModalOpen(false);
  }, [nameInput]);

  const renderItem = useCallback(
    ({ item, drag, isActive }: RenderItemParams<Participant>) => (
      <Pressable
        onLongPress={drag}
        onPressIn={(e) => {
          // Enable mouse drag on web/desktop via press-in + move
          drag();
        }}
        style={[styles.row, isActive && styles.rowActive]}
      >
        <View style={styles.handle}><Text style={styles.handleText}>≡</Text></View>
        <Text style={styles.name}>{item.name}</Text>
      </Pressable>
    ),
    []
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Initiative</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add participant"
          onPress={() => setModalOpen(true)}
          style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
        >
          <Text style={styles.icon}>+</Text>
        </Pressable>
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
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleText: { color: '#94A3B8', fontSize: 16 },
  name: { color: '#E5E7EB', fontSize: 16, flex: 1 },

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
});
