import { activeSteps, applyAnswer, emptyAnswers, nextStepId, prevStepId, progress, STEPS, validate, stepById } from '@/logic/quiz';

const ids = (a = emptyAnswers()) => activeSteps(a).map((s) => s.id);

describe('quiz flow', () => {
  it('starts with name, city, age', () => {
    expect(ids().slice(0, 3)).toEqual(['name', 'city', 'age']);
  });

  it('skips the kids list unless the person has kids', () => {
    let a = applyAnswer(emptyAnswers(), stepById('hasKids'), false);
    expect(ids(a)).not.toContain('kids');
    a = applyAnswer(a, stepById('hasKids'), true);
    expect(ids(a)).toContain('kids');
    expect(nextStepId('hasKids', a)).toBe('kids');
  });

  it('clears kids when the answer flips back to no', () => {
    let a = applyAnswer(emptyAnswers(), stepById('hasKids'), true);
    a = applyAnswer(a, stepById('kids'), [{ id: '1', name: 'Kim', age: 4 }]);
    a = applyAnswer(a, stepById('hasKids'), false);
    expect(a.kids).toEqual([]);
  });

  it('asks about a partner only when partnered', () => {
    const single = applyAnswer(emptyAnswers(), stepById('relationship'), 'single');
    expect(ids(single)).not.toContain('partnerName');
    const partnered = applyAnswer(emptyAnswers(), stepById('relationship'), 'married');
    expect(ids(partnered)).toEqual(expect.arrayContaining(['partnerName', 'partnerNote']));
  });

  it('adds the partner to the people list with their note', () => {
    let a = applyAnswer(emptyAnswers(), stepById('relationship'), 'relationship');
    a = applyAnswer(a, stepById('partnerName'), 'Lexi');
    a = applyAnswer(a, stepById('partnerNote'), 'She makes me laugh');
    expect(a.people).toEqual([expect.objectContaining({ name: 'Lexi', note: 'She makes me laugh', partner: true })]);
    // editing the name later does not duplicate the partner
    a = applyAnswer(a, stepById('partnerName'), 'Alex');
    expect(a.people).toHaveLength(1);
    expect(a.people[0].name).toBe('Alex');
  });

  it('personalises later questions with earlier answers', () => {
    let a = applyAnswer(emptyAnswers(), stepById('name'), 'Mickey');
    a = applyAnswer(a, stepById('relationship'), 'dating');
    a = applyAnswer(a, stepById('partnerName'), 'Lexi');
    expect(stepById('city').title(a)).toContain('Mickey');
    expect(stepById('partnerNote').title(a)).toContain('Lexi');
    expect(stepById('loveFeeling').title(a)).toMatch(/relationship/);
    const single = applyAnswer(a, stepById('relationship'), 'single');
    expect(stepById('loveFeeling').title(single)).toMatch(/love/);
  });

  it('walks forward and back through active steps only', () => {
    const a = applyAnswer(emptyAnswers(), stepById('hasKids'), false);
    expect(nextStepId('hasKids', a)).not.toBe('kids');
    const after = nextStepId('hasKids', a)!;
    expect(prevStepId(after, a)).toBe('hasKids');
    expect(prevStepId('name', a)).toBeNull();
    const last = activeSteps(a).at(-1)!.id;
    expect(nextStepId(last, a)).toBeNull();
  });

  it('reports progress that only increases', () => {
    const a = emptyAnswers();
    const list = activeSteps(a).map((s) => progress(s.id, a));
    expect(list[0]).toBe(0);
    for (let i = 1; i < list.length; i++) expect(list[i]).toBeGreaterThan(list[i - 1]);
    expect(list.at(-1)!).toBeLessThanOrEqual(1);
  });

  it('asks one short question per screen and answers back once', () => {
    expect(STEPS.filter((s) => s.kind === 'reflection')).toHaveLength(1);
    // Two benefit beats, three setup steps; everything else collects an answer.
    expect(STEPS.filter((s) => s.kind === 'beat').map((s) => s.id)).toEqual(['beatYours', 'beatRoutine']);
    expect(STEPS.filter((s) => ['voice', 'sound', 'time'].includes(s.kind)).map((s) => s.id)).toEqual(['voice', 'sound', 'time']);
    expect(STEPS.filter((s) => !['reflection', 'beat', 'voice', 'sound', 'time'].includes(s.kind)).every((s) => !!s.field)).toBe(true);
    const a = { ...emptyAnswers(), name: 'Mickey', partnerName: 'Lexi', dreamPlace: 'Lisbon' };
    STEPS.forEach((s) => expect(s.title(a).split(' ').length).toBeLessThanOrEqual(12));
    expect(activeSteps(emptyAnswers()).length).toBeLessThanOrEqual(20);
  });

  it('uses the dream place in the question about home', () => {
    expect(stepById('home').title({ ...emptyAnswers(), dreamPlace: 'Lisbon' })).toBe('Your home in Lisbon?');
  });
});

describe('quiz validation', () => {
  it('requires a name', () => {
    expect(validate(stepById('name'), '   ')).toBeTruthy();
    expect(validate(stepById('name'), 'Mickey')).toBeNull();
  });
  it('accepts only sensible ages', () => {
    expect(validate(stepById('age'), '0')).toBeTruthy();
    expect(validate(stepById('age'), '12')).toBeTruthy();
    expect(validate(stepById('age'), 'abc')).toBeTruthy();
    expect(validate(stepById('age'), '28')).toBeNull();
    expect(validate(stepById('age'), '121')).toBeTruthy();
  });
  it('lets someone with nobody to add carry on, but asks for one priority', () => {
    expect(validate(stepById('people'), [])).toBeNull();
    expect(validate(stepById('people'), [{ id: '1', name: 'Mum', note: '' }])).toBeNull();
    expect(validate(stepById('priorities'), [])).toBeTruthy();
    expect(validate(stepById('priorities'), ['Love'])).toBeNull();
  });
  it('requires at least one child once the list is shown', () => {
    expect(validate(stepById('kids'), [])).toBeTruthy();
  });
  it('stores the age as a number', () => {
    expect(applyAnswer(emptyAnswers(), stepById('age'), '28').age).toBe(28);
  });
});
