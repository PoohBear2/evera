import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { Child, nextStepId, Person, prevStepId, progress, Step, stepById, validate } from '@/logic/quiz';
import { narratorReason, pickNarrator } from '@/logic/narrator';
import { dailyMemory, reflect } from '@/logic/stories';
import { GENERIC_LINE, ownLine, routine, suggestedPriorities } from '@/logic/summary';
import { dateKey, DayTime, formatTime, REMINDER_TIMES } from '@/logic/time';
import { askForNotifications } from '@/services/notifications';
import { playSoundscape, SOUNDSCAPES, stopSoundscape } from '@/services/soundscape';
import { NARRATORS, narratorById, preview, stopSample } from '@/services/voices';
import { afterQuiz } from '@/logic/ownVoice';
import { ownVoiceAvailable } from '@/services/ownVoice';
import { useApp } from '@/store/app';
import { Button, Chip, Dots, Field, IconButton, ProgressBar, Screen, Sheet, Txt, Typewriter } from '@/ui/kit';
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

  return (
    <Screen rose>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <IconButton testID="quiz-back" name="arrow-back" label="Back" onPress={back} />
        <ProgressBar value={progress(stepId, answers)} />
        <View style={{ width: 20 }} />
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
        <ScrollView contentContainerStyle={{ paddingTop: 70, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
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
      return step.id === 'beatYours' ? <ContrastBeat title={title} advance={advance} /> : <RoutineBeat advance={advance} />;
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
    <View style={{ flex: 1, paddingTop: 70 }}>
      <Txt v="title">{title}</Txt>
      <Field
        testID="quiz-input" autoFocus value={value} onChangeText={(t) => setValue(numeric ? t.replace(/\D/g, '').slice(0, 3) : t)}
        placeholder={step.placeholder} keyboardType={numeric ? 'number-pad' : 'default'} multiline={step.multiline}
        autoCapitalize={step.id === 'name' || step.id === 'partnerName' || step.id === 'city' || step.id === 'dreamPlace' ? 'words' : 'sentences'}
        autoCorrect={!(step.id === 'name' || step.id === 'partnerName')} maxLength={step.multiline ? 400 : 60}
        canSubmit={!error} onSubmit={(text) => { setTouched(true); submit(text); }} style={{ marginTop: 34 }}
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
    <View style={{ backgroundColor: C.cardStrong, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: C.line }}>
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
      style={{ height: 58, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: C.faint, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
      <Ionicons name="add" size={18} color={C.text} />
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
    setKids((k) => [...k, { id: `k_${Date.now()}`, name: name.trim(), age: Number(age) }]);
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
      <Sheet visible={open} onClose={() => setOpen(false)} title="Add Child" testID="child-sheet">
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
    setPeople((p) => [...p, { id: `p_${Date.now()}`, name: name.trim(), note: note.trim() }]);
    setName(''); setNote(''); setOpen(false);
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: 50, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        <Txt v="title" style={{ marginBottom: 22 }}>{title}</Txt>
        {people.map((p) => (
          <Row key={p.id} title={p.name} sub={p.note || (p.partner ? 'Partner' : undefined)} onRemove={() => setPeople((list) => list.filter((x) => x.id !== p.id))} />
        ))}
        <AddRow testID="add-person" label="Add a person" onPress={() => setOpen(true)} />
      </ScrollView>
      <Button testID="quiz-continue" label="Continue" disabled={!people.length} onPress={() => submit(people)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Add Person" testID="person-sheet">
        <Field light testID="person-name" autoFocus placeholder="Name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field light testID="person-note" placeholder="Who are they to you?" value={note} onChangeText={setNote} style={{ marginTop: 10 }} />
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
  const finish = () => {
    advance();
    // Ask for a rating at a warm moment, the way the best onboarding flows do.
    StoreReview.isAvailableAsync().then((ok) => { if (ok) StoreReview.requestReview(); }).catch(() => {});
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingTop: 70 }}>
        {phase === 'thinking' ? <Dots /> : <Typewriter text={stable} onDone={() => setPhase('done')} />}
      </View>
      {phase === 'done' ? <Button testID="quiz-continue" label="Continue" onPress={finish} /> : null}
    </View>
  );
}

/** Benefit beat: the same promise every app makes, next to a line that could only be theirs. */
function ContrastBeat({ title, advance }: { title: string; advance: () => void }) {
  const answers = useApp((s) => s.answers);
  const mine = useMemo(() => ownLine(answers, dailyMemory(answers, dateKey())), [answers]);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Txt v="title">{title}</Txt>
        <View style={{ marginTop: 26, padding: 16, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: C.faint }}>
          <Txt v="label">Any affirmation app</Txt>
          <Txt testID="beat-generic" style={{ color: C.muted, marginTop: 6 }}>“{GENERIC_LINE}”</Txt>
        </View>
        <View style={{ marginTop: 12, padding: 16, borderRadius: 18, backgroundColor: C.cardStrong, borderWidth: 1, borderColor: C.accent }}>
          <Txt v="label" style={{ color: C.accent }}>{answers.name ? `Yours, ${answers.name}` : 'Yours'}</Txt>
          <Txt testID="beat-mine" style={{ fontFamily: F.serif, fontSize: 22, lineHeight: 28, marginTop: 6 }}>“{mine}”</Txt>
        </View>
      </View>
      <Button testID="quiz-continue" label="Choose who reads it" onPress={advance} />
    </View>
  );
}

/** Benefit beat: their own routine, in their own numbers. */
function RoutineBeat({ advance }: { advance: () => void }) {
  const answers = useApp((s) => s.answers);
  const at = useApp((s) => s.reminder);
  const r = useMemo(() => routine(answers, dailyMemory(answers, dateKey()).minutes, at), [answers, at]);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Txt v="title" testID="beat-routine">{r.title}</Txt>
        {r.lines.map((l) => <Txt key={l} style={{ color: C.muted, marginTop: 12, fontSize: 17, lineHeight: 25 }}>{l}</Txt>)}
      </View>
      <Button testID="quiz-continue" label="Build my session" onPress={advance} />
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
      <ScrollView contentContainerStyle={{ paddingTop: 30, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
        <Txt v="title">{title}</Txt>
        <Txt style={{ color: C.muted, marginTop: 8, marginBottom: 18 }}>Tap to listen.</Txt>
        {NARRATORS.map((n) => {
          const on = n.id === picked;
          return (
            <Pressable key={n.id} testID={`voice-${n.id}`} accessibilityRole="button" accessibilityLabel={`${n.name}. ${n.blurb}`} accessibilityState={{ selected: on }} onPress={() => choose(n.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: on ? C.cardStrong : C.card, borderRadius: 20, borderWidth: 1, borderColor: on ? C.accent : C.line, padding: 14, marginBottom: 10 }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="play" size={16} color={C.onFill} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: F.bold }}>{n.name}</Txt>
                <Txt v="small">{n.blurb}</Txt>
                {n.id === suggested ? <Txt testID="voice-reason" v="small" style={{ color: C.accent, marginTop: 4 }}>{narratorReason(answers)}</Txt> : null}
              </View>
              {on ? <Ionicons name="checkmark-circle" size={22} color={C.accent} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <Button testID="quiz-continue" label={`Use ${narratorById(picked).name}`} onPress={next} />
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
      <ScrollView contentContainerStyle={{ paddingTop: 30, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
        <Txt v="title">{title}</Txt>
        <Txt style={{ color: C.muted, marginTop: 8, marginBottom: 18 }}>Tap to listen.</Txt>
        {SOUNDSCAPES.map((sc) => {
          const on = sc.id === picked;
          return (
            <Pressable key={sc.id} testID={`sound-${sc.id}`} accessibilityRole="button" accessibilityLabel={sc.name} accessibilityState={{ selected: on }} onPress={() => choose(sc.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: on ? C.cardStrong : C.card, borderRadius: 20, borderWidth: 1, borderColor: on ? C.accent : C.line, padding: 16, marginBottom: 10 }}>
              <Ionicons name={sc.icon} size={20} color={C.text} />
              <Txt style={{ flex: 1, fontFamily: F.medium }}>{sc.name}</Txt>
              {on ? <Ionicons name="checkmark-circle" size={22} color={C.accent} /> : null}
            </Pressable>
          );
        })}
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
        <Txt style={{ color: C.muted, marginTop: 8 }}>One reminder a day. Nothing else.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 26 }}>
          {REMINDER_TIMES.map((t) => (
            <Chip key={formatTime(t)} testID={`time-${t.hour}-${t.minute}`} label={formatTime(t)} selected={t.hour === picked.hour && t.minute === picked.minute} onPress={() => setPicked(t)} />
          ))}
        </View>
      </View>
      <Button testID="quiz-continue" label={`Remind me at ${formatTime(picked)}`} busy={asking} onPress={remind} />
      <Button testID="time-skip" kind="ghost" label="No reminder" onPress={() => { useApp.getState().setReminder(null); advance(); }} style={{ marginTop: 6 }} />
    </View>
  );
}
