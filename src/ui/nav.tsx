import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { Narrator } from '@/services/voices';

import { touch, Txt } from './kit';
import { C, F } from './theme';

/** One line in a settings list. */
export function Nav({ label, value, onPress, last, testID, danger }: { label: string; value?: string; onPress: () => void; last?: boolean; testID: string; danger?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label} onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, minHeight: 56, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <Txt style={{ flex: 1, fontFamily: F.medium, color: danger ? C.rose : C.text }}>{label}</Txt>
      {value ? <Txt numberOfLines={1} style={{ color: C.muted, flexShrink: 1 }}>{value}</Txt> : null}
      {danger ? null : <Ionicons name="chevron-forward" size={16} color={C.faint} />}
    </Pressable>
  );
}

/** One narrator. Tapping it both chooses the voice and plays it, so there is only ever one thing to do. */
export function VoiceRow({ n, on, onPress, testID, last }: { n: Pick<Narrator, 'name' | 'blurb'>; on: boolean; onPress: () => void; testID: string; last?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityLabel={`${n.name}. ${n.blurb}`} accessibilityState={{ selected: on, checked: on }} onPress={() => { touch(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 15, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: on ? C.fill : C.tint, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={on ? 'volume-medium' : 'play'} size={on ? 20 : 17} color={on ? C.onFill : C.fill} style={{ marginLeft: on ? 0 : 2 }} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: F.serif, fontSize: 21, lineHeight: 27 }}>{n.name}</Txt>
        <Txt v="small">{n.blurb}</Txt>
      </View>
      {on ? <Ionicons name="checkmark" size={22} color={C.fill} /> : null}
    </Pressable>
  );
}

/** One background sound; tapping it plays it. */
export function SoundRow({ name, icon, on, onPress, testID, last }: { name: string; icon: keyof typeof Ionicons.glyphMap; on: boolean; onPress: () => void; testID: string; last?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ selected: on, checked: on }} onPress={() => { touch(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 15, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: on ? C.fill : C.tint, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={20} color={on ? C.onFill : C.fill} />
      </View>
      <Txt style={{ flex: 1, fontFamily: F.serif, fontSize: 21, lineHeight: 27 }}>{name}</Txt>
      {on ? <Ionicons name="checkmark" size={22} color={C.fill} /> : null}
    </Pressable>
  );
}
