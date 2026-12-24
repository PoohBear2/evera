export type SpeakOptions = { voice?: string; speed: number; pitch?: number };
export type Speaker = {
  speak: (text: string, options: SpeakOptions, onDone: () => void, onError?: () => void) => void;
  stop: () => void;
  /** Called once, when the listener leaves. */
  close?: () => void;
};
type Events = { onLine?: (index: number) => void; onEnd?: () => void; onState?: (playing: boolean) => void; onError?: () => void };

/** Reads a story one line at a time so the on-screen text stays in step with the voice. */
export class Narration {
  index = 0;
  playing = false;
  repeat = false;
  speed = 1;
  voice: string | undefined;
  pitch: number | undefined;
  private token = 0;

  constructor(private speaker: Speaker, private lines: string[], private events: Events) {}

  play() {
    if (this.playing || !this.lines.length) return;
    this.setPlaying(true);
    this.speakCurrent();
  }

  pause() {
    if (!this.playing) return;
    this.token++;
    this.speaker.stop();
    this.setPlaying(false);
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  skip(delta: number) {
    this.seek(this.index + delta);
  }

  seek(index: number) {
    this.index = Math.max(0, Math.min(this.lines.length - 1, index));
    this.events.onLine?.(this.index);
    if (this.playing) {
      this.token++;
      this.speaker.stop();
      this.speakCurrent();
    }
  }

  dispose() {
    this.token++;
    this.speaker.stop();
    this.speaker.close?.();
    this.playing = false;
  }

  private setPlaying(on: boolean) {
    this.playing = on;
    this.events.onState?.(on);
  }

  private speakCurrent() {
    const token = ++this.token;
    this.events.onLine?.(this.index);
    this.speaker.speak(this.lines[this.index], { voice: this.voice, speed: this.speed, pitch: this.pitch }, () => {
      if (token !== this.token) return;
      if (this.index < this.lines.length - 1) {
        this.index++;
        this.speakCurrent();
      } else if (this.repeat) {
        this.index = 0;
        this.speakCurrent();
      } else {
        this.index = 0;
        this.setPlaying(false);
        this.events.onEnd?.();
      }
    }, () => {
      // A line that could not be spoken is not a line that was heard: stop here and say so.
      if (token !== this.token) return;
      this.token++;
      this.setPlaying(false);
      this.events.onError?.();
    });
  }
}

export type AudioHandle = {
  play: () => void; pause: () => void; seekTo: (seconds: number) => void; setRate: (rate: number) => void;
  onTime: (cb: (seconds: number, finished: boolean) => void) => void; remove: () => void;
};

/** Plays one recorded narration and keeps the on-screen line in step with the audio clock. */
export class AudioNarration {
  index = 0;
  playing = false;
  repeat = false;
  private rate = 1;

  constructor(private handle: AudioHandle, private starts: number[], private events: Events) {
    handle.onTime((t, finished) => this.tick(t, finished));
  }

  get speed() { return this.rate; }
  set speed(v: number) {
    this.rate = v;
    this.handle.setRate(v);
  }

  play() {
    if (this.playing || !this.starts.length) return;
    this.playing = true;
    this.events.onState?.(true);
    this.events.onLine?.(this.index);
    this.handle.play();
  }

  pause() {
    if (!this.playing) return;
    this.handle.pause();
    this.playing = false;
    this.events.onState?.(false);
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  skip(delta: number) {
    this.seek(this.index + delta);
  }

  seek(index: number) {
    this.index = Math.max(0, Math.min(this.starts.length - 1, index));
    this.handle.seekTo(this.starts[this.index]);
    this.events.onLine?.(this.index);
  }

  dispose() {
    this.playing = false;
    this.handle.pause();
    this.handle.remove();
  }

  private tick(t: number, finished: boolean) {
    if (finished) {
      this.index = 0;
      this.handle.seekTo(0);
      if (this.repeat) {
        this.events.onLine?.(0);
        this.handle.play();
      } else {
        this.playing = false;
        this.events.onState?.(false);
        this.events.onEnd?.();
      }
      return;
    }
    if (!this.playing) return;
    let i = 0;
    while (i < this.starts.length - 1 && this.starts[i + 1] <= t + 0.05) i++;
    if (i !== this.index) {
      this.index = i;
      this.events.onLine?.(i);
    }
  }
}
