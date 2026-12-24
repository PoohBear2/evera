import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { asName } from '@/logic/listen';
import { Child, nextStepId, Person, prevStepId, progress, Step, stepById, validate } from '@/logic/quiz';
import { pickNarrator } from '@/logic/narrator';
import { dailyMemory, reflect } from '@/logic/stories';
import { ownLine, routine, suggestedPriorities } from '@/logic/summary';
import { dateKey, DayTime, formatTime, REMINDER_TIMES } from '@/logic/time';
import { askForNotifications } from '@/services/notifications';
import { playSoundscape, SOUNDSCAPES, stopSoundscape } from '@/services/soundscape';
import { NARRATORS, narratorById, preview, stopSample } from '@/services/voices';
import { afterQuiz } from '@/logic/ownVoice';
import { ownVoiceAvailable } from '@/services/ownVoice';
import { useApp } from '@/store/app';
import { needsCare } from '@/ui/care';
import { useBackButton } from '@/ui/hooks';
import { Button, Chip, Dots, Field, IconButton, Orb, ProgressBar, Screen, Sheet, Txt, Typewriter } from '@/ui/kit';
import { SoundRow, VoiceRow } from '@/ui/nav';
import { Painted } from '@/ui/scene';
import { C, F } from '@/ui/theme';

