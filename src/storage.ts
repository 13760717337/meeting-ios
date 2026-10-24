import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Session } from './types';

const STORAGE_KEY = 'meeting-transcriber/sessions/v1';

export async function loadSessions(): Promise<Session[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is Session =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Session).id === 'string' &&
        typeof (item as Session).transcript === 'string'
    );
  } catch {
    return [];
  }
}

async function writeSessions(sessions: Session[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
}

export async function saveSession(session: Session): Promise<void> {
  const sessions = await loadSessions();
  sessions.unshift(session);
  await writeSessions(sessions);
}

export async function deleteSession(id: string): Promise<void> {
  const sessions = await loadSessions();
  await writeSessions(sessions.filter((s) => s.id !== id));
}
