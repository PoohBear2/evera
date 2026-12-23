import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { moodFor } from '@/logic/narrator';
import { buildSteps, contrastLine, sampleLines, summaryLines } from '@/logic/summary';
import { dateKey } from '@/logic/time';
import { playSoundscape, stopSoundscape } from '@/services/soundscape';
import { activeNarrator, speakSample, stopSample } from '@/services/voices';
import { useApp } from '@/store/app';
import { goHome, setupOf } from '@/ui/hooks';
import { Button, Card, Orb, ProgressBar, Screen, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

export const BUILD_MS = 4000;

/** Shows the answers being turned into memories, then the finished session to hear, then hands over to the paywall. */
export default function Building() {
  const answers = useApp((s) => s.answers);
  const voice = useApp((s) => s.voiceId);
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
    }, BUILD_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(done);
    };
  }, [steps]);
  const quiet = () => {
    stopSample();
    stopSoundscape();
  };
  useEffect(() => quiet, []);

  // The real thing, not a demo: the opening of their first memory, in the voice and over the sound they chose.
  const hear = async () => {
    if (sample !== 'idle') {
      quiet();
      return setSample('idle');
    }
    if (!first) return;
    const s = useApp.getState();
    setSample('loading');
    await speakSample(activeNarrator(s), sampleLines(first), moodFor(first));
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
    const setup = setupOf({ ...useApp.getState(), voiceId: voice });
    return (
      <Screen rose>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Txt v="title" testID="summary-title">{answers.name ? `${answers.name}, your session is ready.` : 'Your session is ready.'}</Txt>
          <Txt testID="summary-contrast" style={{ color: C.muted, marginTop: 8 }}>{contrastLine(answers)}</Txt>
          <Card testID="summary" style={{ marginTop: 18, paddingVertical: 4 }}>
            {summaryLines(answers, setup).map((l, n) => (
              <View key={l.label} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 10, borderTopWidth: n ? 1 : 0, borderTopColor: C.line }}>
                <Txt v="label" style={{ width: 92 }}>{l.label}</Txt>
                <Txt style={{ flex: 1, fontFamily: F.medium }}>{l.value}</Txt>
              </View>
            ))}
          </Card>
          {first ? (
            <Button testID="summary-hear" kind="glass" icon={sample === 'playing' ? 'stop' : 'play'} busy={sample === 'loading'}
              label={sample === 'playing' ? 'Stop' : `Hear “${first.title}”`} onPress={hear} style={{ marginTop: 16 }} />
          ) : null}
        </View>
        <Button testID="summary-continue" label="Keep my session" icon="arrow-forward" onPress={next} />
      </Screen>
    );
  }
  return (
    <Screen rose>
      <View style={{ flex: 1, paddingTop: 70 }}>
        <Txt v="title">{answers.name ? `Thank you, ${answers.name}.` : 'Thank you.'}</Txt>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Orb size={110} />
        </View>
        <Txt testID="building-step" style={{ textAlign: 'center', color: C.muted, marginBottom: 14 }}>{steps[i]}</Txt>
        <View style={{ height: 4, flexDirection: 'row', marginBottom: 30 }}>
          <ProgressBar value={(i + 1) / steps.length} />
        </View>
      </View>
    </Screen>
  );
}