export default function Quiz() {
  const stepId = useApp((s) => s.stepId);
  const answers = useApp((s) => s.answers);
  const { answer, setStep, setStage } = useApp.getState();
  const step = stepById(stepId);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 420, useNativeDriver: true }).start();
  }, [stepId, fade]);

  const advance = () => {
    const next = nextStepId(stepId, useApp.getState().answers);
    if (next) setStep(next);
    else {
      const next = afterQuiz(ownVoiceAvailable());
      setStage(next);
      router.replace(`/${next}` as any);
    }
  };
  const submit = (value: unknown) => {
    if (validate(step, value)) return;
    if (step.kind === 'text' && needsCare(String(value))) return;
    answer(step.id, value);
    advance();
  };
  const back = () => {
    const prev = prevStepId(stepId, answers);
    if (prev) setStep(prev);
    else {
      setStage('referral');
      router.replace('/referral');
    }
  };
  useBackButton(back);

  return (
    <Screen rose>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8, marginLeft: -10 }}>
        <IconButton testID="quiz-back" name="chevron-back" label="Back" onPress={back} />
        <ProgressBar value={progress(stepId, answers)} />
        <View style={{ width: 34 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Animated.View key={stepId} testID={`step-${stepId}`} style={{ flex: 1, opacity: fade }}>
          <Body step={step} submit={submit} advance={advance} />
        </Animated.View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Body({ step, submit, advance }: { step: Step; submit: (v: unknown) => void; advance: () => void }) {
  const answers = useApp((s) => s.answers);
  const title = step.title(answers);
  const body = step.body?.(answers);
  switch (step.kind) {
    case 'text':
    case 'number':
      return <TextStep step={step} title={title} submit={submit} initial={answers[step.field!] as string | number | undefined} />;
    case 'choice':
      return (
        <ScrollView contentContainerStyle={{ paddingTop: 52, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
          <Txt v="title">{title}</Txt>
          {body ? <Txt style={{ color: C.muted, marginTop: 8 }}>{body}</Txt> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 26 }}>
            {step.options!.map((o) => (
              <Chip key={o.label} testID={`option-${o.label}`} label={o.label} selected={answers[step.field!] === o.value} onPress={() => submit(o.value)} />
            ))}
          </View>
        </ScrollView>
      );
    case 'multi':
      return <MultiStep step={step} title={title} body={body} submit={submit} initial={answers.priorities.length ? answers.priorities : suggestedPriorities(answers)} />;
    case 'kids':
      return <KidsStep title={title} submit={submit} initial={answers.kids} />;
    case 'people':
      return <PeopleStep title={title} submit={submit} initial={answers.people} />;
    case 'reflection':
      return <ReflectionStep text={reflect(answers)} advance={advance} />;
    case 'beat':
      return step.id === 'beatYours' ? <YoursBeat title={title} advance={advance} /> : <RoutineBeat advance={advance} />;
    case 'voice':
      return <VoiceStep title={title} advance={advance} />;
    case 'sound':
      return <SoundStep title={title} advance={advance} />;
    case 'time':
      return <TimeStep title={title} advance={advance} />;
  }
}

function TextStep({ step, title, submit, initial }: { step: Step; title: string; submit: (v: unknown) => void; initial?: string | number }) {
  const [value, setValue] = useState(initial === undefined ? '' : String(initial));
  const [touched, setTouched] = useState(false);
  const error = validate(step, value);
  const numeric = step.kind === 'number';
  return (
    <View style={{ flex: 1, paddingTop: 52 }}>
      <Txt v="title">{title}</Txt>
      <Field
        testID="quiz-input" autoFocus voice={step.multiline} value={value} onChangeText={(t) => setValue(numeric ? t.replace(/\D/g, '').slice(0, 3) : t)}
        placeholder={step.placeholder} keyboardType={numeric ? 'number-pad' : 'default'} multiline={step.multiline}
        autoCapitalize={step.id === 'name' || step.id === 'partnerName' || step.id === 'city' || step.id === 'dreamPlace' ? 'words' : 'sentences'}
        autoCorrect={!(step.id === 'name' || step.id === 'partnerName')} maxLength={step.multiline ? 400 : 60}
        canSubmit={!error} onSubmit={(text) => { setTouched(true); submit(text); }} style={{ marginTop: 26 }}
      />
      {touched && error ? <Txt v="small" style={{ marginTop: 10, color: C.rose }}>{error}</Txt> : null}
      {numeric && value.length > 0 && error ? <Txt v="small" testID="quiz-error" style={{ marginTop: 10, color: C.rose }}>{error}</Txt> : null}
    </View>
  );
}

function MultiStep({ step, title, body, submit, initial }: { step: Step; title: string; body?: string; submit: (v: unknown) => void; initial: string[] }) {
  const [picked, setPicked] = useState<string[]>(initial);
  const toggle = (v: string) => setPicked((p) => (p.includes(v) ? p.filter((x) => x !== v) : [...p, v]));
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: 50, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        <Txt v="title">{title}</Txt>
        {body ? <Txt style={{ color: C.muted, marginTop: 8 }}>{body}</Txt> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 26 }}>
          {step.options!.map((o) => (
            <Chip key={o.label} testID={`option-${o.label}`} label={o.label} selected={picked.includes(String(o.value))} onPress={() => toggle(String(o.value))} />
          ))}
        </View>
      </ScrollView>
      <Button testID="quiz-continue" label="Continue" disabled={!picked.length} onPress={() => submit(picked)} />
    </View>
  );
}

function Row({ title, sub, onRemove }: { title: string; sub?: string; onRemove: () => void }) {
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 18, paddingVertical: 10, paddingLeft: 18, paddingRight: 6, flexDirection: 'row', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: F.medium }}>{title}</Txt>
        {sub ? <Txt v="small" style={{ marginTop: 2 }}>{sub}</Txt> : null}
      </View>
      <IconButton name="close" size={18} label={`Remove ${title}`} onPress={onRemove} color={C.muted} />
    </View>
  );
}

function AddRow({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="add" size={20} color={C.fill} /></View>
      <Txt style={{ fontFamily: F.medium }}>{label}</Txt>
    </Pressable>
  );
}

