import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { ART, C, F, PALE, ROSE } from './theme';

/** Soft lift used by every frosted surface. */
export const LIFT: ViewStyle = { shadowColor: '#B58AA6', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 2 };

export function Screen({ children, pad = true, style, rose }: { children: ReactNode; pad?: boolean; style?: StyleProp<ViewStyle>; rose?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={rose ? ROSE : PALE} locations={[0, 0.3, 0.7, 1]} style={{ flex: 1 }}>
      <View style={[{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8, paddingHorizontal: pad ? 22 : 0 }, style]}>{children}</View>
    </LinearGradient>
  );
}

type Variant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'label';
const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontFamily: F.serif, fontSize: 60, lineHeight: 62, color: C.text },
  title: { fontFamily: F.serif, fontSize: 33, lineHeight: 39, color: C.text },
  heading: { fontFamily: F.serif, fontSize: 26, lineHeight: 31, color: C.text },
  body: { fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.text },
  small: { fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.muted },
  label: { fontFamily: F.medium, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, color: C.muted, textTransform: 'uppercase' },
};

export function Txt({ v = 'body', style, ...rest }: { v?: Variant } & React.ComponentProps<typeof Text>) {
  return <Text {...rest} style={[VARIANTS[v], style]} />;
}

export function Button({ label, onPress, disabled, kind = 'primary', icon, testID, style, busy }: {
  label: string; onPress: () => void; disabled?: boolean; kind?: 'primary' | 'dark' | 'ghost' | 'glass'; icon?: keyof typeof Ionicons.glyphMap; testID?: string; style?: StyleProp<ViewStyle>; busy?: boolean;
}) {
  const solid = kind === 'primary' || kind === 'dark';
  const bg = solid ? C.fill : kind === 'glass' ? '#FFFFFF' : 'transparent';
  const fg = solid ? C.onFill : C.text;
  return (
    <Pressable
      testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [{ height: kind === 'ghost' ? 44 : 58, borderRadius: 29, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: disabled ? 0.35 : pressed ? 0.85 : 1 }, kind === 'glass' ? LIFT : null, style]}>
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={{ fontFamily: kind === 'ghost' ? F.medium : F.bold, fontSize: kind === 'ghost' ? 15 : 17, color: fg }}>{busy ? 'One moment…' : label}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, size = 22, color = C.text, bg, testID }: { name: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; size?: number; color?: string; bg?: string; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10}
      style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={name} size={size} color={color} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, testID }: { label: string; selected?: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!selected }} onPress={onPress}
      style={{ paddingHorizontal: 20, height: 48, borderRadius: 24, justifyContent: 'center', backgroundColor: selected ? C.fill : C.card, borderWidth: 1, borderColor: selected ? C.fill : 'rgba(255,255,255,0.8)' }}>
      <Text style={{ fontFamily: F.medium, fontSize: 15, color: selected ? C.onFill : C.text }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ onSubmit, canSubmit = true, testID, style, light, ...rest }: TextInputProps & { onSubmit?: (text: string) => void; canSubmit?: boolean; light?: boolean }) {
  return (
    <View style={[{ minHeight: 58, borderRadius: 29, backgroundColor: light ? '#FFFFFF' : 'rgba(255,255,255,0.62)', borderWidth: 1, borderColor: light ? C.sheetLine : 'rgba(255,255,255,0.9)', flexDirection: 'row', alignItems: 'center', paddingLeft: 22, paddingRight: 8 }, style as any]}>
      <TextInput
        testID={testID} placeholderTextColor={C.faint} selectionColor={C.accent} returnKeyType={onSubmit ? 'send' : 'done'}
        onSubmitEditing={(e) => onSubmit?.(e.nativeEvent.text)} blurOnSubmit={false} submitBehavior={rest.multiline ? 'newline' : 'submit'}
        {...rest}
        style={{ flex: 1, fontFamily: F.sans, fontSize: 17, color: C.text, paddingVertical: 14, maxHeight: 120 }}
      />
      {onSubmit ? (
        <Pressable testID={testID ? `${testID}-send` : undefined} accessibilityRole="button" accessibilityLabel="Send" disabled={!canSubmit} onPress={() => onSubmit?.(rest.value ?? '')}
          style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="send" size={20} color={canSubmit ? C.fill : C.faint} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const anim = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: value, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, anim]);
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ now: Math.round(value * 100), min: 0, max: 100 }} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(46,26,46,0.10)', overflow: 'hidden' }}>
      <Animated.View style={{ height: 4, borderRadius: 2, backgroundColor: C.accent, width: anim.interpolate({ inputRange: [0, 1], outputRange: ['2%', '100%'] }) }} />
    </View>
  );
}

/**
 * The pearl: a soft iridescent sphere. Colour drifts slowly inside it and the
 * whole thing breathes, a little deeper while it is speaking.
 */
export function Orb({ size = 120, active = true }: { size?: number; active?: boolean; colors?: readonly [string, string, string] }) {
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
          <RadialGradient id="orbShade" cx="50%" cy="56%" r="50%">
            <Stop offset="0.62" stopColor="#D9A6C8" stopOpacity="0.16" />
            <Stop offset="1" stopColor="#D9A6C8" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="65" cy="70" r="62" fill="url(#orbShade)" />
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
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close sheet" style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim }]} onPress={onClose} />
        <View testID={testID} style={{ backgroundColor: C.sheet, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 22, paddingBottom: insets.bottom + 18 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.sheetLine, marginBottom: 14 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14, minHeight: 30 }}>
            {title ? <Txt v="heading" style={{ color: C.ink }}>{title}</Txt> : null}
            <View style={{ position: 'absolute', right: -6 }}>
              <IconButton name="close" label="Close" color={C.ink} onPress={onClose} />
            </View>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.card, borderRadius: 24, padding: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' }}>
      {options.map((o) => (
        <Pressable key={o.id} testID={`segment-${o.id}`} accessibilityRole="button" accessibilityLabel={o.label} accessibilityState={{ selected: value === o.id }} onPress={() => onChange(o.id)}
          style={{ flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: value === o.id ? C.fill : 'transparent' }}>
          <Text style={{ fontFamily: F.medium, fontSize: 14, color: value === o.id ? C.onFill : C.text }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Card({ children, style, onPress, testID, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string; label?: string }) {
  const base: ViewStyle = { backgroundColor: C.card, borderRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)', padding: 20, ...LIFT };
  if (!onPress) return <View testID={testID} style={[base, style]}>{children}</View>;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.8 : 1 }, style]}>
      {children}
    </Pressable>
  );
}

/** A frosted surface with the faintest wash of the memory's theme colour. */
export function Art({ category, style, children }: { category: string; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const g = ART[category] ?? ART.open;
  return (
    <LinearGradient colors={['rgba(255,255,255,0.86)', g[1], g[2]]} locations={[0, 0.6, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={[{ borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' }, style]}>
      {children}
    </LinearGradient>
  );
}

export function Header({ title, onBack, right }: { title?: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, marginBottom: 8 }}>
      {onBack ? <IconButton name="arrow-back" label="Back" onPress={onBack} testID="back" /> : <View style={{ width: 42 }} />}
      <View style={{ flex: 1, alignItems: 'center' }}>{title ? <Txt v="label">{title}</Txt> : null}</View>
      <View style={{ minWidth: 42, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
