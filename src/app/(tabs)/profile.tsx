import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { activeNarrator } from '@/services/voices';
import { methodLabel } from '@/logic/contact';
import { useApp } from '@/store/app';
import { Button, Card, Field, Orb, Screen, Sheet, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

type Editor = null | 'basics' | 'person' | 'child' | 'lifestyle';

export default function Profile() {
  const a = useApp((s) => s.answers);
  const lifestyle = useApp((s) => s.lifestyle);
  const voice = useApp((s) => activeNarrator(s).name);
  const signedIn = useApp((s) => s.signedIn);
  const method = useApp((s) => s.signInMethod);
  const label = useApp((s) => s.accountLabel);
  const [editor, setEditor] = useState<Editor>(null);
  const [f1, setF1] = useState('');
  const [f2, setF2] = useState('');
  const [f3, setF3] = useState('');
  const open = (e: Editor, v1 = '', v2 = '', v3 = '') => { setF1(v1); setF2(v2); setF3(v3); setEditor(e); };
  const close = () => setEditor(null);
  const st = useApp.getState;

  const confirmRemove = (what: string, run: () => void) =>
    Alert.alert(`Remove ${what}?`, 'They will no longer appear in your memories.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: run }]);

  const save = () => {
    if (editor === 'basics') {
      const age = Number(f3);
      st().updateProfile({ name: f1.trim() || a.name, city: f2.trim() || a.city, age: age >= 13 && age <= 120 ? age : a.age });
    }
    if (editor === 'person') st().addPerson(f1, f2);
    if (editor === 'child') st().addChild(f1, Number(f2) || 0);
    if (editor === 'lifestyle') st().addLifestyle(f1);
    close();
  };
  const canSave = editor === 'child' ? !!f1.trim() && /^\d{1,2}$/.test(f2) : !!f1.trim();

  return (
    <Screen pad={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 120 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -18 }}>
          <Orb size={54} />
          <View style={{ flex: 1 }}>
            <Txt v="title" testID="profile-name" style={{ fontSize: 30 }}>{a.name ?? 'You'}</Txt>
            <Txt v="small">{signedIn ? methodLabel(method, label) : 'Not signed in'}</Txt>
          </View>
        </View>

        <Section title="Basics" action="Edit" testID="edit-basics" onAction={() => open('basics', a.name ?? '', a.city ?? '', a.age ? String(a.age) : '')}>
          <Line label="Name" value={a.name} />
          <Line label="Lives in" value={a.city} />
          <Line label="Age" value={a.age ? String(a.age) : undefined} />
          <Line label="Work" value={a.work} last />
        </Section>

        <Section title="My people" action="Add" testID="add-person" onAction={() => open('person')}>
          {a.people.length ? a.people.map((p, i) => (
            <Item key={p.id} title={p.name} sub={p.note || (p.partner ? 'Partner' : undefined)} last={i === a.people.length - 1} testID={`remove-person-${p.name}`} onRemove={() => confirmRemove(p.name, () => st().removePerson(p.id))} />
          )) : <Txt v="small">Add the people who belong in your future.</Txt>}
        </Section>

        <Section title="Kids" action="Add" testID="add-kid" onAction={() => open('child')}>
          {a.kids.length ? a.kids.map((k, i) => (
            <Item key={k.id} title={k.name} sub={`${k.age} ${k.age === 1 ? 'year' : 'years'} old`} last={i === a.kids.length - 1} testID={`remove-kid-${k.name}`} onRemove={() => confirmRemove(k.name, () => st().removeChild(k.id))} />
          )) : <Txt v="small">No children added.</Txt>}
        </Section>

        <Section title="Lifestyle" action="Add" testID="add-lifestyle" onAction={() => open('lifestyle')}>
          {lifestyle.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {lifestyle.map((t) => (
                <Pressable key={t} testID={`tag-${t}`} accessibilityRole="button" accessibilityLabel={`Remove ${t}`} onPress={() => st().removeLifestyle(t)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: C.cardStrong }}>
                  <Txt style={{ fontSize: 14 }}>{t}</Txt><Ionicons name="close" size={13} color={C.muted} />
                </Pressable>
              ))}
            </View>
          ) : <Txt v="small">Little details that make a memory feel like yours: matcha, pilates, vinyl…</Txt>}
        </Section>

        <Card style={{ marginTop: 18, padding: 0 }}>
          <Nav testID="profile-desires" icon="sparkles-outline" label="Edit desires" onPress={() => router.push('/desires')} />
          <Nav testID="profile-voice" icon="mic-outline" label="Voice" value={voice} onPress={() => router.push('/voices')} />
          <Nav testID="profile-challenge" icon="flame-outline" label="21-day challenge" onPress={() => router.push('/challenge')} />
          <Nav testID="profile-settings" icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} last />
        </Card>
      </ScrollView>

      <Sheet visible={!!editor} onClose={close} testID="profile-sheet"
        title={editor === 'basics' ? 'Basics' : editor === 'person' ? 'Add Person' : editor === 'child' ? 'Add Child' : 'Add To Lifestyle'}>
        <Field light testID="sheet-field-1" autoFocus value={f1} onChangeText={setF1} placeholder={editor === 'lifestyle' ? 'Something you love' : 'Name'} autoCapitalize="words" maxLength={40} />
        {editor === 'basics' ? <Field light testID="sheet-field-2" value={f2} onChangeText={setF2} placeholder="Where you live" maxLength={40} style={{ marginTop: 10 }} /> : null}
        {editor === 'basics' ? <Field light testID="sheet-field-3" value={f3} onChangeText={(t) => setF3(t.replace(/\D/g, '').slice(0, 3))} placeholder="Age" keyboardType="number-pad" style={{ marginTop: 10 }} /> : null}
        {editor === 'person' ? <Field light testID="sheet-field-2" value={f2} onChangeText={setF2} placeholder="Who are they to you?" maxLength={60} style={{ marginTop: 10 }} /> : null}
        {editor === 'child' ? <Field light testID="sheet-field-2" value={f2} onChangeText={(t) => setF2(t.replace(/\D/g, '').slice(0, 2))} placeholder="Age" keyboardType="number-pad" style={{ marginTop: 10 }} /> : null}
        <Button testID="sheet-save" kind="dark" label={editor === 'basics' ? 'Save to Profile' : 'Add'} disabled={!canSave} onPress={save} style={{ marginTop: 14 }} />
      </Sheet>
    </Screen>
  );
}

