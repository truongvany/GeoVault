/**
 * M14 — Vietnamese Historical Story Voice Narrator (Web Speech API + BGM Ducking).
 * Safe in headless/SSR/Node environments; auto-ducks `musicEngine` while speaking
 * and cleanly cancels speech on unmount or navigation.
 */

import { musicEngine } from './musicEngine';

export type NarrationStatus = 'idle' | 'speaking' | 'paused';
export type NarrationRate = 0.9 | 1.0 | 1.15;

export interface NarrationState {
  supported: boolean;
  hasVietnameseVoice: boolean;
  status: NarrationStatus;
  activeKey: string | null;
  actIndex: number; // 0, 1, 2 for 3-act story or 0 for single passage
  rate: NarrationRate;
}

type Listener = (state: NarrationState) => void;

class StoryNarrator {
  private listeners = new Set<Listener>();
  private status: NarrationStatus = 'idle';
  private activeKey: string | null = null;
  private actIndex = 0;
  private rate: NarrationRate = 1.0;
  private queue: Array<{ actIndex: number; text: string }> = [];
  private queuePos = 0;
  private sessionToken = 0;
  private onActChangeCb: ((actIndex: number) => void) | null = null;
  private onCompleteCb: (() => void) | null = null;
  private voicesBound = false;

  private getSynth(): SpeechSynthesis | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    return window.speechSynthesis;
  }

  private ensureVoiceListener(): void {
    const synth = this.getSynth();
    if (!synth || this.voicesBound) return;
    this.voicesBound = true;
    try {
      synth.addEventListener?.('voiceschanged', () => {
        this.emit();
      });
    } catch {
      // Older browsers may not implement addEventListener on speechSynthesis
    }
  }

  private pickVietnameseVoice(): SpeechSynthesisVoice | null {
    const synth = this.getSynth();
    if (!synth) return null;
    const voices = synth.getVoices?.() ?? [];
    if (voices.length === 0) return null;
    // Prefer high-quality Vietnamese voices (e.g. Microsoft HoaiMy / NamMinh / Google Tiếng Việt)
    const viVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('vi'));
    if (viVoices.length === 0) return null;
    const preferred =
      viVoices.find((v) => /natural|online|google|hoaimy|namminh/i.test(v.name)) ??
      viVoices[0];
    return preferred ?? null;
  }

  getState(): NarrationState {
    this.ensureVoiceListener();
    const synth = this.getSynth();
    const supported = synth !== null && typeof SpeechSynthesisUtterance !== 'undefined';
    const hasVietnameseVoice = supported && this.pickVietnameseVoice() !== null;
    return {
      supported,
      hasVietnameseVoice,
      status: this.status,
      activeKey: this.activeKey,
      actIndex: this.actIndex,
      rate: this.rate,
    };
  }

  subscribe(listener: Listener): () => void {
    this.ensureVoiceListener();
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getState();
    for (const cb of this.listeners) {
      cb(snapshot);
    }
  }

  setRate(rate: NarrationRate): void {
    this.rate = rate;
    this.emit();
  }

  /**
   * Speaks a sequence of acts (e.g. Acts I -> II -> III starting at `startActIndex`).
   */
  speakSequence(
    key: string,
    items: Array<{ actIndex: number; text: string }>,
    options?: {
      onActChange?: (actIndex: number) => void;
      onComplete?: () => void;
    },
  ): boolean {
    const synth = this.getSynth();
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined' || items.length === 0) {
      return false;
    }

    this.stop();
    this.sessionToken++;
    this.activeKey = key;
    this.queue = items;
    this.queuePos = 0;
    this.onActChangeCb = options?.onActChange ?? null;
    this.onCompleteCb = options?.onComplete ?? null;
    this.status = 'speaking';
    this.actIndex = items[0].actIndex;

    musicEngine.setNarrationDucking(true);
    this.emit();
    this.speakCurrent(this.sessionToken);
    return true;
  }

  private speakCurrent(token: number): void {
    if (token !== this.sessionToken) return;
    const synth = this.getSynth();
    if (!synth) return;
    const item = this.queue[this.queuePos];
    if (!item) {
      const doneCb = this.onCompleteCb;
      this.resetIdle();
      doneCb?.();
      return;
    }

    this.actIndex = item.actIndex;
    this.onActChangeCb?.(item.actIndex);
    this.emit();

    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.lang = 'vi-VN';
    utterance.rate = this.rate;
    utterance.pitch = 0.98;
    const voice = this.pickVietnameseVoice();
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onend = () => {
      if (token !== this.sessionToken) return;
      this.queuePos++;
      this.speakCurrent(token);
    };

    utterance.onerror = () => {
      if (token !== this.sessionToken) return;
      this.resetIdle();
    };

    try {
      synth.speak(utterance);
    } catch {
      this.resetIdle();
    }
  }

  pause(): void {
    const synth = this.getSynth();
    if (!synth || this.status !== 'speaking') return;
    try {
      synth.pause();
      this.status = 'paused';
      musicEngine.setNarrationDucking(false);
      this.emit();
    } catch {
      this.stop();
    }
  }

  resume(): void {
    const synth = this.getSynth();
    if (!synth || this.status !== 'paused') return;
    try {
      synth.resume();
      this.status = 'speaking';
      musicEngine.setNarrationDucking(true);
      this.emit();
    } catch {
      this.stop();
    }
  }

  stop(): void {
    this.sessionToken++;
    const synth = this.getSynth();
    if (synth) {
      try {
        synth.cancel();
      } catch {
        // Ignore browser speech cancel error
      }
    }
    this.resetIdle();
  }

  private resetIdle(): void {
    this.status = 'idle';
    this.activeKey = null;
    this.queue = [];
    this.queuePos = 0;
    this.onActChangeCb = null;
    this.onCompleteCb = null;
    musicEngine.setNarrationDucking(false);
    this.emit();
  }
}

export const storyNarrator = new StoryNarrator();
