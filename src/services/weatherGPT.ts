import { ChatResponse } from '../types/chat';

export interface LocationPayload {
  lat?: number | null;
  lng?: number | null;
  cityName?: string;
}

export interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

/** Non-identifying profile fields only. Never send name, phone or email. */
export interface UserContext {
  occupation?: string;
  age_band?: string;
  interests?: string[];
}

/** An error whose message is safe and useful to show to the user as is. */
class UserFacingError extends Error {}

export function ageToBand(age?: number | null): string | undefined {
  if (age == null || !Number.isFinite(age) || age <= 0) return undefined;
  if (age < 18) return 'under 18';
  if (age < 25) return '18-24';
  if (age < 40) return '25-39';
  if (age < 60) return '40-59';
  return '60+';
}

export async function sendMessage(
  conversationId: string,
  message: string,
  location?: LocationPayload,
  temperatureUnit: 'celsius' | 'fahrenheit' = 'celsius',
  history?: HistoryTurn[],
  userContext?: UserContext,
  responseLanguage?: string,
): Promise<string> {
  try {
    const rawUrl = import.meta.env.VITE_BACKEND_URL || "https://weathergptbackend-six.vercel.app";
    const BASE_URL = rawUrl.replace(/\/+$/, "");

    const payload: Record<string, any> = {
      conversation_id: conversationId,
      message: message,
    };

    if (location?.lat != null && location?.lng != null) {
      payload.latitude = location.lat;
      payload.longitude = location.lng;
    }
    if (location?.cityName) {
      payload.city_name = location.cityName;
    }
    payload.temperature_unit = temperatureUnit;
    if (history && history.length > 0) {
      payload.history = history;
    }
    if (userContext && (userContext.occupation || userContext.age_band || (userContext.interests && userContext.interests.length))) {
      payload.user_context = userContext;
    }

    if (responseLanguage && responseLanguage !== 'en-US') {
      payload.response_language = responseLanguage;
    }

    const response = await fetch(`${BASE_URL}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (response.status === 429) {
      // The back end sends a readable reason (daily model limit or too many requests).
      let detail = 'WeatherLY is busy right now. Please try again in a little while.';
      try {
        const body = await response.json();
        if (typeof body?.detail === 'string') detail = body.detail;
      } catch { /* keep default */ }
      throw new UserFacingError(detail);
    }
    if (!response.ok) {
      throw new Error(`Server returned HTTP ${response.status}`);
    }

    const data: ChatResponse = await response.json();
    return data.reply;
  } catch (error) {
    console.error('WeatherLY API Error:', error);
    if (error instanceof UserFacingError) throw error;
    throw new Error("WeatherLY couldn't reach the weather service right now. Please try again.");
  }
}