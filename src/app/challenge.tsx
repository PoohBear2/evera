import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { CHALLENGE_DAYS, challengeStatus } from '@/logic/challenge';
import { currentStreak } from '@/logic/streak';
import { useApp } from '@/store/app';
import { openStory, useClock } from '@/ui/hooks';
import { Button, Card, Header, Screen, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

export default function ChallengeScreen() {
  const { today } = useClock();
  const challenge = useApp((s) => s.challenge);
  const streak = useApp((s) => currentStreak(s.listenStreak, today));
  const daily = useApp((s) => s.daily?.storyId);
  const feed = useApp((s) => s.feed);
  const st = challengeStatus(challenge, today);
  return (
    <Screen>
      <Header title="21-day challenge" onBack={() => router.back()} />
      <Txt v="title">{st.finished ? 'Twenty-one days. It is part of you now.' : st.active ? `Day ${st.day} of ${CHALLENGE_DAYS}` : 'Twenty-one days to make it feel like a memory'}</Txt>
      <Txt style={{ color: C.muted, marginTop: 8 }}>
        {st.active ? 'Listen to one memory each day. Any memory counts.' : 'Repetition is how a wish starts to feel familiar. Listen to one memory a day for three weeks.'}
      </Txt>
      <Card style={{ marginTop: 22 }}>
        <View testID="challenge-grid" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          {Array.from({ length: CHALLENGE_DAYS }, (_, i) => {
            const done = i < st.completed;
            return (
              <View key={i} accessibilityLabel={`Day ${i + 1}${done ? ', complete' : ''}`}
                style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.accent : 'transparent', borderWidth: 1, borderColor: done ? C.accent : C.line }}>
                {done ? <Ionicons name="checkmark" size={16} color={C.ink} /> : <Txt v="small" style={{ color: C.faint }}>{i + 1}</Txt>}
              </View>
            );
          })}
        </View>
        <Txt testID="challenge-status" style={{ textAlign: 'center', marginTop: 14, fontFamily: F.medium }}>
          {st.completed} of {CHALLENGE_DAYS} days complete · {streak}-day streak
        </Txt>
      </Card>
      <View style={{ flex: 1 }} />
      {!st.active ? (
        <Button testID="challenge-start" label="Begin the 21 days" onPress={() => useApp.getState().beginChallenge(today)} />
      ) : st.doneToday ? (
        <Button testID="challenge-done" label="Done for today" disabled onPress={() => {}} />
      ) : (
        <Button testID="challenge-listen" label="Listen to today's memory" icon="play" onPress={() => daily && openStory(daily, [daily, ...feed])} />
      )}
    </Screen>
  );
}
