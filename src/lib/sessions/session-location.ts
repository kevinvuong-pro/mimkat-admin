import {
  hasCapturedSessionLocation,
  markSessionLocationCaptured,
} from '@/lib/auth/auth-token-storage';
import { updateCurrentSessionLocation } from '@/services/sessions';

export const collectSessionLocationAfterLogin = async (): Promise<void> => {
  if (typeof window === 'undefined' || hasCapturedSessionLocation() || !navigator.geolocation)
    return;

  const position = await new Promise<GeolocationPosition | undefined>((resolve) => {
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(undefined), {
      timeout: 8_000,
      maximumAge: 60_000,
      enableHighAccuracy: false,
    });
  });

  if (!position) return;

  await updateCurrentSessionLocation({
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  });
  markSessionLocationCaptured();
};
