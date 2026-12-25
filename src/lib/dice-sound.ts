import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export const SOUND_KEY = 'settings_sound';

let soundEnabled = true;
let preferenceLoaded = false;
let preferencePromise: Promise<boolean> | null = null;
let preferenceRevision = 0;
let audioPlayer: AudioPlayer | null = null;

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
  if (!enabled) stopDiceRollSound();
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

export async function playDiceRollSound() {
  if (!preferenceLoaded) await loadSoundPreference();
  if (!soundEnabled) return;

  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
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
