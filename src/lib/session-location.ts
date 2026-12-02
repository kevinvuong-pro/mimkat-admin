import { apiClient } from '@/lib/api-client';
import { handleApiError } from '@/lib/error-handler';
import { hasCapturedSessionLocation, markSessionLocationCaptured } from '@/lib/auth-token-storage';

export const collectSessionLocationAfterLogin = async (): Promise<void> => {
  if (typeof window === 'undefined' || hasCapturedSessionLocation() || !navigator.geolocation)
    return;

  const position = await new Promise<GeolocationPosition | undefined>((resolve) => {
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(undefined), {
      enableHighAccuracy: false,
      maximumAge: 60_000,
      timeout: 8_000,
    });
  });

  if (!position) return;

  try {
    await apiClient.put('/users/sessions/current/location', {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
    markSessionLocationCaptured();
  } catch (error) {
    throw handleApiError(error);
  }
};
