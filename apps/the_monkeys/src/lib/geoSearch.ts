// Discovery radii for near-me lists. Engine clamps (2, 100) km when radius > 0.
// 0 / omitted / negative = nationwide (no geo filter). Default UI radius is 50.

export const MIN_SEARCH_RADIUS_KM = 2;
export const DEFAULT_SEARCH_RADIUS_KM = 50;
export const MAX_SEARCH_RADIUS_KM = 100;

export const SEARCH_RADIUS_STEPS_KM = [10, 25, 50, 100] as const;

export type GeoPin = { latitude: number; longitude: number };

export type LocationSuggestion = GeoPin & {
  label: string;
};

type KnownLocation = LocationSuggestion & { aliases: string[] };

const KNOWN_LOCATIONS: KnownLocation[] = [
  {
    label: 'Mumbai, Maharashtra, India',
    latitude: 19.076,
    longitude: 72.8777,
    aliases: ['mumbai', 'bombay'],
  },
  {
    label: 'New Delhi, Delhi, India',
    latitude: 28.6139,
    longitude: 77.209,
    aliases: ['new delhi', 'delhi'],
  },
  {
    label: 'Bengaluru, Karnataka, India',
    latitude: 12.9716,
    longitude: 77.5946,
    aliases: ['bengaluru', 'bangalore'],
  },
  {
    label: 'Hyderabad, Telangana, India',
    latitude: 17.385,
    longitude: 78.4867,
    aliases: ['hyderabad'],
  },
  {
    label: 'Chennai, Tamil Nadu, India',
    latitude: 13.0827,
    longitude: 80.2707,
    aliases: ['chennai', 'madras'],
  },
  {
    label: 'Kolkata, West Bengal, India',
    latitude: 22.5726,
    longitude: 88.3639,
    aliases: ['kolkata', 'calcutta'],
  },
  {
    label: 'Pune, Maharashtra, India',
    latitude: 18.5204,
    longitude: 73.8567,
    aliases: ['pune'],
  },
  {
    label: 'Ahmedabad, Gujarat, India',
    latitude: 23.0225,
    longitude: 72.5714,
    aliases: ['ahmedabad'],
  },
  {
    label: 'Jaipur, Rajasthan, India',
    latitude: 26.9124,
    longitude: 75.7873,
    aliases: ['jaipur'],
  },
  {
    label: 'Surat, Gujarat, India',
    latitude: 21.1702,
    longitude: 72.8311,
    aliases: ['surat'],
  },
  {
    label: 'Lucknow, Uttar Pradesh, India',
    latitude: 26.8467,
    longitude: 80.9462,
    aliases: ['lucknow'],
  },
  {
    label: 'Indore, Madhya Pradesh, India',
    latitude: 22.7196,
    longitude: 75.8577,
    aliases: ['indore'],
  },
  {
    label: 'Nagpur, Maharashtra, India',
    latitude: 21.1458,
    longitude: 79.0882,
    aliases: ['nagpur'],
  },
  {
    label: 'Bhopal, Madhya Pradesh, India',
    latitude: 23.2599,
    longitude: 77.4126,
    aliases: ['bhopal'],
  },
  {
    label: 'Gurugram, Haryana, India',
    latitude: 28.4595,
    longitude: 77.0266,
    aliases: ['gurugram', 'gurgaon'],
  },
  {
    label: 'Noida, Uttar Pradesh, India',
    latitude: 28.5355,
    longitude: 77.391,
    aliases: ['noida'],
  },
  {
    label: 'Dehradun, Uttarakhand, India',
    latitude: 30.3165,
    longitude: 78.0322,
    aliases: ['dehradun', 'dehradoon'],
  },
  {
    label: 'Chandigarh, India',
    latitude: 30.7333,
    longitude: 76.7794,
    aliases: ['chandigarh'],
  },
  {
    label: 'Kochi, Kerala, India',
    latitude: 9.9312,
    longitude: 76.2673,
    aliases: ['kochi', 'cochin'],
  },
  {
    label: 'Coimbatore, Tamil Nadu, India',
    latitude: 11.0168,
    longitude: 76.9558,
    aliases: ['coimbatore'],
  },
  {
    label: 'Bhubaneswar, Odisha, India',
    latitude: 20.2961,
    longitude: 85.8245,
    aliases: ['bhubaneswar'],
  },
  {
    label: 'Visakhapatnam, Andhra Pradesh, India',
    latitude: 17.6868,
    longitude: 83.2185,
    aliases: ['visakhapatnam', 'vizag'],
  },
  {
    label: 'Patna, Bihar, India',
    latitude: 25.5941,
    longitude: 85.1376,
    aliases: ['patna'],
  },
  {
    label: 'Vadodara, Gujarat, India',
    latitude: 22.3072,
    longitude: 73.1812,
    aliases: ['vadodara', 'baroda'],
  },
];

export function knownLocationSuggestions(
  query: string,
  limit = 10
): LocationSuggestion[] {
  const normalized = normalizePlaceText(query);
  if (normalized.length < 2) return [];
  return KNOWN_LOCATIONS.filter((location) =>
    location.aliases.some(
      (alias) => alias.startsWith(normalized) || normalized.startsWith(alias)
    )
  )
    .slice(0, limit)
    .map(({ label, latitude, longitude }) => ({
      label,
      latitude,
      longitude,
    }));
}

/** Cosmetic address edits do not invalidate an explicitly selected map pin. */
export function normalizePlaceText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export type NearMeQuery = {
  user_lat?: number;
  user_lng?: number;
  radius?: number;
};

