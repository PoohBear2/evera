import { Story } from '@/logic/stories';
import { Playlist } from '@/store/app';
import { photoFor } from '@/ui/scene';
import { coverOf } from '@/ui/story';

const story = (id: string) => ({ id, title: id, category: 'home', lines: [], minutes: 1, memoryDate: '', place: '' }) as Story;
const list = (id: string, storyIds: string[]) => ({ id, name: id, emoji: '', storyIds }) as Playlist;
const stories = Object.fromEntries(['wish_0', 'wish_1', 'wish_2'].map((id) => [id, story(id)]));

describe('playlist covers', () => {
  it('shows a different photograph on each playlist when it can', () => {
    const lists = [list('a', ['wish_0', 'wish_1']), list('b', ['wish_0', 'wish_1', 'wish_2']), list('c', ['wish_0', 'wish_1', 'wish_2'])];
    const photos = lists.map((l) => photoFor('home', coverOf(l.id, lists, stories)!.id));
    expect(new Set(photos).size).toBe(3);
  });
  it('repeats rather than leaving a cover blank, and has none for an empty playlist', () => {
    const lists = [list('a', ['wish_0']), list('b', ['wish_0']), list('c', []), list('d', ['gone'])];
    expect(coverOf('b', lists, stories)?.id).toBe('wish_0');
    expect(coverOf('c', lists, stories)).toBeUndefined();
    expect(coverOf('d', lists, stories)).toBeUndefined();
  });
});
