import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { readyToListen } from '@/services/audioMode';
import { canDictate, listen, Session, Trouble } from '@/services/dictation';

import { C, F, PALE, ROSE } from './theme';

/** The smallest possible tap, for things worth feeling: keeping, saving, starting. */
export const touch = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

/** `docked` screens rest on the tab bar, which already keeps clear of the bottom of the glass. */
export function Screen({ children, pad = true, style, rose, docked }: { children: ReactNode; pad?: boolean; style?: StyleProp<ViewStyle>; rose?: boolean; docked?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={rose ? ROSE : PALE} locations={[0, 0.3, 0.7, 1]} style={{ flex: 1 }}>
      <View style={[{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingTop: insets.top + 8, paddingBottom: docked ? 0 : insets.bottom + 8, paddingHorizontal: pad ? 22 : 0 }, style]}>{children}</View>
    </LinearGradient>
  );
}

type Variant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'label';
const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontFamily: F.serif, fontSize: 64, lineHeight: 72, letterSpacing: -1.6, color: C.text },
  title: { fontFamily: F.serif, fontSize: 32, lineHeight: 39, letterSpacing: -0.5, color: C.text },
  heading: { fontFamily: F.serif, fontSize: 23, lineHeight: 29, letterSpacing: -0.2, color: C.text },
  body: { fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.text },
  small: { fontFamily: F.sans, fontSize: 13.5, lineHeight: 19, color: C.muted },
  label: { fontFamily: F.medium, fontSize: 13, lineHeight: 18, color: C.muted },
};

export function Txt({ v = 'body', style, ...rest }: { v?: Variant } & React.ComponentProps<typeof Text>) {
  return <Text {...rest} style={[VARIANTS[v], style]} />;
}

export function Button({ label, onPress, disabled, kind = 'primary', icon, testID, style, busy, textColor }: {
  label: string; textColor?: string; onPress: () => void; disabled?: boolean; kind?: 'primary' | 'dark' | 'ghost' | 'glass'; icon?: keyof typeof Ionicons.glyphMap; testID?: string; style?: StyleProp<ViewStyle>; busy?: boolean;
}) {
  const solid = kind === 'primary' || kind === 'dark';
  const bg = solid ? C.fill : kind === 'glass' ? C.card : 'transparent';
  const fg = textColor ?? (solid ? C.onFill : C.text);
  return (
    <Pressable
      testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [{ minHeight: kind === 'ghost' ? 44 : 56, paddingHorizontal: 20, borderRadius: 28, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: disabled ? 0.35 : pressed ? 0.85 : 1 }, kind === 'glass' ? { borderWidth: 1, borderColor: C.line } : null, style]}>
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={{ fontFamily: kind === 'ghost' ? F.medium : F.bold, fontSize: kind === 'ghost' ? 15 : 16.5, color: fg, flexShrink: 1 }} numberOfLines={1}>{busy ? 'One moment' : label}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, size = 22, color = C.text, bg, testID }: { name: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; size?: number; color?: string; bg?: string; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={name} size={size} color={color} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, testID }: { label: string; selected?: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!selected }} onPress={onPress}
      style={{ paddingHorizontal: 18, height: 46, borderRadius: 23, justifyContent: 'center', backgroundColor: selected ? C.fill : C.card, borderWidth: 1, borderColor: selected ? C.fill : C.line }}>
      <Text style={{ fontFamily: F.medium, fontSize: 15, color: selected ? C.onFill : C.text }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ onSubmit, canSubmit = true, testID, style, light, voice, ...rest }: TextInputProps & { onSubmit?: (text: string) => void; canSubmit?: boolean; light?: boolean; voice?: boolean }) {
  const [listening, setListening] = useState(false);
  const speak = !!voice && canDictate();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const eager = !!rest.autoFocus;
  // Inside a sheet, Android focuses the field before the sheet can take a keyboard. Asking once more brings it up.
  useEffect(() => {
    if (!eager || Platform.OS !== 'android') return;
    const t = setTimeout(() => { if (!Keyboard.isVisible()) { input.current?.blur(); input.current?.focus(); } }, 350);
    return () => clearTimeout(t);
  }, [eager]);
  const empty = !(rest.value ?? '').trim();
  // The number pad gets a second, floating Send on iPhone unless it keeps the plain key; the arrow is enough.
  // On iPhone a set line height pushes one-line text down and cuts the tails off y, g and p.
  const tight = Platform.OS === 'ios' && !rest.multiline;
  return (
    <View style={[{ minHeight: 56, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: light ? C.sheetLine : C.line, flexDirection: 'row', alignItems: rest.multiline ? 'flex-end' : 'center', paddingLeft: 18, paddingRight: 6 }, style as any]}>
      <TextInput
        ref={input} testID={testID} placeholderTextColor={C.faint} selectionColor={C.accent} returnKeyType={!onSubmit ? 'done' : rest.keyboardType === 'number-pad' ? 'default' : 'send'} accessibilityLabel={rest.placeholder}
        onSubmitEditing={(e) => onSubmit?.(e.nativeEvent.text)} submitBehavior={rest.multiline && !onSubmit ? 'newline' : 'submit'}
        {...rest}
        style={{ flex: 1, minWidth: 0, fontFamily: F.sans, fontSize: 17, lineHeight: tight ? undefined : 23, color: C.text, paddingTop: 16, paddingBottom: 16, maxHeight: 130 }}
      />
      {speak && (empty || !onSubmit) ? (
        <Pressable testID={testID ? `${testID}-mic` : undefined} accessibilityRole="button" accessibilityLabel="Speak instead" hitSlop={6} onPress={() => { touch(); Keyboard.dismiss(); setListening(true); }}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, marginBottom: rest.multiline ? 5 : 0, alignItems: 'center', justifyContent: 'center', backgroundColor: C.tint, opacity: pressed ? 0.7 : 1 })}>
          <Ionicons name="mic" size={20} color={C.fill} />
        </Pressable>
      ) : onSubmit ? (
        <Pressable testID={testID ? `${testID}-send` : undefined} accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !canSubmit }} disabled={!canSubmit} hitSlop={6} onPress={() => { touch(); onSubmit?.(rest.value ?? ''); }}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, marginBottom: rest.multiline ? 5 : 0, alignItems: 'center', justifyContent: 'center', backgroundColor: canSubmit ? C.fill : C.tint, opacity: pressed ? 0.8 : 1 })}>
          <Ionicons name="arrow-up" size={21} color={canSubmit ? C.onFill : C.faint} />
        </Pressable>
      ) : null}
      {speak ? <Listen visible={listening} onClose={() => setListening(false)} onWords={(text) => { setListening(false); rest.onChangeText?.(rest.maxLength ? text.slice(0, rest.maxLength) : text); }} /> : null}
    </View>
  );
}

