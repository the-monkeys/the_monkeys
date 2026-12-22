import { NextResponse } from 'next/server';

const NOMINATIM_REVERSE =
  'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&addressdetails=1';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const latitude = Number(url.searchParams.get('lat'));
  const longitude = Number(url.searchParams.get('lng'));

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return NextResponse.json({ error: 'invalid coordinates' }, { status: 400 });
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetch(
      `${NOMINATIM_REVERSE}&lat=${latitude}&lon=${longitude}`,
      {
        signal: ctrl.signal,
        headers: {
          'User-Agent': 'TheMonkeysApp/1.0 (contact@monkeys.com.co)',
          Accept: 'application/json',
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) return NextResponse.json({ city: '' });

    const body = (await res.json()) as {
      address?: {
        city?: string;
        town?: string;
        municipality?: string;
        village?: string;
      };
    };
    const address = body.address || {};
    const city =
      address.city ||
      address.town ||
      address.municipality ||
      address.village ||
      '';
    return NextResponse.json({ city });
  } catch {
    return NextResponse.json({ city: '' });
  } finally {
    clearTimeout(timer);
  }
}
