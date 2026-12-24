import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { moodFor } from '@/logic/narrator';
import { buildSteps, sampleLines, summaryLines } from '@/logic/summary';
import { dateKey } from '@/logic/time';
import { playSoundscape, stopSoundscape } from '@/services/soundscape';
import { prepare } from '@/services/reader';
import { activeNarrator, speakSample, stopSample } from '@/services/voices';
import { useApp } from '@/store/app';
import { goHome, setupOf } from '@/ui/hooks';
import { Button, Orb, ProgressBar, Screen, touch, Txt } from '@/ui/kit';
import { Painted } from '@/ui/scene';
import { C, F } from '@/ui/theme';

export const BUILD_MS = 4000;

/** Shows the answers being turned into memories, then the finished session to hear, then hands over to the paywall. */
export default function Building() {
  const answers = useApp((s) => s.answers);
  const first = useApp((s) => (s.daily ? s.stories[s.daily.storyId] : null));
  const [steps] = useState(() => buildSteps(answers));
  const [i, setI] = useState(0);
  const [built, setBuilt] = useState(false);
  const [sample, setSample] = useState<'idle' | 'loading' | 'playing'>('idle');
  useEffect(() => {
    const tick = setInterval(() => setI((x) => Math.min(steps.length - 1, x + 1)), BUILD_MS / steps.length);
    const done = setTimeout(() => {
      // Seeds the app from the answers: narrator, the first feed and today's memory. Nothing is asked again later.
      useApp.getState().prepareContent(dateKey());
      setBuilt(true);
      const { daily, stories } = useApp.getState();
      const opening = daily ? stories[daily.storyId] : undefined;
      if (opening) prepare(sampleLines(opening), activeNarrator(useApp.getState()), moodFor(opening));
    }, BUILD_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(done);
    };
  }, [steps]);
  // Goes up whenever listening stops, so a voice or sound that was still getting ready never starts afterwards.
  const turn = useRef(0);
  const quiet = () => {
    turn.current++;
    stopSample();
    stopSoundscape();
  };
  useEffect(() => quiet, []);

  // The real thing, not a demo: the opening of their first memory, in the voice and over the sound they chose.
  const hear = async () => {
    touch();
    if (sample !== 'idle') {
      quiet();
      return setSample('idle');
    }
    if (!first) return;
    const s = useApp.getState();
    const mine = ++turn.current;
    setSample('loading');
    await speakSample(activeNarrator(s), sampleLines(first), moodFor(first), () => { quiet(); setSample('idle'); });
    if (mine !== turn.current) return;
    playSoundscape(s.soundscape);
    setSample('playing');
  };
  const next = () => {
    quiet();
    useApp.getState().completeOnboarding(dateKey());
    // A new person goes to the paywall; someone who already subscribed on another device goes into the app.
    goHome();
  };

  if (built) {
    const lines = summaryLines(answers, setupOf(useApp.getState()));
    return (
      <Screen rose>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 12 }}>
          <Txt v="title" testID="summary-title">{answers.name ? `It’s ready, ${answers.name}.` : 'It’s ready.'}</Txt>
          {first ? (
            <Pressable testID="summary-hear" accessibilityRole="button" accessibilityLabel={sample === 'playing' ? 'Stop' : `Listen to ${first.title}`} onPress={hear} style={({ pressed }) => ({ marginTop: 18, opacity: pressed ? 0.92 : 1 })}>
              <Painted category={first.category} seed={first.id} radius={26} style={{ height: 248, padding: 20, justifyContent: 'flex-end' }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16 }}>
                  <Txt style={{ flex: 1, fontFamily: F.serif, fontSize: 26, lineHeight: 32, letterSpacing: -0.3, color: C.onArt }} numberOfLines={3}>{first.title}</Txt>
                  <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.onArt, alignItems: 'center', justifyContent: 'center' }}>
                    {sample === 'loading' ? <ActivityIndicator color={C.fill} /> : <Ionicons name={sample === 'playing' ? 'stop' : 'play'} size={22} color={C.fill} style={{ marginLeft: sample === 'playing' ? 0 : 3 }} />}
                  </View>
                </View>
              </Painted>
            </Pressable>
          ) : null}
          <View testID="summary" style={{ marginTop: 14 }}>
            {lines.map((l, n) => (
              <View key={l.label} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 14, paddingVertical: 10, borderTopWidth: n ? 1 : 0, borderTopColor: C.line }}>
                <Txt v="label" style={{ width: 84 }}>{l.label}</Txt>
                <Txt style={{ flex: 1, fontFamily: F.medium }}>{l.value}</Txt>
              </View>
            ))}
          </View>
        </ScrollView>
        <Button testID="summary-continue" label="Continue" onPress={next} />
      </Screen>
    );
  }
  return (
    <Screen rose>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Orb size={124} />
        <Txt v="title" style={{ textAlign: 'center', marginTop: 34 }}>{answers.name ? `Thank you, ${answers.name}.` : 'Thank you.'}</Txt>
        <Txt testID="building-step" style={{ textAlign: 'center', color: C.muted, marginTop: 8, minHeight: 46 }}>{steps[i]}</Txt>
      </View>
      <View style={{ height: 3, flexDirection: 'row', marginBottom: 30 }}><ProgressBar value={(i + 1) / steps.length} /></View>
    </Screen>
  );
}
