interface Session {
  id: string;
  createdAt: string;
  expiresAt: string;
  ipAddress: string;
  deviceName: string;
  deviceType: string;
  isCurrent: boolean;
  lastUsedAt: string;
  latitude: null | number;
  location: null | string;
  longitude: null | number;
  absoluteExpiresAt?: string;
}

export type { Session };
