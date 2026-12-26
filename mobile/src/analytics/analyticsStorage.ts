import AsyncStorage from "@react-native-async-storage/async-storage";

function webLocalStorage(): Storage | null {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export async function readAnalyticsItem(key: string): Promise<string | null> {
  const web = webLocalStorage();
  if (web) {
    try {
      return web.getItem(key);
    } catch {
      return null;
    }
  }
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function writeAnalyticsItem(key: string, value: string): Promise<void> {
  const web = webLocalStorage();
  if (web) {
    try {
      web.setItem(key, value);
    } catch {
      // ignore quota / private mode
    }
    return;
  }
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

export async function removeAnalyticsItem(key: string): Promise<void> {
  const web = webLocalStorage();
  if (web) {
    try {
      web.removeItem(key);
    } catch {
      // ignore
    }
    return;
  }
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // ignore
  }
}