function Section({ title, action, onAction, children, testID }: { title: string; action: string; onAction: () => void; children: React.ReactNode; testID: string }) {
  return (
    <View style={{ marginTop: 22 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Txt v="label">{title}</Txt>
        <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${action} ${title}`} hitSlop={10} onPress={onAction}>
          <Txt style={{ fontFamily: F.bold, fontSize: 13, color: C.accent }}>{action}</Txt>
        </Pressable>
      </View>
      <Card>{children}</Card>
    </View>
  );
}
function Line({ label, value, last }: { label: string; value?: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <Txt style={{ color: C.muted }}>{label}</Txt>
      <Txt style={{ fontFamily: F.medium, maxWidth: '65%' }} numberOfLines={1}>{value || '—'}</Txt>
    </View>
  );
}
function Item({ title, sub, onRemove, last, testID }: { title: string; sub?: string; onRemove: () => void; last?: boolean; testID: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: F.medium }}>{title}</Txt>
        {sub ? <Txt v="small">{sub}</Txt> : null}
      </View>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`Remove ${title}`} hitSlop={10} onPress={onRemove}><Ionicons name="close" size={18} color={C.muted} /></Pressable>
    </View>
  );
}
export function Nav({ icon, label, value, onPress, last, testID, danger }: { icon: keyof typeof Ionicons.glyphMap; label: string; value?: string; onPress: () => void; last?: boolean; testID: string; danger?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, height: 56, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <Ionicons name={icon} size={19} color={danger ? C.rose : C.text} />
      <Txt style={{ flex: 1, fontFamily: F.medium, color: danger ? C.rose : C.text }}>{label}</Txt>
      {value ? <Txt style={{ color: C.muted }}>{value}</Txt> : null}
      <Ionicons name="chevron-forward" size={16} color={C.faint} />
    </Pressable>
  );
}
