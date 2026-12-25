import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

const VIBRATION_KEY = 'settings_vibration';

export type HapticFeedback = 'light' | 'medium' | 'success' | 'error';

let vibrationEnabled = false;
let preferenceLoaded = false;
let preferencePromise: Promise<boolean> | null = null;
let preferenceRevision = 0;

export function loadVibrationPreference() {
  if (preferencePromise) return preferencePromise;
  const revisionWhenLoading = preferenceRevision;
  preferencePromise = AsyncStorage.getItem(VIBRATION_KEY)
    .then((savedValue) => {
      if (preferenceRevision === revisionWhenLoading) {
        vibrationEnabled = savedValue === null || savedValue === 'true';
        preferenceLoaded = true;
      }
      return vibrationEnabled;
    })
    .catch((error: unknown) => {
      console.error('[haptics] Could not load vibration preference', error);
      if (preferenceRevision === revisionWhenLoading) {
        vibrationEnabled = false;
        preferenceLoaded = true;
      }
      return vibrationEnabled;
    });
  return preferencePromise;
}

export async function setVibrationPreference(enabled: boolean) {
  preferenceRevision += 1;
  vibrationEnabled = enabled;
  preferenceLoaded = true;
  preferencePromise = Promise.resolve(enabled);
  try {
    await AsyncStorage.setItem(VIBRATION_KEY, String(enabled));
  } catch (error) {
    console.error('[haptics] Could not save vibration preference', error);
  }
}

export async function triggerHaptic(feedback: HapticFeedback = 'light') {
  if (!preferenceLoaded) await loadVibrationPreference();
  if (!vibrationEnabled) return;

  try {
    if (feedback === 'success' || feedback === 'error') {
      await Haptics.notificationAsync(
        feedback === 'success'
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Error,
      );
      return;
    }

    await Haptics.impactAsync(
      feedback === 'medium'
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light,
    );
  } catch (error) {
    console.warn('[haptics] Feedback could not be played', error);
  }
}
