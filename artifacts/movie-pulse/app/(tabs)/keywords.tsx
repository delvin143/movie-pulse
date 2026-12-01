import React, { useState } from 'react';
import { Switch, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { usePulse } from '@/context/PulseContext';
import { Body, Button, Empty, F, PressScale, Screen, Segmented, Skeleton, confirm } from '@/components/ui';


export default function Keywords() {
  const c = useColors();
  const { data, loading, addKeyword, updateKeyword, removeKeyword } = usePulse();
  const [term, setTerm] = useState('');
  const [prio, setPrio] = useState<'1' | '2' | '3'>('2');
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const list = [...(data?.keywords ?? [])].sort((a, b) => b.priority - a.priority || a.term.localeCompare(b.term));
  const dupe = !!term.trim() && list.some((k) => k.term.toLowerCase() === term.trim().toLowerCase());

  return (
    <Screen eyebrow="Seeds" title="Keywords">
      <Body muted style={{ marginBottom: 14 }}>Seed phrases you explore in Google Trends. Priority orders this list and the seed picker on import; it never changes imported ranks.</Body>
      <View style={{ backgroundColor: c.card, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 14, gap: 10 }}>
        <TextInput value={term} onChangeText={setTerm} placeholder="e.g. hindi dubbed movie" placeholderTextColor={c.mutedForeground} style={{ fontFamily: F.r, fontSize: 15, color: c.foreground, backgroundColor: c.muted, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11 }} />
        <Segmented options={[{ value: '1', label: 'Low' }, { value: '2', label: 'Normal' }, { value: '3', label: 'High' }]} value={prio} onChange={setPrio} />
        {dupe ? <Text style={{ fontFamily: F.r, fontSize: 12, color: c.warning }}>Already in your list.</Text> : null}
        <Button label="Add keyword" icon="plus" disabled={!term.trim() || dupe} onPress={() => { addKeyword(term, Number(prio)); setTerm(''); }} />
      </View>

      <View style={{ height: 18 }} />
      {loading ? <Skeleton /> : list.length === 0 ? (
        <Empty icon="hash" title="No seeds" body="Add the phrases you search in Trends, like full movie or new movie." />
      ) : list.map((k) => (
        <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderColor: c.border, opacity: k.enabled ? 1 : 0.55 }}>
          <PressScale onPress={() => updateKeyword(k.id, { priority: k.priority >= 3 ? 1 : k.priority + 1 })} style={{ flexDirection: 'row', gap: 2 }}>
            {[1, 2, 3].map((n) => <View key={n} style={{ width: 4, height: 6 + n * 4, alignSelf: 'flex-end', borderRadius: 2, backgroundColor: n <= k.priority ? c.primary : c.border }} />)}
          </PressScale>
          {editing === k.id ? (
            <TextInput autoFocus value={editText} onChangeText={setEditText} onSubmitEditing={() => { if (editText.trim()) updateKeyword(k.id, { term: editText.trim() }); setEditing(null); }} style={{ flex: 1, fontFamily: F.m, fontSize: 15, color: c.foreground, borderBottomWidth: 1, borderColor: c.primary, paddingVertical: 4 }} />
          ) : (
            <Text style={{ flex: 1, fontFamily: F.m, fontSize: 15, color: c.foreground }}>{k.term}</Text>
          )}
          {editing === k.id ? (
            <PressScale onPress={() => { if (editText.trim()) updateKeyword(k.id, { term: editText.trim() }); setEditing(null); }} style={{ padding: 6 }}><Feather name="check" size={17} color={c.accent} /></PressScale>
          ) : (
            <PressScale onPress={() => { setEditing(k.id); setEditText(k.term); }} style={{ padding: 6 }}><Feather name="edit-2" size={15} color={c.mutedForeground} /></PressScale>
          )}
          <PressScale onPress={() => confirm('Delete keyword', `Remove "${k.term}"?`, () => removeKeyword(k.id))} style={{ padding: 6 }}><Feather name="trash-2" size={15} color={c.mutedForeground} /></PressScale>
          <Switch value={k.enabled} onValueChange={(v) => updateKeyword(k.id, { enabled: v })} trackColor={{ true: c.primary, false: c.border }} thumbColor={c.foreground} />
        </View>
      ))}
    </Screen>
  );
}
