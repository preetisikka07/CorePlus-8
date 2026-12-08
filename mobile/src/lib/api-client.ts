import * as FileSystem from "expo-file-system";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "corepulse8_bearer_token";

export async function getStoredBearerToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function saveBearerToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch {
    // Ignore SecureStore fallback on web
  }
}

export async function clearBearerToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Ignore
  }
}

export async function apiRequest<T = unknown>(
  baseUrl: string,
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const token = await getStoredBearerToken();
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

export async function registerExpoPushTokenWithBackend(baseUrl: string): Promise<string | null> {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") return null;

    const tokenRes = await Notifications.getExpoPushTokenAsync().catch(() => null);
    const pushToken = tokenRes?.data ?? null;
    if (pushToken) {
      await apiRequest(baseUrl, "/api/devices", {
        method: "POST",
        body: { token: pushToken, platform: Platform.OS },
      });
    }
    return pushToken;
  } catch {
    return null;
  }
}

export async function cacheWeekOfflineManifest(
  weekNumber: number,
  exerciseIds: string[]
): Promise<boolean> {
  try {
    const docDir = (FileSystem as unknown as { documentDirectory?: string }).documentDirectory;
    if (!docDir) return false;
    const manifestPath = `${docDir}corepulse-week-${weekNumber}.json`;
    await FileSystem.writeAsStringAsync(
      manifestPath,
      JSON.stringify({
        weekNumber,
        exerciseIds,
        cachedAt: new Date().toISOString(),
      })
    );
    return true;
  } catch {
    return false;
  }
}
