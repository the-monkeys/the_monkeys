import { NextResponse } from 'next/server';

import { knownLocationSuggestions } from '@/lib/geoSearch';

const NOMINATIM =
  'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=10';

type NominatimRow = {
  lat?: string;
  lon?: string;
  display_name?: string;
};

async function searchNominatim(query: string, signal: AbortSignal) {
  const res = await fetch(`${NOMINATIM}&q=${encodeURIComponent(query)}`, {
    signal,
    headers: {
      'User-Agent': 'TheMonkeysApp/1.0 (contact@monkeys.com.co)',
      Accept: 'application/json',
    },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  return (await res.json()) as NominatimRow[];
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get('q')?.trim() || '';
  const near = url.searchParams.get('near')?.trim() || '';
  if (q.length < 2) return NextResponse.json({ suggestions: [] });
  const known = knownLocationSuggestions(q);
  if (known.length) return NextResponse.json({ suggestions: known });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8_000);
  try {
    let rows: NominatimRow[] = [];
    try {
      rows = await searchNominatim(q, ctrl.signal);
      if (!rows.length && near) {
        rows = await searchNominatim(`${q}, ${near}`, ctrl.signal);
      }
    } catch {
      return NextResponse.json({ suggestions: [] });
    }

    const suggestions = rows.flatMap((row) => {
      const latitude = Number(row.lat);
      const longitude = Number(row.lon);
      const label = row.display_name?.trim() || '';
      if (
        !label ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude === 0 ||
        longitude === 0
      ) {
        return [];
      }
      return [{ label, latitude, longitude }];
    });

    return NextResponse.json({ suggestions });
  } finally {
    clearTimeout(timer);
  }
}
