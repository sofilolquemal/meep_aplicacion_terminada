import type {Esp32Config} from '../types/meep';

const ESP32_CONFIG_KEY = 'meep.esp32.config.v1';

export const DEFAULT_ESP32_CONFIG: Esp32Config = {
  url: 'http://192.168.4.1/',
  ssid: 'ESP32_Pantalla',
  password: '12345678',
};

export function normalizeEsp32Url(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_ESP32_CONFIG.url;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;
  return withProtocol.endsWith('/') ? withProtocol : `${withProtocol}/`;
}

export function loadEsp32Config(): Esp32Config {
  try {
    const raw = localStorage.getItem(ESP32_CONFIG_KEY);
    if (!raw) return DEFAULT_ESP32_CONFIG;
    const parsed = JSON.parse(raw) as Partial<Esp32Config>;
    return {
      url: parsed.url
        ? normalizeEsp32Url(parsed.url)
        : DEFAULT_ESP32_CONFIG.url,
      ssid: parsed.ssid?.trim() || DEFAULT_ESP32_CONFIG.ssid,
      password: parsed.password?.trim() || DEFAULT_ESP32_CONFIG.password,
    };
  } catch {
    return DEFAULT_ESP32_CONFIG;
  }
}

export function saveEsp32Config(config: Esp32Config): Esp32Config {
  const normalized: Esp32Config = {
    url: normalizeEsp32Url(config.url),
    ssid: config.ssid.trim() || DEFAULT_ESP32_CONFIG.ssid,
    password: config.password.trim() || DEFAULT_ESP32_CONFIG.password,
  };
  try {
    localStorage.setItem(ESP32_CONFIG_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export interface Esp32Reading {
  ph: number | null;
  temperatura: number | null;
  rawText: string;
}

/**
 * Extrae valores de pH (0-14) y temperatura opcional desde el texto recibido por
 * el ESP32 (página http://192.168.4.1/ o endpoint /datos).
 */
export function parseEsp32Text(raw: string): Esp32Reading {
  const text = raw.trim();
  if (!text) {
    return {ph: null, temperatura: null, rawText: ''};
  }

  // 1. Formato JSON: {"ph": 6.72, "temp": 4.2}
  if (text.startsWith('{')) {
    try {
      const json = JSON.parse(text) as {
        ph?: unknown;
        pH?: unknown;
        temp?: unknown;
        temperatura?: unknown;
      };
      const rawPh = json.ph ?? json.pH;
      const rawTemp = json.temp ?? json.temperatura;
      const ph = rawPh !== undefined ? Number(rawPh) : null;
      const temperatura = rawTemp !== undefined ? Number(rawTemp) : null;
      return {
        ph:
          ph !== null && Number.isFinite(ph) && ph >= 0 && ph <= 14
            ? Number(ph.toFixed(2))
            : null,
        temperatura:
          temperatura !== null &&
          Number.isFinite(temperatura) &&
          temperatura >= -20 &&
          temperatura <= 100
            ? Number(temperatura.toFixed(1))
            : null,
        rawText: text,
      };
    } catch {
      // sigue con otros formatos
    }
  }

  const normalized = text.replace(/,/g, '.');

  // 2. Texto etiquetado ("pH: 6.72", "PH=6.72 T:4.5") o número directo ("6.72")
  const phMatch =
    normalized.match(/ph\s*[:=]?\s*(-?\d+(?:\.\d+)?)/i) ||
    normalized.match(/^(-?\d+(?:\.\d+)?)$/) ||
    normalized.match(/(-?\d+(?:\.\d+)?)/);

  const tempMatch = normalized.match(
    /(?:t(?:emp(?:eratura)?)?|°c|c)\s*[:=]?\s*(-?\d+(?:\.\d+)?)/i,
  );

  if (phMatch) {
    const ph = Number(phMatch[1]);
    const temperatura = tempMatch ? Number(tempMatch[1]) : null;
    if (Number.isFinite(ph) && ph >= 0 && ph <= 14) {
      return {
        ph: Number(ph.toFixed(2)),
        temperatura:
          temperatura !== null &&
          Number.isFinite(temperatura) &&
          temperatura >= -20 &&
          temperatura <= 100
            ? Number(temperatura.toFixed(1))
            : null,
        rawText: text,
      };
    }
  }

  return {ph: null, temperatura: null, rawText: text};
}

/**
 * Intenta consultar directamente /datos en el ESP32 (ej. http://192.168.4.1/datos).
 * Si el navegador bloquea la petición por HTTPS (Mixed Content) o CORS del ESP32,
 * devuelve un error descriptivo para guiar al usuario a abrir el enlace directo.
 */
export async function fetchEsp32Datos(
  baseUrl: string,
  timeoutMs = 2600,
): Promise<Esp32Reading> {
  const cleanBase = normalizeEsp32Url(baseUrl);
  const endpoint = `${cleanBase}datos`;

  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    cleanBase.startsWith('http://')
  ) {
    throw new Error(
      'El navegador bloquea lecturas automáticas HTTP desde un sitio HTTPS. Abre el enlace directo de tu ESP32 para ver la lectura y escríbela abajo.',
    );
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`El ESP32 respondió con estado ${res.status}.`);
    }
    const text = await res.text();
    const parsed = parseEsp32Text(text);
    if (parsed.ph === null) {
      throw new Error(
        `El ESP32 respondió "${text.trim() || 'sin datos'}", pero aún no incluye un valor de pH válido (0–14).`,
      );
    }
    return parsed;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'No hubo respuesta desde 192.168.4.1. Verifica estar conectado al Wi-Fi ESP32_Pantalla o abre el enlace directo.',
      );
    }
    if (
      err instanceof Error &&
      (err.message.includes('Failed to fetch') ||
        err.message.includes('NetworkError') ||
        err.message.includes('Load failed'))
    ) {
      throw new Error(
        'No se pudo leer automáticamente desde /datos (puede deberse a Wi-Fi o política CORS del navegador). Abre el enlace directo a http://192.168.4.1/ y registra el valor abajo.',
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}
