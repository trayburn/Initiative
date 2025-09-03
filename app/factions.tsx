import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SafeAreaView, StyleSheet, Text, TextInput, View, Pressable, FlatList, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Link, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Faction, loadFactions, saveFactions } from '@/lib/factionsStorage';

export default function FactionsScreen() {
  const nav = useNavigation();
  const [factions, setFactions] = useState<Faction[]>([]);

  useEffect(() => {
    setFactions(loadFactions());
  }, []);

  const addFaction = useCallback(() => {
    setFactions((prev) => {
      const next: Faction[] = [
        ...prev,
        {
          id: Math.random().toString(36).slice(2),
          name: `Faction ${prev.length + 1}`,
          color: '#7f1d1d',
        },
      ];
      saveFactions(next);
      return next;
    });
  }, []);

  const deleteFaction = useCallback((id: string) => {
    if (id === 'pc') {
      Alert.alert('Protected Faction', 'The PC faction cannot be deleted.');
      return;
    }
    setFactions((prev) => {
      const next = prev.filter((f) => f.id !== id);
      saveFactions(next);
      return next;
    });
  }, []);

  const updateFaction = useCallback((id: string, patch: Partial<Faction>) => {
    setFactions((prev) => {
      const next = prev.map((f) => (f.id === id ? { ...f, ...patch } : f));
      saveFactions(next);
      return next;
    });
  }, []);

  const renderItem = useCallback(({ item }: { item: Faction }) => {
    const onDelete = () => {
      if (item.id === 'pc') {
        Alert.alert('Protected Faction', 'The PC faction cannot be deleted.');
        return;
      }
      Alert.alert('Delete Faction', `Delete "${item.name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteFaction(item.id) },
      ]);
    };
    const validHex = /^#([0-9a-fA-F]{6})$/;

    return (
      <View style={styles.row}>
        <View style={[styles.swatch, { backgroundColor: item.color }]} />
        <TextInput
          value={item.name}
          onChangeText={(t) => updateFaction(item.id, { name: t })}
          placeholder="Name"
          placeholderTextColor="#9CA3AF"
          style={[styles.input, { flex: 1 }]}
        />
        <View style={{ alignItems: 'flex-end' }}>
          {Platform.OS === 'web' ? (
            // @ts-ignore - web-only native color input
            <input
              type="color"
              value={item.color}
              onChange={(e: any) => updateFaction(item.id, { color: String(e.target.value).toUpperCase() })}
              style={{ width: 48, height: 36, background: 'transparent', border: '1px solid #334155', borderRadius: 8, padding: 0, marginBottom: 8 }}
            />
          ) : null}
        </View>
        <Pressable
          accessibilityLabel="Delete faction"
          onPress={onDelete}
          disabled={item.id === 'pc'}
          style={[styles.iconBtn, item.id === 'pc' && { opacity: 0.4 }]}
        >
          <Ionicons name="trash" size={18} color="#ef4444" />
        </Pressable>
      </View>
    );
  }, [deleteFaction, updateFaction]);

  const keyExtractor = useCallback((f: Faction) => f.id, []);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Link href="/(tabs)" asChild>
            <Pressable style={styles.backBtn}>
              <Ionicons name="chevron-back" size={20} color="#E5E7EB" />
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          </Link>
          <Text style={styles.title}>Manage Factions</Text>
          <View style={{ width: 64 }} />
        </View>

        <View style={styles.content}>
          <FlatList
            data={factions}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            contentContainerStyle={{ padding: 16 }}
          />
        </View>

        <View style={styles.footer}>
          <Pressable style={styles.primaryBtn} onPress={addFaction}>
            <Ionicons name="add" size={16} color="#0b1222" />
            <Text style={styles.primaryBtnText}>Add Faction</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1222' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1f2937',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
  },
  backText: { color: '#E5E7EB' },
  title: { color: '#E5E7EB', fontSize: 18, fontWeight: '600' },
  content: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0e1628',
    borderWidth: 1,
    borderColor: '#1f2937',
    padding: 12,
    borderRadius: 10,
  },
  swatch: {
    width: 18,
    height: 18,
    borderRadius: 999,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  input: {
    backgroundColor: '#0b1222',
    borderWidth: 1,
    borderColor: '#334155',
    color: '#E5E7EB',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 8,
  },
  iconBtn: {
    marginLeft: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#1f2937',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#E5E7EB',
    paddingVertical: 12,
    borderRadius: 8,
  },
  primaryBtnText: { color: '#0b1222', fontWeight: '600' },

  // Color picker chips
  colorChip: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b1222',
  },
  colorChipActive: {
    borderColor: '#E5E7EB',
  },
  colorDot: {
    width: 18,
    height: 18,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#0b1222',
  },
});