const TROUBLE_LINE: Record<Trouble, string> = {
  denied: 'Let me listen in Settings, and I’m all ears.',
  silence: 'I didn’t catch that. Take your time.',
  offline: 'I can’t hear you offline just yet.',
  failed: 'Something got in the way. Let’s try once more.',
};

/** Talking to Evera: the pearl listens, swells with the voice, and the words appear as they are said. */
export function Listen({ visible, onClose, onWords }: { visible: boolean; onClose: () => void; onWords: (text: string) => void }) {
  const insets = useSafeAreaInsets();
  const [words, setWords] = useState('');
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [live, setLive] = useState(false);
  const level = useRef(new Animated.Value(0)).current;
  const session = useRef<Session | null>(null);
  const said = useRef('');
  const open = useRef(false);
  const give = useRef(onWords);
  give.current = onWords;

  const begin = async () => {
    said.current = '';
    setWords('');
    setTrouble(null);
    setLive(true);
    const started = await listen({
      onWords: (text) => { said.current = text; setWords(text); },
      onLevel: (v) => Animated.timing(level, { toValue: v, duration: 140, useNativeDriver: true }).start(),
      onEnd: (why) => {
        session.current = null;
        level.setValue(0);
        setLive(false);
        if (!open.current) return;
        readyToListen();
        if (said.current.trim()) give.current(said.current.trim());
        else setTrouble(why ?? 'silence');
      },
    });
    if (typeof started === 'string') { setLive(false); setTrouble(started); return; }
    if (!open.current) { started.cancel(); return; }
    session.current = started;
  };
  useEffect(() => {
    open.current = visible;
    if (visible) begin();
    return () => { open.current = false; session.current?.cancel(); session.current = null; };
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <LinearGradient testID="listen" colors={ROSE} locations={[0, 0.3, 0.7, 1]} style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 18, paddingHorizontal: 24 }}>
        <View style={{ alignItems: 'flex-end' }}><IconButton testID="listen-close" name="close" label="Close" onPress={onClose} /></View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ transform: [{ scale: level.interpolate({ inputRange: [0, 1], outputRange: [1, 1.28] }) }] }}><Orb size={132} active={live} /></Animated.View>
          <Txt v="title" testID="listen-words" accessibilityLiveRegion="polite" style={{ textAlign: 'center', marginTop: 34, minHeight: 118 }}>{trouble ? TROUBLE_LINE[trouble] : words || 'I’m listening'}</Txt>
        </View>
        {trouble === 'denied' && Platform.OS !== 'web' ? <Button testID="listen-settings" label="Open Settings" onPress={() => { onClose(); Linking.openSettings().catch(() => {}); }} />
          : trouble ? <Button testID="listen-again" label="Try again" icon="mic" onPress={begin} />
            : <Button testID="listen-done" label="Done" disabled={!words.trim()} onPress={() => session.current?.stop()} />}
      </LinearGradient>
    </Modal>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const anim = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: value, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, anim]);
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ now: Math.round(value * 100), min: 0, max: 100 }} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: C.line, overflow: 'hidden' }}>
      <Animated.View style={{ height: 3, borderRadius: 2, backgroundColor: C.fill, width: anim.interpolate({ inputRange: [0, 1], outputRange: ['2%', '100%'] }) }} />
    </View>
  );
}

