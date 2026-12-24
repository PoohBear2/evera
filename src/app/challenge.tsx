import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { CHALLENGE_DAYS, challengeStatus } from '@/logic/challenge';
import { currentStreak } from '@/logic/streak';
import { useApp } from '@/store/app';
import { openStory, useClock } from '@/ui/hooks';
import { Button, Header, Screen, Txt } from '@/ui/kit';
import { Painted } from '@/ui/scene';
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
      <Header onBack={() => router.back()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <Painted photo="open-1" radius={26} style={{ height: 250, padding: 22, justifyContent: 'flex-end' }}>
          <Txt testID="challenge-title" style={{ fontFamily: F.serif, fontSize: 32, lineHeight: 39, letterSpacing: -0.5, color: C.onArt }}>{st.finished ? 'You did it.' : st.active ? `Day ${st.day} of ${CHALLENGE_DAYS}` : '21 days of you'}</Txt>
          <Txt style={{ color: C.onArtMuted, marginTop: 4 }}>{st.finished ? 'All twenty-one. Look at you.' : st.active && st.doneToday ? 'See you tomorrow.' : 'One memory a day.'}</Txt>
        </Painted>
        <View testID="challenge-grid" style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 24, rowGap: 12 }}>
          {Array.from({ length: CHALLENGE_DAYS }, (_, i) => {
            const done = i < st.completed;
            const next = st.active && !st.finished && !st.doneToday && i === st.completed;
            return (
              <View key={i} accessible accessibilityLabel={`Day ${i + 1}${done ? ', complete' : next ? ', today' : ''}`} style={{ width: `${100 / 7}%`, alignItems: 'center' }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.fill : next ? C.card : C.tint, borderWidth: next ? 1.5 : 0, borderColor: C.fill }}>
                  <Txt style={{ fontFamily: F.medium, fontSize: 14, color: done ? C.onFill : next ? C.fill : C.muted }}>{i + 1}</Txt>
                </View>
              </View>
            );
          })}
        </View>
        {st.active && st.completed ? <Txt v="small" testID="challenge-status" style={{ textAlign: 'center', marginTop: 20 }}>{`${st.completed} of ${CHALLENGE_DAYS}${streak > 1 ? ` · ${streak} days in a row` : ''}`}</Txt> : null}
      </ScrollView>
      {!st.active ? (
        <Button testID="challenge-start" label="Begin" onPress={() => useApp.getState().beginChallenge(today)} />
      ) : st.finished ? (
        <Button testID="challenge-again" label="Begin again" onPress={() => useApp.getState().beginChallenge(today)} />
      ) : st.doneToday ? (
        <Button testID="challenge-done" label="Done for today" disabled onPress={() => {}} />
      ) : (
        <Button testID="challenge-listen" label="Listen" icon="play" onPress={() => daily && openStory(daily, [daily, ...feed])} />
      )}
    </Screen>
  );
}
