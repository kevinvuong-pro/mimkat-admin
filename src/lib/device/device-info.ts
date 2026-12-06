interface UserAgentData {
  getHighEntropyValues: (
    hints: string[],
  ) => Promise<{ model?: string; platform?: string; mobile?: boolean }>;
}

let cachedDeviceHeadersPromise: Promise<Record<string, string>> | null = null;

const getDeviceHeaders = (): Promise<Record<string, string>> => {
  if (typeof navigator === 'undefined') return Promise.resolve({});
  if (cachedDeviceHeadersPromise) return cachedDeviceHeadersPromise;

  const userAgentData = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
  if (!userAgentData) return Promise.resolve({});

  cachedDeviceHeadersPromise = userAgentData
    .getHighEntropyValues(['model'])
    .then((data): Record<string, string> => (data.model ? { 'X-Device-Model': data.model } : {}))
    .catch((error): Record<string, string> => {
      console.warn('Unable to read device model from User-Agent Client Hints', error);
      return {};
    });

  return cachedDeviceHeadersPromise;
};

export { getDeviceHeaders };