/**
 * The pearl: a soft iridescent sphere. Colour drifts slowly inside it and the
 * whole thing breathes, a little deeper while it is speaking.
 */
export function Orb({ size = 120, active = true }: { size?: number; active?: boolean }) {
  const breath = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breath, { toValue: 0, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const b = Animated.loop(Animated.timing(drift, { toValue: 1, duration: 38000, easing: Easing.linear, useNativeDriver: true }));
    a.start();
    b.start();
    return () => { a.stop(); b.stop(); };
  }, [breath, drift]);
  const box = size * 1.3;
  const swing = active ? [0.97, 1.04] : [0.99, 1.01];
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={box} height={box} viewBox="0 0 130 130" style={{ position: 'absolute' }}>
        <Defs>
          <RadialGradient id="orbShade" cx="50%" cy="50%" r="50%">
            <Stop offset="0.72" stopColor="#D9A6C8" stopOpacity="0.2" />
            <Stop offset="1" stopColor="#D9A6C8" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="65" cy="68.5" r="61" fill="url(#orbShade)" />
      </Svg>
      <Animated.View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#F4EAF8', transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: swing }) }] }}>
        <Animated.View style={{ width: size, height: size, transform: [{ rotate: drift.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="pBlue" cx="18%" cy="60%" r="46%"><Stop offset="0" stopColor="#9BD9F2" stopOpacity="1" /><Stop offset="1" stopColor="#A6DDF3" stopOpacity="0" /></RadialGradient>
              <RadialGradient id="pPeach" cx="28%" cy="22%" r="34%"><Stop offset="0" stopColor="#FCD2B4" stopOpacity="0.95" /><Stop offset="1" stopColor="#FCD2B4" stopOpacity="0" /></RadialGradient>
              <RadialGradient id="pPink" cx="64%" cy="58%" r="46%"><Stop offset="0" stopColor="#F29BD3" stopOpacity="1" /><Stop offset="1" stopColor="#F5A3D6" stopOpacity="0" /></RadialGradient>
              <RadialGradient id="pLilac" cx="80%" cy="30%" r="38%"><Stop offset="0" stopColor="#D5CFFB" stopOpacity="0.95" /><Stop offset="1" stopColor="#D5CFFB" stopOpacity="0" /></RadialGradient>
              <RadialGradient id="pMint" cx="42%" cy="88%" r="30%"><Stop offset="0" stopColor="#CFF1EC" stopOpacity="0.8" /><Stop offset="1" stopColor="#CFF1EC" stopOpacity="0" /></RadialGradient>
            </Defs>
            <Circle cx="50" cy="50" r="50" fill="#F5ECF9" />
            <Circle cx="50" cy="50" r="50" fill="url(#pBlue)" />
            <Circle cx="50" cy="50" r="50" fill="url(#pPeach)" />
            <Circle cx="50" cy="50" r="50" fill="url(#pPink)" />
            <Circle cx="50" cy="50" r="50" fill="url(#pLilac)" />
            <Circle cx="50" cy="50" r="50" fill="url(#pMint)" />
          </Svg>
        </Animated.View>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
          <Defs>
            <RadialGradient id="pRim" cx="50%" cy="50%" r="50%">
              <Stop offset="0.7" stopColor="#FFFFFF" stopOpacity="0" />
              <Stop offset="0.93" stopColor="#FFFFFF" stopOpacity="0.55" />
              <Stop offset="1" stopColor="#EADDF4" stopOpacity="0.9" />
            </RadialGradient>
            <RadialGradient id="pCore" cx="46%" cy="44%" r="36%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.5" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></RadialGradient>
            <RadialGradient id="pGlint" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></RadialGradient>
          </Defs>
          <Circle cx="50" cy="50" r="50" fill="url(#pCore)" />
          <Circle cx="50" cy="50" r="50" fill="url(#pRim)" />
          <Ellipse cx="27" cy="19" rx="9" ry="4.5" fill="url(#pGlint)" transform="rotate(-24 27 19)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

export function Dots() {
  const [n, setN] = useState(1);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x % 3) + 1), 350);
    return () => clearInterval(t);
  }, []);
  return <Txt v="title" accessibilityLabel="Evera is thinking" style={{ letterSpacing: 6, color: C.muted }}>{'•'.repeat(n)}</Txt>;
}

