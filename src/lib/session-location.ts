import { apiClient } from '@/lib/api-client';
import { handleApiError } from '@/lib/error-handler';

export const collectSessionLocationAfterLogin = async (): Promise<void> => {
  if (typeof window === 'undefined' || !navigator.geolocation) return;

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
  } catch (error) {
    throw handleApiError(error);
  }
};