function KidsStep({ title, submit, initial }: { title: string; submit: (v: unknown) => void; initial: Child[] }) {
  const [kids, setKids] = useState<Child[]>(initial);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const ok = name.trim().length > 0 && /^\d{1,2}$/.test(age);
  const add = () => {
    setKids((k) => [...k, { id: `k_${Date.now()}`, name: asName(name), age: Number(age) }]);
    setName(''); setAge(''); setOpen(false);
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: 50, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        <Txt v="title" style={{ marginBottom: 22 }}>{title}</Txt>
        {kids.map((k) => (
          <Row key={k.id} title={k.name} sub={`${k.age} ${k.age === 1 ? 'year' : 'years'} old`} onRemove={() => setKids((list) => list.filter((x) => x.id !== k.id))} />
        ))}
        <AddRow testID="add-child" label="Add a child" onPress={() => setOpen(true)} />
      </ScrollView>
      <Button testID="quiz-continue" label="Continue" disabled={!kids.length} onPress={() => submit(kids)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Your child" testID="child-sheet">
        <Field light testID="child-name" autoFocus placeholder="Name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field light testID="child-age" placeholder="Age" value={age} onChangeText={(t) => setAge(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" style={{ marginTop: 10 }} />
        <Button testID="child-add" kind="dark" label="Add" disabled={!ok} onPress={add} style={{ marginTop: 14 }} />
      </Sheet>
    </View>
  );
}

function PeopleStep({ title, submit, initial }: { title: string; submit: (v: unknown) => void; initial: Person[] }) {
  const [people, setPeople] = useState<Person[]>(initial);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const add = () => {
    setPeople((p) => [...p, { id: `p_${Date.now()}`, name: asName(name), note: note.trim() }]);
    setName(''); setNote(''); setOpen(false);
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: 50, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        <Txt v="title" style={{ marginBottom: 22 }}>{title}</Txt>
        {people.map((p) => (
          <Row key={p.id} title={p.name} sub={p.note || (p.partner ? 'Partner' : undefined)} onRemove={() => setPeople((list) => list.filter((x) => x.id !== p.id))} />
        ))}
        <AddRow testID="add-person" label="Add someone" onPress={() => setOpen(true)} />
      </ScrollView>
      <Button testID="quiz-continue" label={people.length ? 'Continue' : 'Skip'} onPress={() => submit(people)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Someone you love" testID="person-sheet">
        <Field light testID="person-name" autoFocus placeholder="Name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field light testID="person-note" placeholder="Who they are to you" value={note} onChangeText={setNote} style={{ marginTop: 10 }} />
        <Button testID="person-add" kind="dark" label="Add" disabled={!name.trim()} onPress={add} style={{ marginTop: 14 }} />
      </Sheet>
    </View>
  );
}

function ReflectionStep({ text, advance }: { text: string; advance: () => void }) {
  const [phase, setPhase] = useState<'thinking' | 'typing' | 'done'>('thinking');
  const stable = useMemo(() => text, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setTimeout(() => setPhase('typing'), 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingTop: 70 }}>
        {phase === 'thinking' ? <Dots /> : <Typewriter text={stable} onDone={() => setPhase('done')} />}
      </View>
      {phase === 'done' ? <Button testID="quiz-continue" label="Continue" onPress={advance} /> : null}
    </View>
  );
}

/** The app answers back with a line that could only be theirs. */
function YoursBeat({ title, advance }: { title: string; advance: () => void }) {
  const answers = useApp((s) => s.answers);
  const story = useMemo(() => dailyMemory(answers, dateKey(), true), [answers]);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingTop: 22, paddingBottom: 22 }}>
        <Txt v="title">{title}</Txt>
        <Painted category={story.category} seed={story.id} radius={26} style={{ flex: 1, maxHeight: 460, marginTop: 20, padding: 24, justifyContent: 'flex-end' }}>
          <Txt testID="beat-mine" style={{ fontFamily: F.serif, fontSize: 25, lineHeight: 33, letterSpacing: -0.2, color: C.onArt }}>{ownLine(answers, story)}</Txt>
        </Painted>
      </View>
      <Button testID="quiz-continue" label="Continue" onPress={advance} />
    </View>
  );
}