export function clampSearchRadius(radiusKm: number): {
  km: number;
  apply: boolean;
} {
  if (!Number.isFinite(radiusKm) || radiusKm <= 0) {
    return { km: 0, apply: false };
  }
  const km = Math.min(
    MAX_SEARCH_RADIUS_KM,
    Math.max(MIN_SEARCH_RADIUS_KM, Math.round(radiusKm))
  );
  return { km, apply: true };
}

/** Country code is ignored; kept so existing callers do not break. */
export function geoRadiusSteps(_countryCode?: string): number[] {
  return [...SEARCH_RADIUS_STEPS_KM];
}

export function defaultRadiusStepIndex(): number {
  return SEARCH_RADIUS_STEPS_KM.indexOf(DEFAULT_SEARCH_RADIUS_KM);
}

export function isUsablePin(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat !== 0 &&
    lng !== 0
  );
}

export function pinFromCoords(lat?: number, lng?: number): GeoPin | null {
  return isUsablePin(lat, lng) ? { latitude: lat!, longitude: lng! } : null;
}

export function nearMeQuery(opts: {
  lat?: number;
  lng?: number;
  radiusKm: number;
  nationwide?: boolean;
}): NearMeQuery {
  if (opts.nationwide) return {};
  const { km, apply } = clampSearchRadius(opts.radiusKm);
  if (!apply || !isUsablePin(opts.lat, opts.lng)) return {};
  return { user_lat: opts.lat, user_lng: opts.lng, radius: km };
}

const WEAK_ADDRESS_WORDS = new Set([
  'tech',
  'park',
  'parks',
  'campus',
  'mall',
  'plaza',
  'complex',
  'tower',
  'towers',
  'limited',
  'ltd',
  'pvt',
  'private',
  'office',
  'offices',
  'building',
  'phase',
  'sector',
  'block',
  'unit',
]);

const WEAK_GEOCODE_TOKENS = new Set([
  'india',
  'usa',
  'uk',
  'us',
  'in',
  'united states',
  'united kingdom',
]);

function hasCountryHint(s: string): boolean {
  const lower = s.toLowerCase();
  return (
    lower.includes('india') ||
    lower.includes('united states') ||
    lower.includes('united kingdom')
  );
}

function significantHead(segment: string): string {
  const fields = segment.trim().split(/\s+/).filter(Boolean);
  const keep = fields.filter(
    (w) => !WEAK_ADDRESS_WORDS.has(w.replace(/[.,#]/g, '').toLowerCase())
  );
  const words = keep.length ? keep : fields;
  return words.slice(0, 2).join(' ');
}

/** Nominatim misses venue+locality strings; try building+area, then area. */
export function geocodeQueryFallbacks(query: string, near = ''): string[] {
  const loc = query.trim();
  if (!loc) return [];
  const hint = near.trim();
  const out: string[] = [];
  const add = (s: string) => {
    const t = s.trim();
    if (!t) return;
    if (out.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    out.push(t);
  };
  const comma = loc.lastIndexOf(',');
  const last = comma >= 0 ? loc.slice(comma + 1).trim() : '';
  const first = comma >= 0 ? loc.slice(0, comma).trim() : loc;
  const head = significantHead(first);
  const weakLast =
    last.length < 3 || WEAK_GEOCODE_TOKENS.has(last.toLowerCase());
  if (last && last.toLowerCase() !== loc.toLowerCase() && !weakLast) {
    if (head && head.toLowerCase() !== last.toLowerCase()) {
      add(`${head} ${last}`);
      if (hint) add(`${head} ${last}, ${hint}`);
      if (!hasCountryHint(last)) add(`${head} ${last}, India`);
    }
    add(last);
    if (hint) add(`${last}, ${hint}`);
    if (!hasCountryHint(last)) add(`${last}, India`);
  }
  add(loc);
  add(loc.replace(/,/g, ' ').replace(/\s+/g, ' ').trim());
  if (hint) add(`${loc}, ${hint}`);
  if (!hasCountryHint(loc)) add(`${loc}, India`);
  return out;
}

export async function geocodeAddress(
  query: string,
  near?: string
): Promise<GeoPin | null> {
  const q = query.trim();
  if (!q) return null;
  const params = new URLSearchParams({ q });
  if (near?.trim()) params.set('near', near.trim());
  const res = await fetch(`/api/geocode?${params.toString()}`);
  if (!res.ok) return knownLocationSuggestions(q, 1)[0] || null;
  const body = (await res.json()) as { latitude?: number; longitude?: number };
  return (
    pinFromCoords(body.latitude, body.longitude) ||
    knownLocationSuggestions(q, 1)[0] ||
    null
  );
}

export async function suggestLocations(
  query: string,
  near?: string,
  signal?: AbortSignal
): Promise<LocationSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const known = knownLocationSuggestions(q);
  if (known.length) return known;
  const params = new URLSearchParams({ q });
  if (near?.trim()) params.set('near', near.trim());
  const res = await fetch(`/api/geocode/suggest?${params.toString()}`, {
    signal,
  });
  if (!res.ok) return [];
  const body = (await res.json()) as { suggestions?: LocationSuggestion[] };
  return Array.isArray(body.suggestions) ? body.suggestions : [];
}

export async function reverseGeocodeCity(
  latitude: number,
  longitude: number
): Promise<string> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
  });
  const res = await fetch(`/api/geocode/reverse?${params.toString()}`);
  if (!res.ok) return '';
  const body = (await res.json()) as { city?: string };
  return body.city?.trim() || '';
}
