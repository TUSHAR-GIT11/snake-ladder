import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export const SOUND_KEY = 'settings_sound';

let soundEnabled = true;
let preferenceLoaded = false;
let preferencePromise: Promise<boolean> | null = null;
let preferenceRevision = 0;
let audioPlayer: AudioPlayer | null = null;
let audioModePromise: Promise<void> | null = null;
const stepAudioPlayers = new Map<AudioPlayer, () => void>();
const pendingStepSounds = new Set<Promise<void>>();
let stepSoundGeneration = 0;

const STEP_SOUND_DURATION_MS = 600;

function configureAudioMode() {
  if (!audioModePromise) {
    audioModePromise = setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    }).catch((error: unknown) => {
      audioModePromise = null;
      throw error;
    });
  }
  return audioModePromise;
}

export function loadSoundPreference() {
  if (preferencePromise) return preferencePromise;
  const revisionWhenLoading = preferenceRevision;
  preferencePromise = AsyncStorage.getItem(SOUND_KEY)
    .then((savedValue) => {
      if (preferenceRevision === revisionWhenLoading) {
        soundEnabled = savedValue === null || savedValue === 'true';
        preferenceLoaded = true;
      }
      return soundEnabled;
    })
    .catch((error: unknown) => {
      console.error('[sound] Could not load sound preference', error);
      if (preferenceRevision === revisionWhenLoading) {
        soundEnabled = true;
        preferenceLoaded = true;
      }
      return soundEnabled;
    });
  return preferencePromise;
}

export async function setSoundPreference(enabled: boolean) {
  preferenceRevision += 1;
  soundEnabled = enabled;
  preferenceLoaded = true;
  preferencePromise = Promise.resolve(enabled);
  if (!enabled) {
    stopDiceRollSound();
    stopStepSound();
  }
  try {
    await AsyncStorage.setItem(SOUND_KEY, String(enabled));
  } catch (error) {
    console.error('[sound] Could not save sound preference', error);
  }
}

export function stopDiceRollSound() {
  if (!audioPlayer) return;
  try {
    audioPlayer.pause();
    void audioPlayer.seekTo(0);
  } catch (error) {
    console.warn('[sound] Dice-roll sound could not be stopped', error);
  }
}

export function stopStepSound() {
  stepSoundGeneration += 1;
  for (const stopPlayer of stepAudioPlayers.values()) stopPlayer();
}

export async function waitForStepSounds() {
  while (pendingStepSounds.size > 0) {
    await Promise.all([...pendingStepSounds]);
  }
}

export async function playDiceRollSound() {
  if (!preferenceLoaded) await loadSoundPreference();
  if (!soundEnabled) return;

  try {
    await configureAudioMode();
    if (!audioPlayer) {
      audioPlayer = createAudioPlayer(require('../../assets/sounds/dice_roll_sound.wav'));
    }
    audioPlayer.seekTo(0);
    audioPlayer.play();
    setTimeout(() => {
      stopDiceRollSound();
    }, 700);
  } catch (error) {
    console.warn('[sound] Dice-roll sound could not be played', error);
  }
}

export async function playStepSound() {
  if (!preferenceLoaded) await loadSoundPreference();
  if (!soundEnabled) return;

  const generation = stepSoundGeneration;
  let resolvePlayback!: () => void;
  const playback = new Promise<void>((resolve) => {
    resolvePlayback = resolve;
  });
  pendingStepSounds.add(playback);

  try {
    await configureAudioMode();
    if (!soundEnabled || generation !== stepSoundGeneration) return;

    const player = createAudioPlayer(require('../../assets/sounds/steps.wav'));
    await new Promise<void>((resolve) => {
      let timeout: ReturnType<typeof setTimeout>;
      const finish = (stop = false) => {
        clearTimeout(timeout);
        stepAudioPlayers.delete(player);
        if (stop) {
          try {
            player.pause();
          } catch (error) {
            console.warn('[sound] Step sound could not be stopped', error);
          }
        }
        try {
          player.release();
        } catch (error) {
          console.warn('[sound] Step sound player could not be released', error);
        }
        resolve();
      };
      stepAudioPlayers.set(player, () => finish(true));
      timeout = setTimeout(() => finish(), STEP_SOUND_DURATION_MS);
      try {
        void player.seekTo(0).then(() => {
          if (!soundEnabled || generation !== stepSoundGeneration) {
            finish();
            return;
          }
          player.play();
        }).catch((error: unknown) => {
          console.warn('[sound] Step sound could not seek to start', error);
          finish();
        });
      } catch (error) {
        stepAudioPlayers.delete(player);
        clearTimeout(timeout);
        player.release();
        throw error;
      }
    });
  } catch (error) {
    console.warn('[sound] Step sound could not be played', error);
  } finally {
    pendingStepSounds.delete(playback);
    resolvePlayback();
  }
}