/** Reveals text a few characters at a time, then calls onDone. */
export function Typewriter({ text, onDone, v = 'title', speed = 22 }: { text: string; onDone?: () => void; v?: Variant; speed?: number }) {
  const [count, setCount] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    setCount(0);
    const t = setInterval(() => {
      setCount((c) => {
        if (c >= text.length) {
          clearInterval(t);
          return c;
        }
        return Math.min(text.length, c + 2);
      });
    }, speed);
    return () => clearInterval(t);
  }, [text, speed]);
  useEffect(() => {
    if (count >= text.length && text.length) done.current?.();
  }, [count, text]);
  return <Txt v={v} accessibilityLabel={text}>{text.slice(0, count)}</Txt>;
}

export function Sheet({ visible, onClose, title, children, testID }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; testID?: string }) {
  const insets = useSafeAreaInsets();
  // Otherwise Android hands focus back to the field behind when this closes, and its keyboard pops up unasked.
  useEffect(() => { if (visible && Platform.OS !== 'web') Keyboard.dismiss(); }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close sheet" style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim }]} onPress={onClose} />
        <View testID={testID} style={{ backgroundColor: C.sheet, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingTop: 12, paddingBottom: insets.bottom + 18, width: '100%', maxWidth: 680, alignSelf: 'center' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.sheetLine, marginBottom: 14 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, minHeight: 44 }}>
            <Txt v="heading" numberOfLines={1} style={{ color: C.ink, flex: 1 }}>{title}</Txt>
            <View style={{ marginRight: -8 }}>
              <IconButton name="close" label="Close" color={C.ink} onPress={onClose} />
            </View>
          </View>
          {children}
          {/* Carries the sheet down behind the keyboard, whose rounded corners would otherwise show the dimmed screen. */}
          {Platform.OS === 'ios' ? <View pointerEvents="none" style={{ position: 'absolute', bottom: -420, left: 0, right: 0, height: 420, backgroundColor: C.sheet }} /> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.paperDeep, borderRadius: 16, padding: 3 }}>
      {options.map((o) => (
        <Pressable key={o.id} testID={`segment-${o.id}`} accessibilityRole="button" accessibilityLabel={o.label} accessibilityState={{ selected: value === o.id }} onPress={() => onChange(o.id)}
          style={{ flex: 1, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: value === o.id ? C.card : 'transparent' }}>
          <Text style={{ fontFamily: value === o.id ? F.bold : F.medium, fontSize: 14, color: value === o.id ? C.text : C.muted }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Card({ children, style, onPress, testID, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string; label?: string }) {
  const base: ViewStyle = { backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 18 };
  if (!onPress) return <View testID={testID} style={[base, style]}>{children}</View>;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.8 : 1 }, style]}>
      {children}
    </Pressable>
  );
}

export function Header({ title, onBack, right }: { title?: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, marginBottom: 8 }}>
      <View style={{ minWidth: 44, marginLeft: -10 }}>{onBack ? <IconButton name="chevron-back" label="Back" onPress={onBack} testID="back" /> : null}</View>
      <View style={{ flex: 1, alignItems: 'center' }}>{title ? <Txt style={{ fontFamily: F.medium, fontSize: 15 }}>{title}</Txt> : null}</View>
      <View style={{ minWidth: 44, marginRight: -10, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
