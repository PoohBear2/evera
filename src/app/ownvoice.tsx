import { Ionicons } from '@expo/vector-icons';
import { createAudioPlayer, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';

import { clock, explain, MAX_SECONDS, MIN_SECONDS, newVoiceId, passage, verdict } from '@/logic/ownVoice';
import { readyToListen } from '@/services/audioMode';
import { uploadVoice } from '@/services/ownVoice';
import { useApp } from '@/store/app';
import { Button, Card, Header, Screen, Txt } from '@/ui/kit';
import { C, F } from '@/ui/theme';

type Phase = 'ready' | 'recording' | 'review' | 'saving';

/**
 * Onboarding step (and a screen reachable from Voice settings): read a short passage aloud so memories can be
 * narrated in your own voice. Always optional.
 */
export default function OwnVoice() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const onboarding = from !== 'voices';
  const name = useApp((s) => s.answers.name);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [phase, setPhase] = useState<Phase>('ready');
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [listening, setListening] = useState(false);
  const uri = useRef<string | null>(null);
  const player = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const elapsed = useRef(0);

  const stopListening = () => {
    player.current?.pause();
    player.current?.remove();
    player.current = null;
    setListening(false);
  };
  useEffect(() => () => {
    player.current?.remove();
    readyToListen();
  }, []);

  const finish = async () => {
    try {
      await recorder.stop();
    } catch { /* already stopped */ }
    await readyToListen();
    uri.current = recorder.uri;
    if (verdict(elapsed.current) !== 'ok' || !uri.current) {
      setNote(explain('too_short'));
      setPhase('ready');
      return;
    }
    setPhase('review');
  };

  useEffect(() => {
    if (phase !== 'recording') return;
    const t = setInterval(() => {
      elapsed.current += 1;
      setSeconds(elapsed.current);
      if (elapsed.current >= MAX_SECONDS) finish();
    }, 1000);
    return () => clearInterval(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    stopListening();
    setNote(null);
    const permission = await requestRecordingPermissionsAsync();
    setDenied(!permission.granted);
    if (!permission.granted) {
      setNote('Turn on the microphone in Settings and I’ll be all ears.');
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      setNote(explain('unreadable'));
      return;
    }
    elapsed.current = 0;
    setSeconds(0);
    setPhase('recording');
  };

  const listen = () => {
    if (listening) return stopListening();
    if (!uri.current) return;
    const p = createAudioPlayer({ uri: uri.current }, { updateInterval: 300 });
    player.current = p;
    p.addListener('playbackStatusUpdate', (st) => { if (st.didJustFinish) stopListening(); });
    p.play();
    setListening(true);
  };

  const leave = () => {
    if (!onboarding) return router.back();
    useApp.getState().setStage('building');
    router.replace('/building');
  };

  const save = async () => {
    if (!uri.current) return;
    stopListening();
    setPhase('saving');
    const id = newVoiceId();
    const res = await uploadVoice(id, uri.current);
    if (res.ok) {
      useApp.getState().setOwnVoice(id);
      return leave();
    }
    setNote(explain(res.reason));
    setPhase(res.reason ? 'ready' : 'review');
  };

  const back = () => {
    if (!onboarding) return router.back();
    useApp.getState().setStage('quiz');
    router.replace('/quiz');
  };

  const recording = phase === 'recording';
  const canStop = seconds >= MIN_SECONDS;
  return (
    <Screen rose={onboarding}>
      <Header onBack={recording || phase === 'saving' ? undefined : back} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: onboarding ? 26 : 6, paddingBottom: 20 }}>
        <Txt v="title">{phase === 'review' || phase === 'saving' ? 'That’s the voice of your future.' : 'Hear it in your own voice?'}</Txt>
        <Txt style={{ color: C.muted, marginTop: 8 }}>
          {phase === 'review' || phase === 'saving'
            ? 'Does it sound like you on a calm day?'
            : 'Read this aloud, nice and slow.'}
        </Txt>

        <Card style={{ marginTop: 20, padding: 18 }}>
          <Txt testID="ownvoice-passage" style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 29 }}>{passage(name)}</Txt>
        </Card>

        {note ? <Txt testID="ownvoice-note" style={{ color: C.rose, marginTop: 14 }}>{note}</Txt> : null}
        {denied && Platform.OS !== 'web' ? <Button testID="ownvoice-settings" kind="glass" label="Open Settings" onPress={() => { Linking.openSettings().catch(() => {}); }} style={{ marginTop: 14 }} /> : null}

        {phase === 'ready' || recording ? (
          <View style={{ alignItems: 'center', marginTop: 26 }}>
            <Pressable testID="ownvoice-record" accessibilityRole="button" accessibilityLabel={recording ? 'Stop recording' : 'Start recording'} accessibilityState={{ disabled: recording && !canStop }}
              onPress={recording ? (canStop ? finish : undefined) : start}
              style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: recording ? C.rose : C.fill, alignItems: 'center', justifyContent: 'center', opacity: recording && !canStop ? 0.75 : 1 }}>
              <Ionicons name={recording ? 'stop' : 'mic'} size={32} color={C.onFill} />
            </Pressable>
            <Txt testID="ownvoice-status" style={{ marginTop: 12, color: C.muted }}>
              {recording ? (canStop ? `${clock(seconds)} · tap to finish` : `${clock(seconds)} · keep reading`) : 'Tap to record'}
            </Txt>
          </View>
        ) : (
          <View style={{ marginTop: 22, gap: 10 }}>
            <Button testID="ownvoice-listen" kind="glass" icon={listening ? 'pause' : 'play'} label={listening ? 'Stop' : `Listen back · ${clock(seconds)}`} onPress={listen} disabled={phase === 'saving'} />
            <Button testID="ownvoice-again" kind="ghost" icon="refresh" label="Record again" onPress={start} disabled={phase === 'saving'} />
          </View>
        )}
      </ScrollView>

      {phase === 'review' || phase === 'saving' ? (
        <Button testID="ownvoice-use" label={phase === 'saving' ? 'Learning your voice' : 'Use my voice'} disabled={phase === 'saving'} onPress={save} />
      ) : null}
      {!recording && phase !== 'saving' ? (
        <Button testID="ownvoice-skip" kind="ghost" label={onboarding ? 'Not now' : 'Cancel'} onPress={leave} style={{ marginTop: 6 }} />
      ) : null}
      <Txt v="small" testID="ownvoice-consent" style={{ textAlign: 'center', color: C.muted, marginTop: 8 }}>
        Used only to read to you. Delete it anytime in Voice.
      </Txt>
    </Screen>
  );
}