/** Their own routine, in their own numbers. */
function RoutineBeat({ advance }: { advance: () => void }) {
  const answers = useApp((s) => s.answers);
  const at = useApp((s) => s.reminder);
  const r = useMemo(() => routine(dailyMemory(answers, dateKey(), true).minutes, at), [answers, at]);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Orb size={92} />
        <Txt v="title" testID="beat-routine" style={{ textAlign: 'center', marginTop: 26 }}>{r.title}</Txt>
        <Txt style={{ color: C.muted, marginTop: 8, textAlign: 'center' }}>{r.line}</Txt>
      </View>
      <Button testID="quiz-continue" label="Create my memories" onPress={advance} />
    </View>
  );
}

/** Setup: the narrator, chosen by ear. Tapping a voice plays it; the one suggested from the answers starts selected. */
function VoiceStep({ title, advance }: { title: string; advance: () => void }) {
  const answers = useApp((s) => s.answers);
  const auto = useApp((s) => s.voiceAuto);
  const saved = useApp((s) => s.voiceId);
  const suggested = pickNarrator(answers);
  const [picked, setPicked] = useState(auto || !NARRATORS.some((n) => n.id === saved) ? suggested : saved);
  useEffect(() => () => { stopSample(); }, []);
  const choose = (id: string) => {
    setPicked(id);
    preview(narratorById(id));
  };
  const next = () => {
    stopSample();
    // Keeping the suggestion leaves the choice automatic; anything else is the listener's own pick.
    if (picked !== suggested || !auto) useApp.getState().setVoice(picked);
    advance();
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: 22, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
        <Txt v="title" style={{ marginBottom: 10 }}>{title}</Txt>
        {NARRATORS.map((n, i) => <VoiceRow key={n.id} testID={`voice-${n.id}`} n={n} on={n.id === picked} last={i === NARRATORS.length - 1} onPress={() => choose(n.id)} />)}
      </ScrollView>
      <Button testID="quiz-continue" label={`Choose ${narratorById(picked).name}`} onPress={next} />
    </View>
  );
}

/** Setup: what plays underneath. Tapping a sound plays it, and the choice is the player's real setting. */
function SoundStep({ title, advance }: { title: string; advance: () => void }) {
  const picked = useApp((s) => s.soundscape);
  useEffect(() => () => stopSoundscape(), []);
  const choose = (id: string) => {
    useApp.getState().setSoundscape(id);
    if (id === 'none') stopSoundscape();
    else playSoundscape(id);
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: 22, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
        <Txt v="title" style={{ marginBottom: 10 }}>{title}</Txt>
        {SOUNDSCAPES.map((sc, i) => <SoundRow key={sc.id} testID={`sound-${sc.id}`} name={sc.name} icon={sc.icon} on={sc.id === picked} last={i === SOUNDSCAPES.length - 1} onPress={() => choose(sc.id)} />)}
      </ScrollView>
      <Button testID="quiz-continue" label="Continue" onPress={() => { stopSoundscape(); advance(); }} />
    </View>
  );
}

/** Setup: the time of day. Notifications are asked for here, where the reminder is being set, and can be declined. */
function TimeStep({ title, advance }: { title: string; advance: () => void }) {
  const saved = useApp((s) => s.reminder);
  const [picked, setPicked] = useState<DayTime>(saved ?? { hour: 8, minute: 30 });
  const [asking, setAsking] = useState(false);
  const remind = async () => {
    useApp.getState().setReminder(picked);
    setAsking(true);
    await askForNotifications();
    advance();
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingTop: 50 }}>
        <Txt v="title">{title}</Txt>
        <Txt style={{ color: C.muted, marginTop: 8 }}>One gentle nudge a day.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 26 }}>
          {REMINDER_TIMES.map((t) => (
            <Chip key={formatTime(t)} testID={`time-${t.hour}-${t.minute}`} label={formatTime(t)} selected={t.hour === picked.hour && t.minute === picked.minute} onPress={() => setPicked(t)} />
          ))}
        </View>
      </View>
      <Button testID="quiz-continue" label={'Remind me'} busy={asking} onPress={remind} />
      <Button testID="time-skip" kind="ghost" label="Not now" onPress={() => { useApp.getState().setReminder(null); advance(); }} style={{ marginTop: 6 }} />
    </View>
  );
}
