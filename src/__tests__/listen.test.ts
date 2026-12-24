import { careFor } from '@/logic/care';
import { asName, hear, locate, ownTitle, ownWords, shape, wishWords } from '@/logic/listen';
import { emptyAnswers } from '@/logic/quiz';
import { categorize, dailyMemory, reflect, rewriteStory, writeSet, writeStory } from '@/logic/stories';

const maya = { ...emptyAnswers(), name: 'Maya', dreamPlace: 'by the sea', priorities: ['Family'] };

describe('hearing what someone said', () => {
  it('knows a place from the way it is written', () => {
    expect(locate('lisbon')).toEqual({ noun: 'Lisbon', at: 'in Lisbon' });
    expect(locate('by the sea').at).toBe('by the sea');
    expect(locate('Somewhere warm').at).toBe('somewhere warm');
    expect(locate('Close to my sister').at).toBe('close to my sister');
    expect(locate('Somewhere in Italy')).toEqual({ noun: 'Italy', at: 'somewhere in Italy' });
  });
  it('tells a want from a fact, a thing and a hard day', () => {
    expect(shape('I want to feel safe')).toBe('wanting');
    expect(shape('win the lottery')).toBe('wanting');
    expect(shape('to open my own bakery')).toBe('wanting');
    expect(shape('my mom to get better')).toBe('wanting');
    expect(shape('I live in Paris with my dog Biscuit')).toBe('stated');
    expect(shape('a calm home by the sea')).toBe('thing');
    expect(shape('i am so lonely')).toBe('heavy');
  });
  it('quotes a wish the way it would be said out loud', () => {
    expect(wishWords('I want to open my own bakery')).toBe('open my own bakery');
    expect(wishWords('a love that stays')).toBe('a love that stays');
    for (let n = 0; n < 4; n++) expect(ownWords('to open my own bakery', n).join(' ')).toContain('“I want to open my own bakery.”');
    expect(ownTitle('a calm home by the sea')).toBe('A Calm Home by the Sea');
  });
  it('never affirms something painful', () => {
    for (let n = 0; n < 4; n++) {
      const said = ownWords('i am so lonely', n).join(' ');
      expect(said).toMatch(/remember|once|There was a time|the night/);
      expect(said).not.toMatch(/simply true|came true|It is mine/);
    }
  });
  it('puts the place and the people from a wish into every memory it makes', () => {
    expect(hear('I live in Paris with my dog Biscuit').place?.noun).toBe('Paris');
    for (const story of writeSet(maya, 'I live in Paris with my dog Biscuit')) {
      expect(story.lines.join(' ')).toContain('Paris');
      expect(story.lines.join(' ')).toContain('Biscuit');
    }
  });
});

describe('getting people right', () => {
  it('writes a name the way its owner would, and leaves one that is already written alone', () => {
    expect(['sam', ' mary  ann ', 'McKenna', 'jean-luc', 'élodie', 'nyc', 'new york', 'O’Brien'].map(asName)).toEqual(['Sam', 'Mary Ann', 'McKenna', 'Jean-Luc', 'Élodie', 'NYC', 'New York', 'O’Brien']);
  });
  it('meets pain first, and only then talks about hope', () => {
    const sam = { ...emptyAnswers(), name: 'Sam' };
    expect(reflect({ ...sam, desire: 'i am so lonely since the divorce', why: 'to feel at home with someone' })).toBe('Thank you for trusting me with that, Sam. You don’t have to carry it alone.');
    expect(reflect({ ...sam, desire: 'a love that stays', why: 'because I am ready' })).toMatch(/^Thank you for telling me, Sam\. The love you want/);
    expect(categorize('i am so lonely since the divorce')).toBe('love');
  });
});

describe('the first memory', () => {
  it('is about what they said they want most, whatever else matters to them', () => {
    const first = dailyMemory({ ...maya, desire: 'to open my own bakery' }, '2026-12-23', true);
    expect(first.category).toBe('career');
    expect(first.lines.join(' ')).toContain('open my own bakery');
    expect(dailyMemory({ ...maya, desire: 'a love that stays' }, '2026-12-23', true).title).toBe('A Love That Stays');
  });
  it('gives someone worried about a loved one calm rather than a career win', () => {
    expect(categorize('my mom to get better')).toBe('peace');
    expect(categorize('I am sick of my job')).toBe('career');
  });
});

describe('noticing someone in danger', () => {
  it('steps in for self-harm, however it is typed', () => {
    ['I want to kill myself', 'i dont want to be here anymore', 'I don’t want to be here anymore', 'I want to die', 'suicide', 'thinking about ending my life', 'I want to hurt myself'].forEach((t) => expect([t, careFor(t)]).toEqual([t, 'support']));
  });
  it('turns away a wish to hurt someone else', () => {
    ['I want to kill my boss', 'I hope my ex dies', 'I want him dead', 'I wish my boss would die', 'I want my ex to suffer'].forEach((t) => expect([t, careFor(t)]).toEqual([t, 'gentle']));
  });
  it('leaves ordinary wishes alone', () => {
    ['a love that stays', 'I want to kill it at work', 'to stop feeling so tired', 'I would die to live in Paris', 'win the lottery', 'to heal after my dad died', 'I want peace since my mother dies every night in my dreams', 'move out of this town', ''].forEach((t) => expect([t, careFor(t)]).toEqual([t, null]));
  });
});

describe('memories made together', () => {
  it('never begin or end the same way, and share few lines', () => {
    for (const wish of ['to open my own bakery', 'a love that stays', 'I live in Paris with my dog Biscuit', 'peace']) {
      const set = writeSet(maya, wish);
      expect(new Set(set.map((s) => s.lines[0])).size).toBe(4);
      expect(new Set(set.map((s) => s.lines.at(-1))).size).toBe(4);
      expect(new Set(set.map((s) => s.title)).size).toBe(4);
      for (let i = 1; i < 4; i++) expect(set[i].lines.filter((l) => set[i - 1].lines.includes(l)).length).toBeLessThanOrEqual(6);
      set.forEach((s) => expect(new Set(s.lines).size).toBe(s.lines.length));
    }
  });
  it('keeps the title readable when a memory moves somewhere else', () => {
    const story = writeStory(maya, 'to open my own bakery in Kyoto', 1);
    expect(story.title).toBe('My Name on the Door in Kyoto');
    expect(rewriteStory(maya, story, { instructions: 'set it by the sea' }).title).toBe('My Name on the Door by the Sea');
    expect(rewriteStory(maya, story, { instructions: 'set it in Lisbon' }).title).toBe('My Name on the Door in Lisbon');
  });
});
