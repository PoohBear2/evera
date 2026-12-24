import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { asName } from '@/logic/listen';
import { methodLabel } from '@/logic/contact';
import { activeNarrator } from '@/services/voices';
import { useApp } from '@/store/app';
import { Button, Card, Field, IconButton, Screen, Sheet, Txt } from '@/ui/kit';
import { Nav } from '@/ui/nav';
import { C, F } from '@/ui/theme';

type Editor = null | 'basics' | 'person' | 'child' | 'lifestyle';
type Leaving = { name: string; run: () => void } | null;
const TITLE: Record<Exclude<Editor, null>, string> = { basics: 'About you', person: 'Someone you love', child: 'Your child', lifestyle: 'Something you love' };

export default function Profile() {
  const a = useApp((s) => s.answers);
  const lifestyle = useApp((s) => s.lifestyle);
  const voice = useApp((s) => activeNarrator(s).name);
  const signedIn = useApp((s) => s.signedIn);
  const method = useApp((s) => s.signInMethod);
  const label = useApp((s) => s.accountLabel);
  const [editor, setEditor] = useState<Editor>(null);
  const [leaving, setLeaving] = useState<Leaving>(null);
  const [f, setF] = useState(['', '', '', '']);
  const put = (i: number) => (t: string) => setF((all) => all.map((x, n) => (n === i ? t : x)));
  const open = (e: Editor, ...values: string[]) => { setF([0, 1, 2, 3].map((i) => values[i] ?? '')); setEditor(e); };
  const close = () => { setEditor(null); setLeaving(null); };
  const st = useApp.getState;

  const save = () => {
    if (editor === 'basics') {
      const age = Number(f[2]);
      st().updateProfile({ name: asName(f[0]) || a.name, city: asName(f[1]) || a.city, age: age >= 13 && age <= 120 ? age : a.age, work: f[3].trim() || a.work });
    }
    if (editor === 'person') st().addPerson(f[0], f[1]);
    if (editor === 'child') st().addChild(f[0], Number(f[1]) || 0);
    if (editor === 'lifestyle') st().addLifestyle(f[0]);
    close();
  };
  const digits = (i: number, max: number) => (t: string) => put(i)(t.replace(/\D/g, '').slice(0, max));
  const canSave = editor === 'child' ? !!f[0].trim() && /^\d{1,2}$/.test(f[1]) : !!f[0].trim();

  return (
    <Screen docked pad={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
          <View style={{ flex: 1 }}>
            <Txt v="title" testID="profile-name" numberOfLines={1}>{a.name ?? 'You'}</Txt>
            {signedIn ? <Txt v="small">{methodLabel(method, label)}</Txt> : null}
          </View>
          <View style={{ marginRight: -10 }}><IconButton testID="profile-settings" name="settings-outline" label="Settings" onPress={() => router.push('/settings')} /></View>
        </View>

        <Card style={{ marginTop: 18, padding: 0 }}>
          <Nav testID="profile-desires" label="What you want" onPress={() => router.push('/desires')} />
          <Nav testID="profile-voice" label="Voice" value={voice} onPress={() => router.push('/voices')} />
          <Nav testID="profile-challenge" label="21 days of you" onPress={() => router.push('/challenge')} last />
        </Card>

        <Section title="About you" action="Edit" testID="edit-basics" onAction={() => open('basics', a.name ?? '', a.city ?? '', a.age ? String(a.age) : '', a.work ?? '')}>
          <Line label="Lives in" value={a.city} />
          <Line label="Age" value={a.age ? String(a.age) : undefined} />
          <Line label="Work" value={a.work} last />
        </Section>

        <Section title="People you love" action="Add" testID="add-person" onAction={() => open('person')}>
          {a.people.length ? a.people.map((p, i) => (
            <Item key={p.id} title={p.name} sub={p.note || (p.partner ? 'Partner' : undefined)} last={i === a.people.length - 1} testID={`remove-person-${p.name}`} onRemove={() => setLeaving({ name: p.name, run: () => st().removePerson(p.id) })} />
          )) : <Quiet>They’ll appear in your memories.</Quiet>}
        </Section>

        <Section title="Children" action="Add" testID="add-kid" onAction={() => open('child')}>
          {a.kids.length ? a.kids.map((k, i) => (
            <Item key={k.id} title={k.name} sub={`${k.age} ${k.age === 1 ? 'year' : 'years'} old`} last={i === a.kids.length - 1} testID={`remove-kid-${k.name}`} onRemove={() => setLeaving({ name: k.name, run: () => st().removeChild(k.id) })} />
          )) : <Quiet>Little ones, or grown.</Quiet>}
        </Section>

        <Section title="Little things" action="Add" testID="add-lifestyle" onAction={() => open('lifestyle')}>
          {lifestyle.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 14 }}>
              {lifestyle.map((t) => (
                <Pressable key={t} testID={`tag-${t}`} accessibilityRole="button" accessibilityLabel={`Remove ${t}`} hitSlop={4} onPress={() => st().removeLifestyle(t)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 38, borderRadius: 19, backgroundColor: C.tint }}>
                  <Txt style={{ fontSize: 15 }}>{t}</Txt><Ionicons name="close" size={14} color={C.muted} />
                </Pressable>
              ))}
            </View>
          ) : <Quiet>Matcha. Vinyl. An early swim.</Quiet>}
        </Section>
      </ScrollView>

      <Sheet visible={!!editor || !!leaving} onClose={close} testID="profile-sheet" title={leaving ? `Remove ${leaving.name}?` : editor ? TITLE[editor] : ''}>
        {leaving ? (
          <View>
            <Txt style={{ color: C.inkMuted }}>New memories won’t include them.</Txt>
            <Button testID="remove-yes" kind="dark" label="Remove" onPress={() => { leaving.run(); close(); }} style={{ marginTop: 20, backgroundColor: C.rose }} />
            <Button testID="remove-no" kind="ghost" label="Keep" onPress={close} style={{ marginTop: 6 }} />
          </View>
        ) : editor ? (
          <View style={{ gap: 10 }}>
            <Field light testID="sheet-field-1" autoFocus value={f[0]} onChangeText={put(0)} placeholder={editor === 'lifestyle' ? 'Matcha' : 'Name'} autoCapitalize={editor === 'lifestyle' ? 'none' : 'words'} maxLength={40} />
            {editor === 'basics' ? <Field light testID="sheet-field-2" value={f[1]} onChangeText={put(1)} placeholder="Where you live" autoCapitalize="words" maxLength={40} /> : null}
            {editor === 'basics' ? <Field light testID="sheet-field-3" value={f[2]} onChangeText={digits(2, 3)} placeholder="Age" keyboardType="number-pad" /> : null}
            {editor === 'basics' ? <Field light testID="sheet-field-4" value={f[3]} onChangeText={put(3)} placeholder="What you do" maxLength={40} /> : null}
            {editor === 'person' ? <Field light testID="sheet-field-2" value={f[1]} onChangeText={put(1)} placeholder="Who they are to you" maxLength={60} /> : null}
            {editor === 'child' ? <Field light testID="sheet-field-2" value={f[1]} onChangeText={digits(1, 2)} placeholder="Age" keyboardType="number-pad" /> : null}
            <Button testID="sheet-save" kind="dark" label={editor === 'basics' ? 'Save' : 'Add'} disabled={!canSave} onPress={save} style={{ marginTop: 4 }} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const Quiet = ({ children }: { children: React.ReactNode }) => <Txt style={{ color: C.muted, paddingVertical: 14 }}>{children}</Txt>;

function Section({ title, action, onAction, children, testID }: { title: string; action: string; onAction: () => void; children: React.ReactNode; testID: string }) {
  return (
    <View style={{ marginTop: 30 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.line, minHeight: 44 }}>
        <Txt v="heading">{title}</Txt>
        <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${action}, ${title}`} hitSlop={8} onPress={onAction} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Txt style={{ fontFamily: F.medium, fontSize: 15, color: C.accent }}>{action}</Txt>
        </Pressable>
      </View>
      {children}
    </View>
  );
}
function Line({ label, value, last }: { label: string; value?: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 13, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <Txt style={{ color: C.muted }}>{label}</Txt>
      <Txt style={{ fontFamily: F.medium, flexShrink: 1 }} numberOfLines={1}>{value ? cap(value) : 'Add'}</Txt>
    </View>
  );
}
function Item({ title, sub, onRemove, last, testID }: { title: string; sub?: string; onRemove: () => void; last?: boolean; testID: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: F.medium }}>{title}</Txt>
        {sub ? <Txt v="small">{cap(sub)}</Txt> : null}
      </View>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`Remove ${title}`} hitSlop={12} onPress={onRemove}><Ionicons name="close" size={18} color={C.faint} /></Pressable>
    </View>
  );
}
