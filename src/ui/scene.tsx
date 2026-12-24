import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { hash } from '@/logic/rng';
import { Category } from '@/logic/stories';

import { PhotoName, PHOTOS } from './photos';

/** Four photographs for each kind of memory. */
const EACH = 4;

/**
 * Which photograph belongs to a memory. A memory always keeps the same one. Ids that end in a number are neighbours
 * (four memories from one wish, one day after another), so those take turns and never sit side by side looking the same.
 */
export function photoFor(category: Category, seed: string): PhotoName {
  const [, base, n] = seed.match(/^(.*?)(\d+)$/) ?? [null, seed, '0'];
  const name = `${category}-${((hash(`${base}`) % 60) + (Number(n) % 1000)) % EACH + 1}`;
  return name in PHOTOS ? (name as PhotoName) : 'open-1';
}

/** The darkest tone of a memory's photograph, for whatever sits around it. */
export const deepTone = (category: Category, seed: string) => PHOTOS[photoFor(category, seed)].deep;

type Which = { category: Category; seed: string; photo?: never } | { photo: PhotoName; category?: never; seed?: never };
const nameOf = (w: Which): PhotoName => w.photo ?? photoFor(w.category, w.seed);

/** A photograph filling whatever holds it. */
export const Scene = memo(function Scene(which: Which) {
  const name = nameOf(which);
  const { src, focus, deep } = PHOTOS[name];
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: deep }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={src} recyclingKey={name} cachePolicy="memory" transition={260} contentFit="cover" contentPosition={{ left: '50%', top: `${focus}%` }} style={StyleSheet.absoluteFill} />
    </View>
  );
});

/** A photograph with room for words along the bottom, and a breath of shade on top so a heart shows against a pale sky. */
export function Painted({ children, style, shade = true, radius = 22, ...which }: Which & { children?: ReactNode; style?: StyleProp<ViewStyle>; shade?: boolean; radius?: number }) {
  const { deep } = PHOTOS[nameOf(which)];
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', backgroundColor: deep }, style]}>
      <Scene {...which} />
      {shade ? <LinearGradient pointerEvents="none" colors={[`${deep}66`, `${deep}00`, `${deep}00`, `${deep}A6`, `${deep}F2`]} locations={[0, 0.3, 0.38, 0.72, 1]} style={StyleSheet.absoluteFill} /> : null}
      {children}
    </View>
  );
}
