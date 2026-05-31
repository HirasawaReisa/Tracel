export type TipWeatherCondition = 'sunny' | 'cloudy' | 'rainy' | 'snowy';

export interface TipWeather {
  temperature: number;
  condition: TipWeatherCondition;
  fetchedAt: number;
  source: 'open-meteo';
}

interface OpenMeteoCurrentResponse {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
}

interface OpenMeteoGeocodeResponse {
  results?: Array<{
    latitude: number;
    longitude: number;
  }>;
}

const cache = new Map<string, TipWeather>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function mapWeatherCode(code: number): TipWeatherCondition {
  if (code === 71 || code === 73 || code === 75 || code === 77 || code === 85 || code === 86) return 'snowy';
  if (
    code === 51 || code === 53 || code === 55 ||
    code === 56 || code === 57 ||
    code === 61 || code === 63 || code === 65 ||
    code === 66 || code === 67 ||
    code === 80 || code === 81 || code === 82 ||
    code === 95 || code === 96 || code === 99
  ) return 'rainy';
  if (code === 1 || code === 2 || code === 3 || code === 45 || code === 48) return 'cloudy';
  return 'sunny';
}

async function fetchByCoords(lat: number, lng: number): Promise<TipWeather> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) return cached;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lng)}` +
    '&current=temperature_2m,weather_code&timezone=auto';
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`weather_api_http_error:${resp.status}`);
  }
  const data = (await resp.json()) as OpenMeteoCurrentResponse;
  const temperature = data.current?.temperature_2m;
  const weatherCode = data.current?.weather_code;
  if (typeof temperature !== 'number' || typeof weatherCode !== 'number') {
    throw new Error('weather_api_invalid_payload');
  }

  const result: TipWeather = {
    temperature: Math.round(temperature),
    condition: mapWeatherCode(weatherCode),
    fetchedAt: now,
    source: 'open-meteo',
  };
  cache.set(key, result);
  return result;
}

async function geocodeCity(city: string): Promise<{ lat: number; lng: number }> {
  const url =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}` +
    '&count=1&language=zh&format=json';
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`weather_geocode_http_error:${resp.status}`);
  }
  const data = (await resp.json()) as OpenMeteoGeocodeResponse;
  const first = data.results?.[0];
  if (!first) {
    throw new Error('weather_geocode_no_result');
  }
  return { lat: first.latitude, lng: first.longitude };
}

export async function getTipWeather(params: {
  lat?: number;
  lng?: number;
  city?: string;
}): Promise<TipWeather | null> {
  if (typeof params.lat === 'number' && typeof params.lng === 'number') {
    return fetchByCoords(params.lat, params.lng);
  }
  if (params.city) {
    const point = await geocodeCity(params.city);
    return fetchByCoords(point.lat, point.lng);
  }
  throw new Error('weather_input_missing_location');
}
