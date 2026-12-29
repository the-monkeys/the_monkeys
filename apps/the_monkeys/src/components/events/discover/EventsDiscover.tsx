'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { EventGridCard } from '@/components/events/EventGridCard';
import type { RadiusChoice } from '@/components/geo/RadiusChips';
import { GroupGridCard } from '@/components/groups/GroupGridCard';
import Icon from '@/components/icon';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  EVENTS_ROUTE,
  GROUPS_ROUTE,
  LOGIN_ROUTE,
} from '@/constants/routeConstants';
import { useEventList } from '@/hooks/events/useEventQueries';
import { useGroupList } from '@/hooks/groups/useGroupQueries';
import { useIPLocation } from '@/hooks/useIPLocation';
import {
  directoryFilters,
  directoryHasNext,
  directoryHref,
  directoryPage,
  directorySnapshot,
} from '@/lib/directoryPageData';
import { EVENT_CATEGORIES } from '@/lib/eventCategories';
import {
  isEventEnded,
  parseEventTime,
  uniqueSeriesEvents,
} from '@/lib/eventTime';
import {
  defaultRadiusStepIndex,
  geoRadiusSteps,
  geocodeAddress,
  isUsablePin,
  nearMeQuery,
  reverseGeocodeCity,
  suggestLocations,
} from '@/lib/geoSearch';
import type { LocationSuggestion } from '@/lib/geoSearch';
import { absoluteUrl, faqPage } from '@/lib/seo';
import { EventItem, ListFilters } from '@/services/events/eventTypes';
import { Button } from '@the-monkeys/ui/atoms/button';
import { Input } from '@the-monkeys/ui/atoms/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@the-monkeys/ui/atoms/select';

const FAQS: { q: string; a: string }[] = [
  {
    q: 'How do I join an event?',
    a: 'Open any event and hit RSVP. Free events confirm instantly; paid events take you through secure checkout.',
  },
  {
    q: 'How do I start my own community?',
    a: 'Create a group, set your topic and city, then publish. You can host recurring events and manage members from your dashboard.',
  },
  {
    q: 'Are events online or in person?',
    a: 'Both. Use the Online, In person, and Hybrid filters to find the format that fits you.',
  },
  {
    q: 'Is it free to attend?',
    a: 'Many meetups are free. Paid events show the price up front, with no hidden fees at checkout.',
  },
];

// -----------------------------------------------------------------------------
// Small presentational helpers
// -----------------------------------------------------------------------------

function SectionHeader({
  eyebrow,
  title,
  action,
  subtitle,
  compact = false,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? 'mb-5 grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center'
          : 'mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between'
      }
    >
      <div className={compact ? 'min-w-0' : 'shrink-0'}>
        {eyebrow && (
          <p className='font-inter text-[11px] font-bold uppercase tracking-[0.2em] text-brand-orange'>
            {eyebrow}
          </p>
        )}
        <h2
          className={
            compact
              ? 'mt-1 font-newsreader text-xl font-bold leading-tight text-text-light dark:text-text-dark sm:text-2xl xl:text-[1.35rem] 2xl:text-2xl'
              : 'mt-1 font-newsreader text-2xl font-bold text-text-light dark:text-text-dark sm:text-3xl'
          }
        >
          {title}
        </h2>
        {subtitle && <div className='mt-1'>{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

function GridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className='overflow-hidden rounded-xl border border-border-light dark:border-border-dark/40'
        >
          <div className='aspect-[16/9] animate-pulse bg-gray-100 dark:bg-gray-800' />
          <div className='space-y-2 p-4'>
            <div className='h-3 w-1/3 animate-pulse rounded bg-gray-100 dark:bg-gray-800' />
            <div className='h-4 w-4/5 animate-pulse rounded bg-gray-100 dark:bg-gray-800' />
            <div className='h-3 w-1/2 animate-pulse rounded bg-gray-100 dark:bg-gray-800' />
          </div>
        </div>
      ))}
    </div>
  );
}

const EventGrid = memo(function EventGrid({
  events,
  updating,
  className,
  sidebar,
}: {
  events: EventItem[];
  updating?: boolean;
  className?: string;
  sidebar?: React.ReactNode;
}) {
  return (
    <div className='relative max-w-5xl' aria-busy={updating || undefined}>
      {updating && (
        <p className='mb-3 font-inter text-sm text-gray-500'>Updating…</p>
      )}
      <div
        className={`grid grid-cols-1 gap-5 sm:grid-cols-2 ${className || 'lg:grid-cols-3 xl:grid-cols-4'} ${
          updating ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        {uniqueSeriesEvents(events)
          .slice(0, 2)
          .map((event) => (
            <EventGridCard key={event.id || event.slug} event={event} />
          ))}
        {sidebar}
        {uniqueSeriesEvents(events)
          .slice(2)
          .map((event) => (
            <EventGridCard key={event.id || event.slug} event={event} />
          ))}
      </div>
    </div>
  );
});

function distanceBetweenKm(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number
) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(latitudeB - latitudeA);
  const longitudeDelta = radians(longitudeB - longitudeA);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(latitudeA)) *
      Math.cos(radians(latitudeB)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function matchesEventLocation(event: EventItem, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  const haystack = [
    event.location,
    event.venue?.name,
    event.venue?.address_line1,
    event.venue?.address_line2,
    event.venue?.city,
    event.venue?.region,
    event.venue?.country,
    event.venue?.postal_code,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  if (!haystack) return false;
  if (haystack.includes(normalized)) return true;
  const tokens = normalized.split(/[\s,]+/).filter(Boolean);
  return tokens.length > 1 && tokens.every((token) => haystack.includes(token));
}

function filterAndSortEvents({
  events,
  query,
  tag,
  type,
  date,
  sort,
  location,
  filterByLocation,
  latitude,
  longitude,
  radius,
  useRadius,
}: {
  events: EventItem[];
  query: string;
  tag: string;
  type: 'all' | 'in-person' | 'virtual' | 'hybrid';
  date: 'upcoming' | 'this-week' | 'this-month';
  sort: 'soonest' | 'popular' | 'newest' | 'nearest';
  location: string;
  filterByLocation: boolean;
  latitude: number;
  longitude: number;
  radius: number;
  useRadius: boolean;
}) {
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const nextWeekStart = new Date(weekStart);
  nextWeekStart.setDate(weekStart.getDate() + 7);
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedTag = tag.trim().toLowerCase();
  const normalizedLocation = location.trim().toLowerCase();

  const filtered = uniqueSeriesEvents(events).filter((event) => {
    if (isEventEnded(event)) return false;
    const startsAt = parseEventTime(event.start_time);
    const endsAt = parseEventTime(event.end_time);
    const activeUntil = endsAt ?? startsAt;
    if (startsAt && activeUntil && activeUntil < now) return false;
    if (
      date === 'this-week' &&
      (!startsAt || startsAt < weekStart || startsAt >= nextWeekStart)
    )
      return false;
    if (
      date === 'this-month' &&
      (!startsAt ||
        startsAt.getFullYear() !== now.getFullYear() ||
        startsAt.getMonth() !== now.getMonth())
    )
      return false;

    // A distance search is for physical venues. Do not let global online
    // events fill the results when there are no events near the searched pin;
    // users can still choose the explicit Online type filter to find them.
    if (
      (useRadius || (filterByLocation && !!normalizedLocation)) &&
      type === 'all' &&
      event.event_type === 'virtual'
    ) {
      return false;
    }

    if (type !== 'all') {
      const expectedType = type === 'in-person' ? 'in_person' : type;
      if (event.event_type !== expectedType) return false;
    }

    if (
      normalizedTag &&
      !event.tags?.some((eventTag) => eventTag.toLowerCase() === normalizedTag)
    )
      return false;

    if (normalizedQuery) {
      const searchable = [
        event.title,
        event.description,
        event.location,
        event.venue?.name,
        event.venue?.address_line1,
        event.venue?.address_line2,
        event.venue?.city,
        event.venue?.region,
        event.venue?.country,
        ...(event.tags || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(normalizedQuery)) return false;
    }

    if (filterByLocation && normalizedLocation && type !== 'virtual') {
      if (!matchesEventLocation(event, normalizedLocation)) return false;
    }

    const isPhysicalEvent =
      event.event_type === 'in_person' || event.event_type === 'hybrid';
    if (useRadius && isPhysicalEvent) {
      const eventLatitude = event.venue?.latitude;
      const eventLongitude = event.venue?.longitude;
      if (isUsablePin(eventLatitude, eventLongitude)) {
        if (
          distanceBetweenKm(
            latitude,
            longitude,
            eventLatitude!,
            eventLongitude!
          ) > radius
        )
          return false;
      } else if (
        !normalizedLocation ||
        !matchesEventLocation(event, normalizedLocation)
      ) {
        return false;
      }
    }

    return true;
  });

  const eventTime = (event: EventItem, key: 'start_time' | 'created_at') =>
    parseEventTime(event[key])?.getTime() ?? Number.POSITIVE_INFINITY;
  const eventDistance = (event: EventItem) => {
    const eventLatitude = event.venue?.latitude;
    const eventLongitude = event.venue?.longitude;
    if (!isUsablePin(eventLatitude, eventLongitude))
      return Number.POSITIVE_INFINITY;
    return distanceBetweenKm(
      latitude,
      longitude,
      eventLatitude!,
      eventLongitude!
    );
  };

  return filtered.sort((a, b) => {
    if (sort === 'popular')
      return (b.attendee_count || 0) - (a.attendee_count || 0);
    if (sort === 'newest')
      return eventTime(b, 'created_at') - eventTime(a, 'created_at');
    if (sort === 'nearest') return eventDistance(a) - eventDistance(b);
    return eventTime(a, 'start_time') - eventTime(b, 'start_time');
  });
}

function InterestsPanel({
  activeTag,
  applyTag,
  moreOpen,
  setMoreOpen,
  customTagLive,
  setCustomTagLive,
}: {
  activeTag: string;
  applyTag: (tag: string) => void;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
  customTagLive: string;
  setCustomTagLive: (value: string) => void;
}) {
  return (
    <aside className='hidden h-fit rounded-2xl border border-orange-100 bg-orange-50/50 p-5 shadow-lg dark:border-white/10 dark:bg-[#17171d] sm:block'>
      <p className='font-inter text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400'>
        Interests
      </p>
      <h2 className='mt-2 font-inter text-lg font-semibold text-text-light dark:text-white'>
        Filter by interests
      </h2>
      <div className='mt-4 [&_button]:min-h-9 [&_button]:rounded-full [&_button]:border-brand-orange/40 [&_button]:px-3 [&_button]:py-1.5 [&_button]:text-sm [&_button]:text-brand-orange [&_button:hover]:bg-brand-orange/10 [&_button[aria-pressed=true]]:bg-brand-orange [&_button[aria-pressed=true]]:text-white'>
        <div className='-mx-1 flex flex-wrap gap-2'>
          {(moreOpen ? EVENT_CATEGORIES : EVENT_CATEGORIES.slice(0, 8)).map(
            (category) => (
              <button
                key={category.tag}
                type='button'
                aria-pressed={activeTag === category.tag}
                onClick={() => applyTag(category.tag)}
                className={`whitespace-nowrap border px-3 py-1.5 font-inter transition-colors ${activeTag === category.tag ? 'border-brand-orange bg-brand-orange text-white' : 'border-brand-orange/40 text-brand-orange hover:bg-brand-orange/10'}`}
              >
                {category.label}
              </button>
            )
          )}
        </div>
      </div>
      <div className='mt-3 flex flex-wrap items-center gap-2'>
        <button
          type='button'
          aria-pressed={moreOpen}
          onClick={() => setMoreOpen(!moreOpen)}
          className='min-h-10 w-full rounded-lg border border-orange-200 px-3 py-2 font-inter text-sm text-text-light hover:bg-orange-100/50 dark:border-white/15 dark:text-white dark:hover:bg-white/5'
        >
          <span className='mr-2'>＋</span>
          {moreOpen ? 'Close interests' : 'More interests'}
          <span aria-hidden='true'> ↗</span>
        </button>
        {moreOpen && (
          <input
            aria-label='Custom interest'
            value={customTagLive}
            onChange={(event) => setCustomTagLive(event.target.value)}
            placeholder='Type an interest'
            className='min-h-10 w-full rounded-lg border border-orange-200 bg-white/80 px-3 font-inter text-sm text-text-light placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/50 dark:border-white/15 dark:bg-[#111116] dark:text-white dark:placeholder:text-gray-500'
          />
        )}
      </div>
    </aside>
  );
}

// -----------------------------------------------------------------------------
// Main landing
// -----------------------------------------------------------------------------

export function EventsDiscover({ signedIn }: { signedIn: boolean }) {
  const search = useSearchParams().toString();
  return (
    <EventsDiscoverDirectory key={search} signedIn={signedIn} search={search} />
  );
}

function EventsDiscoverDirectory({
  signedIn,
  search,
}: {
  signedIn: boolean;
  search: string;
}) {
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const initial = useMemo(() => directoryFilters('events', params), [params]);
  const snapshot = directorySnapshot(params);
  const [restoreLocation, setRestoreLocation] = useState(snapshot);
  const detectedLocation = useIPLocation();
  const [browserPin, setBrowserPin] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [browserLocationRequested, setBrowserLocationRequested] =
    useState(false);
  const [browserCity, setBrowserCity] = useState('');
  const ipLocation = restoreLocation
    ? {
        ...detectedLocation,
        isLoading: false,
        city: initial.location || '',
        countryName: '',
        latitude: initial.user_lat || 0,
        longitude: initial.user_lng || 0,
      }
    : browserPin
      ? {
          ...detectedLocation,
          isLoading: false,
          city: '',
          latitude: browserPin.latitude,
          longitude: browserPin.longitude,
        }
      : detectedLocation;
  const [qLive, setQLive] = useState(initial.q || '');
  const [q, setQ] = useState(initial.q || '');

  const [locationLive, setLocationLive] = useState(initial.location || '');
  const [location, setLocation] = useState(initial.location || '');
  const [locationPin, setLocationPin] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationSuggestions, setLocationSuggestions] = useState<
    Awaited<ReturnType<typeof suggestLocations>>
  >([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsResolved, setSuggestionsResolved] = useState(false);
  const [highlightedSuggestion, setHighlightedSuggestion] = useState(-1);
  const suggestionRequest = useRef<AbortController | null>(null);

  // Track whether the user has manually typed a location.
  const [manualOverride, setManualOverride] = useState(
    snapshot && !!initial.location && !initial.radius
  );

  const [activeTag, setActiveTag] = useState(initial.tags || '');
  const [moreOpen, setMoreOpen] = useState(false);
  const [customTagLive, setCustomTagLive] = useState('');
  const [dateFilter, setDateFilter] = useState<
    'upcoming' | 'this-week' | 'this-month'
  >(initial.date as 'upcoming' | 'this-week' | 'this-month');
  const [typeFilter, setTypeFilter] = useState<
    'all' | 'in-person' | 'virtual' | 'hybrid'
  >(initial.type === 'in_person' ? 'in-person' : initial.type || 'all');
  const [sortBy, setSortBy] = useState<
    'soonest' | 'popular' | 'newest' | 'nearest'
  >(initial.sort || 'soonest');

  const gridRef = useRef<HTMLDivElement | null>(null);
  const locationInputRef = useRef<HTMLInputElement | null>(null);

  const radiusSteps = useMemo(() => geoRadiusSteps(), []);
  const [radiusIndex, setRadiusIndex] = useState(() =>
    initial.radius
      ? radiusSteps.indexOf(initial.radius)
      : defaultRadiusStepIndex()
  );
  // A location search uses the default geographic radius unless the user
  // explicitly chooses a different radius or Everywhere.
  const [radiusLocked, setRadiusLocked] = useState(
    snapshot &&
      (!!initial.radius ||
        !!initial.location ||
        params.get('scope') === 'everywhere')
  );
  const [nationwide, setNationwide] = useState(
    !initial.location && !initial.radius
  );
  const currentRadius =
    radiusSteps[Math.min(radiusIndex, radiusSteps.length - 1)];

  // Initialize location label from IP when it loads
  useEffect(() => {
    if (
      !ipLocation.isLoading &&
      !manualOverride &&
      !nationwide &&
      !browserLocationRequested &&
      ipLocation.city
    ) {
      setLocationLive(ipLocation.city);
      setLocation(ipLocation.city);
    }
  }, [
    ipLocation.isLoading,
    ipLocation.city,
    manualOverride,
    nationwide,
    browserLocationRequested,
  ]);

  // Handle manual user input
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qLive);
      if (locationLive !== location) {
        setLocation(locationLive);
        setManualOverride(true); // User typed something, disable auto-radius
      }
    }, 300);
    return () => clearTimeout(t);
  }, [qLive, locationLive, location]);

  const trimmedLocation = location.trim();

  useEffect(() => {
    const query = locationLive.trim();
    suggestionRequest.current?.abort();
    setHighlightedSuggestion(-1);
    if (query.length < 2 || !manualOverride) {
      setLocationSuggestions([]);
      setSuggestionsLoading(false);
      setSuggestionsResolved(false);
      return;
    }

    const controller = new AbortController();
    suggestionRequest.current = controller;
    setSuggestionsLoading(true);
    const timer = setTimeout(() => {
      suggestLocations(query, ipLocation.city, controller.signal)
        .then((suggestions) => {
          if (!controller.signal.aborted) {
            setLocationSuggestions(suggestions);
            setSuggestionsResolved(true);
            setSuggestionsOpen(true);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setLocationSuggestions([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSuggestionsLoading(false);
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [locationLive, manualOverride, ipLocation.city]);

  // A manually entered city must become the centre of the distance search.
  // Without this, entering a city disables the radius and only does a text
  // match against the event's address.
  useEffect(() => {
    if (!manualOverride || !trimmedLocation) {
      setLocationPin(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      geocodeAddress(trimmedLocation, ipLocation.city)
        .then((pin) => {
          if (!cancelled) setLocationPin(pin);
        })
        .catch(() => {
          // Keep a selected suggestion pin if the follow-up lookup is unavailable.
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [manualOverride, trimmedLocation, ipLocation.city]);

  useEffect(() => {
    if (!moreOpen) return;
    const t = setTimeout(() => {
      const tag = customTagLive.trim().toLowerCase();
      if (tag) setActiveTag(tag);
    }, 300);
    return () => clearTimeout(t);
  }, [moreOpen, customTagLive]);

  const effectiveLocation = manualOverride
    ? trimmedLocation
    : browserLocationRequested
      ? browserCity
      : trimmedLocation || ipLocation.city.trim();
  const searchLatitude = locationPin?.latitude ?? ipLocation.latitude;
  const searchLongitude = locationPin?.longitude ?? ipLocation.longitude;
  const hasCoords = isUsablePin(searchLatitude, searchLongitude);
  const pinActive =
    radiusLocked &&
    !nationwide &&
    hasCoords &&
    (!manualOverride || !!locationPin);
  // Once the city has coordinates, the radius is authoritative. Text matching
  // remains the fallback while the geocoder is still resolving (or fails).
  const filterByLocation =
    manualOverride && !nationwide && !!trimmedLocation && !pinActive;
  const keywordSearchActive = !!q.trim();
  const baseFilters: ListFilters = useMemo(() => {
    const geo = nearMeQuery({
      // Do not use the user's IP coordinates while a manually entered place
      // is still being geocoded; that would apply Mumbai's label to a radius
      // centred somewhere else.
      lat: manualOverride && !locationPin ? undefined : searchLatitude,
      lng: manualOverride && !locationPin ? undefined : searchLongitude,
      radiusKm: currentRadius,
      nationwide,
    });
    return {
      limit: 12,
      offset: 0,
      q: q.trim() || undefined,
      // When a location has been geocoded, the radius is the location filter.
      // Sending `location=Delhi` as well would make the API require a textual
      // Delhi match and incorrectly exclude nearby places such as Noida.
      // Keep the text location only as a fallback while geocoding is pending.
      location:
        !nationwide && effectiveLocation && !pinActive
          ? effectiveLocation
          : undefined,
      tags: activeTag || undefined,
      type:
        typeFilter === 'all'
          ? undefined
          : ((typeFilter === 'in-person'
              ? 'in_person'
              : typeFilter) as ListFilters['type']),
      date: dateFilter,
      sort:
        sortBy === 'soonest'
          ? undefined
          : sortBy === 'nearest' && !pinActive
            ? undefined
            : sortBy,
      ...geo,
    };
  }, [
    q,
    effectiveLocation,
    activeTag,
    typeFilter,
    dateFilter,
    sortBy,
    manualOverride,
    nationwide,
    pinActive,
    currentRadius,
    locationPin,
    searchLatitude,
    searchLongitude,
  ]);

  const scope = directoryHref('events', baseFilters, 1);
  const [pagination, setPagination] = useState({
    scope,
    page: directoryPage(params) ?? 1,
  });
  // Derive the reset in this render, before the query hook can see a new filter
  // paired with the old offset. Remember it so reverting a filter stays on one.
  const page = pagination.scope === scope ? pagination.page : 1;
  if (pagination.scope !== scope) setPagination({ scope, page: 1 });
  const filters = { ...baseFilters, offset: (page - 1) * 12 };

  const geoReady =
    !ipLocation.isLoading ||
    nationwide ||
    manualOverride ||
    keywordSearchActive;
  const popular = useEventList(filters, geoReady);
  const nearbyGroups = useMemo(() => {
    if (manualOverride) return { city: trimmedLocation || undefined };
    if (nationwide) return {};
    const geo = nearMeQuery({
      lat: ipLocation.latitude,
      lng: ipLocation.longitude,
      radiusKm: currentRadius,
    });
    const city = effectiveLocation || undefined;
    if (geo.radius) return { ...geo, city };
    if (ipLocation.countryName) return { country: ipLocation.countryName };
    return { city };
  }, [
    manualOverride,
    nationwide,
    trimmedLocation,
    effectiveLocation,
    currentRadius,
    ipLocation.latitude,
    ipLocation.longitude,
    ipLocation.countryName,
  ]);
  const communities = useGroupList({ limit: 8, ...nearbyGroups }, geoReady);

  const popularEvents = useMemo(
    () => popular.data?.events || [],
    [popular.data?.events]
  );
  const eventLocationSuggestions = useMemo<LocationSuggestion[]>(() => {
    const query = locationLive.trim().toLowerCase();
    if (query.length < 2) return [];
    const seen = new Set<string>();
    return popularEvents.flatMap((event) => {
      const label = event.venue?.city?.trim() || event.location?.trim() || '';
      const haystack = [
        event.location,
        event.venue?.name,
        event.venue?.city,
        event.venue?.region,
        event.venue?.country,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!label || !haystack.includes(query)) return [];
      const key = label.toLowerCase();
      if (seen.has(key)) return [];
      seen.add(key);
      return [
        {
          label,
          latitude: event.venue?.latitude || 0,
          longitude: event.venue?.longitude || 0,
        },
      ];
    });
  }, [locationLive, popularEvents]);
  const visibleLocationSuggestions =
    locationSuggestions.length > 0
      ? locationSuggestions
      : eventLocationSuggestions;
  const filteredEvents = useMemo(
    () =>
      filterAndSortEvents({
        events: popularEvents,
        query: q,
        tag: activeTag,
        type: typeFilter,
        date: dateFilter,
        sort: sortBy,
        location: effectiveLocation,
        filterByLocation,
        latitude: searchLatitude,
        longitude: searchLongitude,
        radius: currentRadius,
        useRadius: pinActive,
      }),
    [
      popularEvents,
      q,
      activeTag,
      typeFilter,
      dateFilter,
      sortBy,
      effectiveLocation,
      filterByLocation,
      searchLatitude,
      searchLongitude,
      currentRadius,
      pinActive,
    ]
  );
  const groups = communities.data?.groups || [];
  const nearbyInPerson = filteredEvents.filter(
    (e) => e.event_type === 'in_person'
  );
  const lookingForInPerson = typeFilter === 'all' || typeFilter === 'in-person';

  useEffect(() => {
    if (!radiusLocked) setRadiusIndex(defaultRadiusStepIndex());
  }, [
    q,
    activeTag,
    typeFilter,
    dateFilter,
    manualOverride,
    nationwide,
    radiusLocked,
  ]);

  // Widen toward 100 km while no in-person events are in range.
  // Virtual/hybrid are already included globally and must not freeze the radius.
  useEffect(() => {
    if (
      lookingForInPerson &&
      popular.isSuccess &&
      !popular.isFetching &&
      nearbyInPerson.length === 0 &&
      !manualOverride &&
      !nationwide &&
      !radiusLocked &&
      hasCoords &&
      currentRadius > 0 &&
      radiusIndex < radiusSteps.length - 1
    ) {
      setRadiusIndex((prev) => prev + 1);
    }
  }, [
    lookingForInPerson,
    popular.isSuccess,
    popular.isFetching,
    nearbyInPerson.length,
    manualOverride,
    nationwide,
    radiusLocked,
    hasCoords,
    currentRadius,
    radiusIndex,
    radiusSteps.length,
  ]);

  const applyTag = (tag: string) => {
    setMoreOpen(false);
    setCustomTagLive('');
    setActiveTag((prev) => (prev === tag ? '' : tag));
    // Reveal the filtered grid.
    requestAnimationFrame(() =>
      gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    );
  };

  const hasActiveFilters =
    !!activeTag ||
    !!q.trim() ||
    manualOverride ||
    (nationwide && radiusLocked) ||
    dateFilter !== 'upcoming' ||
    typeFilter !== 'all' ||
    sortBy !== 'soonest' ||
    (radiusLocked && currentRadius !== radiusSteps[defaultRadiusStepIndex()]);
  const displayLocation =
    nationwide || (manualOverride && !trimmedLocation)
      ? 'everywhere'
      : effectiveLocation || 'you';

  const applyRadius = (v: RadiusChoice) => {
    setRestoreLocation(false);
    setRadiusLocked(true);
    if (v === 'everywhere') {
      setBrowserPin(null);
      setBrowserLocationRequested(false);
      setBrowserCity('');
      setNationwide(true);
      setLocation('');
      setLocationLive('');
      setLocationPin(null);
      return;
    }

    // Keep a manually selected city as the centre when the user changes the
    // radius (for example, Mumbai + Within 50 km).
    // Use the live input too: the debounced `location` state may not have
    // caught up when the user selects a radius immediately after typing.
    const selectedLocation = locationLive.trim() || trimmedLocation;
    if (manualOverride && selectedLocation) {
      if (selectedLocation !== trimmedLocation) {
        setLocation(selectedLocation);
      }
      setNationwide(false);
      const i = radiusSteps.indexOf(v);
      if (i >= 0) setRadiusIndex(i);
      return;
    }

    setManualOverride(false);
    setBrowserLocationRequested(true);
    setBrowserPin(null);
    setBrowserCity('');
    setNationwide(false);
    const i = radiusSteps.indexOf(v);
    if (i >= 0) setRadiusIndex(i);
    setLocation('');
    setLocationLive('');
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;
          setBrowserPin({ latitude, longitude });
          reverseGeocodeCity(latitude, longitude)
            .then(setBrowserCity)
            .catch(() => setBrowserCity(''));
        },
        () => {
          // Keep the IP-based coordinates as a fallback when permission is
          // denied or the browser cannot resolve the current position.
        },
        { enableHighAccuracy: true, maximumAge: 300_000, timeout: 10_000 }
      );
    }
  };

  const handleFindEvents = () => {
    setSuggestionsOpen(false);
    setQ(qLive);
    if (locationLive !== location) {
      setLocation(locationLive);
      setManualOverride(true);
    } else if (
      locationLive.trim() &&
      !manualOverride &&
      locationLive.trim() !== ipLocation.city.trim()
    ) {
      setManualOverride(true);
    }
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className='space-y-10'>
      {/* ---- Hero: search + category chips ---- */}
      <section className='relative isolate overflow-visible rounded-2xl border border-orange-100 bg-[radial-gradient(ellipse_at_top_right,rgba(239,75,43,0.16),transparent_55%),linear-gradient(110deg,#fff7f3,#fffaf8_55%,#fff1eb)] px-5 py-7 shadow-xl dark:border-white/10 dark:bg-[radial-gradient(ellipse_at_top_right,rgba(239,75,43,0.22),transparent_55%),linear-gradient(110deg,#211412,#151419_55%,#211513)] sm:px-8 sm:py-9'>
        <div
          aria-hidden='true'
          className='pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border border-brand-orange/20'
        />
        <div className='relative grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center'>
          <div>
            <h1 className='font-inter text-3xl font-bold leading-tight tracking-tight text-text-light dark:text-white sm:text-4xl'>
              Find your people.
            </h1>
            <p className='mt-1 font-inter text-xl font-medium text-text-light dark:text-white sm:text-2xl'>
              Make time for something memorable.
            </p>
            <p className='mt-3 max-w-xl font-inter text-sm text-text-light/60 dark:text-white/60 sm:text-base'>
              Talks, workshops, and meetups happening near you and online.
            </p>
          </div>
          <form
            className='space-y-3'
            onSubmit={(e) => {
              e.preventDefault();
              handleFindEvents();
            }}
          >
            <label className='relative block min-w-0'>
              <span className='sr-only'>Search events or topics</span>
              <span className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400'>
                <Icon name='RiSearch' size={18} />
              </span>
              <Input
                value={qLive}
                onChange={(e) => setQLive(e.target.value)}
                placeholder='Search events, topics, or keywords...'
                className='h-12 w-full rounded-xl border-orange-200 bg-white/80 pl-11 text-text-light placeholder:text-gray-500 focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20 dark:border-white/15 dark:bg-[#111116] dark:text-white dark:placeholder:text-gray-400'
              />
            </label>
            <div className='flex flex-col gap-3 sm:flex-row sm:items-end'>
              <label className='relative min-w-0 flex-1'>
                <span className='sr-only'>City or location</span>
                <span className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400'>
                  <Icon name='RiMapPinUser' size={18} />
                </span>
                <Input
                  ref={locationInputRef}
                  value={locationLive}
                  onChange={(e) => {
                    setLocationLive(e.target.value);
                    setLocationPin(null);
                    setSuggestionsOpen(true);
                    setBrowserPin(null);
                    setBrowserLocationRequested(false);
                    setBrowserCity('');
                    setManualOverride(true);
                    setRadiusLocked(true);
                    setNationwide(false);
                  }}
                  onFocus={() => {
                    if (
                      visibleLocationSuggestions.length ||
                      suggestionsResolved
                    )
                      setSuggestionsOpen(true);
                  }}
                  onBlur={() => {
                    window.setTimeout(() => setSuggestionsOpen(false), 120);
                  }}
                  onKeyDown={(e) => {
                    if (
                      !suggestionsOpen ||
                      !visibleLocationSuggestions.length
                    ) {
                      if (e.key === 'Escape') setSuggestionsOpen(false);
                      return;
                    }
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setHighlightedSuggestion((index) =>
                        Math.min(
                          index + 1,
                          visibleLocationSuggestions.length - 1
                        )
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setHighlightedSuggestion((index) =>
                        Math.max(index - 1, 0)
                      );
                    } else if (e.key === 'Escape') {
                      setSuggestionsOpen(false);
                    } else if (
                      e.key === 'Enter' &&
                      highlightedSuggestion >= 0
                    ) {
                      e.preventDefault();
                      const suggestion =
                        visibleLocationSuggestions[highlightedSuggestion];
                      setLocationLive(suggestion.label);
                      setLocation(suggestion.label);
                      setLocationPin(suggestion);
                      setManualOverride(true);
                      setRadiusLocked(true);
                      setNationwide(false);
                      setSuggestionsOpen(false);
                    }
                  }}
                  aria-autocomplete='list'
                  aria-controls='event-location-suggestions'
                  aria-expanded={suggestionsOpen}
                  placeholder='City or location'
                  className='h-12 w-full rounded-xl border-orange-200 bg-white/80 pl-11 pr-10 text-text-light placeholder:text-gray-500 focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20 dark:border-white/15 dark:bg-[#111116] dark:text-white dark:placeholder:text-gray-400'
                />
                {locationLive && (
                  <button
                    type='button'
                    aria-label='Clear location'
                    onClick={() => {
                      setLocationLive('');
                      setLocation('');
                      setBrowserPin(null);
                      setBrowserLocationRequested(false);
                      setBrowserCity('');
                      setManualOverride(true);
                      setSuggestionsOpen(false);
                      setNationwide(true);
                      locationInputRef.current?.focus();
                    }}
                    className='absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-500 hover:bg-orange-100 hover:text-text-light dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white'
                  >
                    <Icon name='RiClose' size={16} />
                  </button>
                )}
                {suggestionsOpen &&
                  (suggestionsLoading ||
                    visibleLocationSuggestions.length > 0 ||
                    suggestionsResolved) && (
                    <div
                      id='event-location-suggestions'
                      role='listbox'
                      className='absolute left-0 top-full z-50 mt-2 max-h-72 w-full overflow-auto rounded-xl border border-orange-100 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#19191f]'
                    >
                      {suggestionsLoading && (
                        <div className='flex items-center gap-2 px-3 py-3 font-inter text-sm text-gray-500 dark:text-gray-400'>
                          <span className='h-4 w-4 animate-spin rounded-full border-2 border-brand-orange/30 border-t-brand-orange' />
                          <span>Finding nearby locations…</span>
                        </div>
                      )}
                      {!suggestionsLoading &&
                        visibleLocationSuggestions.length === 0 && (
                          <p className='px-3 py-3 font-inter text-sm text-gray-500 dark:text-gray-400'>
                            No matching locations found. Try a city or area
                            name.
                          </p>
                        )}
                      {!suggestionsLoading &&
                        visibleLocationSuggestions.map((suggestion, index) => (
                          <button
                            key={`${suggestion.label}-${suggestion.latitude}-${suggestion.longitude}`}
                            type='button'
                            role='option'
                            aria-selected={highlightedSuggestion === index}
                            className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${highlightedSuggestion === index ? 'bg-orange-50 dark:bg-white/10' : 'hover:bg-orange-50/70 dark:hover:bg-white/5'}`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              setLocationLive(suggestion.label);
                              setLocation(suggestion.label);
                              setLocationPin(suggestion);
                              setManualOverride(true);
                              setRadiusLocked(true);
                              setNationwide(false);
                              setSuggestionsOpen(false);
                            }}
                          >
                            <Icon
                              name='RiMapPinUser'
                              size={18}
                              className='mt-0.5 shrink-0 text-brand-orange'
                            />
                            <span className='min-w-0'>
                              <span className='block truncate font-inter text-sm font-medium text-text-light dark:text-white'>
                                {suggestion.label}
                              </span>
                            </span>
                          </button>
                        ))}
                    </div>
                  )}
              </label>
              <Button type='submit' variant='brand' className='h-11 px-6'>
                Find events
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* ---- Popular events ---- */}
      <section ref={gridRef} className='scroll-mt-24'>
        <SectionHeader
          compact
          title={
            typeFilter === 'virtual' ? (
              <span>Upcoming online events</span>
            ) : (
              <span className='flex flex-wrap items-center gap-x-2'>
                <span>Upcoming events near</span>
                <span className='text-brand-orange'>{displayLocation}</span>
                {!hasActiveFilters && (
                  <button
                    type='button'
                    onClick={() => {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                      setTimeout(() => locationInputRef.current?.focus(), 500);
                    }}
                    className='inline-flex items-center gap-1 font-inter text-xs font-medium text-gray-400 hover:text-brand-orange sm:text-sm'
                  >
                    Change
                    <Icon name='RiArrowDownS' size={16} />
                  </button>
                )}
              </span>
            )
          }
          subtitle={
            popular.data?.total !== undefined &&
            !(popular.isPlaceholderData && popular.isFetching) ? (
              <p className='font-inter text-sm text-gray-400'>
                {filteredEvents.length < popularEvents.length
                  ? filteredEvents.length
                  : popular.data.total}{' '}
                {(filteredEvents.length < popularEvents.length
                  ? filteredEvents.length
                  : popular.data.total) === 1
                  ? 'event'
                  : 'events'}{' '}
                found
              </p>
            ) : undefined
          }
          action={
            <div className='flex w-full flex-wrap items-center gap-2 xl:w-auto xl:flex-nowrap xl:justify-end'>
              {hasActiveFilters && (
                <button
                  type='button'
                  onClick={() => {
                    setRestoreLocation(false);
                    setActiveTag('');
                    setMoreOpen(false);
                    setCustomTagLive('');
                    setQ('');
                    setQLive('');
                    setLocation('');
                    setLocationLive('');
                    setLocationPin(null);
                    setManualOverride(false);
                    setBrowserPin(null);
                    setBrowserLocationRequested(false);
                    setBrowserCity('');
                    setNationwide(true);
                    setRadiusLocked(false);
                    setRadiusIndex(defaultRadiusStepIndex());
                    setDateFilter('upcoming');
                    setTypeFilter('all');
                    setSortBy('soonest');
                  }}
                  className='inline-flex items-center gap-1 whitespace-nowrap font-inter text-xs font-medium text-brand-orange sm:text-sm'
                >
                  Clear
                  <Icon name='RiClose' size={16} />
                </button>
              )}
              <Select
                value={
                  filterByLocation
                    ? 'exact'
                    : nationwide
                      ? 'everywhere'
                      : String(currentRadius)
                }
                onValueChange={(value) => {
                  if (value === 'exact') return;
                  applyRadius(
                    value === 'everywhere' ? 'everywhere' : Number(value)
                  );
                }}
              >
                <SelectTrigger className='h-9 w-auto whitespace-nowrap rounded-lg border-orange-200 bg-white/80 px-2.5 font-inter text-xs text-text-light hover:bg-orange-100/60 dark:border-white/15 dark:bg-[#19191f] dark:text-white dark:hover:bg-white/10 sm:h-10 sm:px-3 sm:text-sm xl:px-2.5 xl:text-[13px] 2xl:px-3 2xl:text-sm'>
                  <div className='flex items-center gap-2'>
                    <Icon
                      name='RiNavigation'
                      size={16}
                      className='text-gray-400'
                    />
                    <span>Distance</span>
                    <SelectValue />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='exact' className='hidden'>
                    City / area
                  </SelectItem>
                  {radiusSteps.map((km) => (
                    <SelectItem key={km} value={String(km)}>
                      Within {km} km
                    </SelectItem>
                  ))}
                  <SelectItem value='everywhere'>Everywhere</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={dateFilter}
                onValueChange={(v) => setDateFilter(v as typeof dateFilter)}
              >
                <SelectTrigger className='h-9 w-auto whitespace-nowrap rounded-lg border-orange-200 bg-white/80 px-2.5 font-inter text-xs text-text-light hover:bg-orange-100/60 dark:border-white/15 dark:bg-[#19191f] dark:text-white dark:hover:bg-white/10 sm:h-10 sm:px-3 sm:text-sm xl:px-2.5 xl:text-[13px] 2xl:px-3 2xl:text-sm'>
                  <div className='flex items-center gap-2'>
                    <Icon
                      name='RiCalendar'
                      size={16}
                      className='text-gray-500'
                    />
                    <span>Date:</span>
                    <SelectValue placeholder='Any day' />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='upcoming'>Any day</SelectItem>
                  <SelectItem value='this-week'>This week</SelectItem>
                  <SelectItem value='this-month'>This month</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={typeFilter}
                onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}
              >
                <SelectTrigger className='h-9 w-auto whitespace-nowrap rounded-lg border-orange-200 bg-white/80 px-2.5 font-inter text-xs text-text-light hover:bg-orange-100/60 dark:border-white/15 dark:bg-[#19191f] dark:text-white dark:hover:bg-white/10 sm:h-10 sm:px-3 sm:text-sm xl:px-2.5 xl:text-[13px] 2xl:px-3 2xl:text-sm'>
                  <div className='flex items-center gap-2'>
                    <Icon name='RiUser' size={16} className='text-gray-500' />
                    <SelectValue placeholder='All types' />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>All types</SelectItem>
                  <SelectItem value='in-person'>In person</SelectItem>
                  <SelectItem value='virtual'>Online</SelectItem>
                  <SelectItem value='hybrid'>Hybrid</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={sortBy}
                onValueChange={(v) => setSortBy(v as typeof sortBy)}
              >
                <SelectTrigger className='h-9 w-auto whitespace-nowrap rounded-lg border-orange-200 bg-white/80 px-2.5 font-inter text-xs text-text-light hover:bg-orange-100/60 dark:border-white/15 dark:bg-[#19191f] dark:text-white dark:hover:bg-white/10 sm:h-10 sm:px-3 sm:text-sm xl:px-2.5 xl:text-[13px] 2xl:px-3 2xl:text-sm'>
                  <span className='mr-1 text-gray-500'>Sort:</span>
                  <SelectValue placeholder='Soonest' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='soonest'>Soonest</SelectItem>
                  <SelectItem value='popular'>Most popular</SelectItem>
                  <SelectItem value='newest'>Newest</SelectItem>
                  {pinActive && (
                    <SelectItem value='nearest'>Nearest</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          }
        />
        {(!geoReady && !popular.data) ||
        popular.isLoading ||
        (popular.isPlaceholderData && popular.isFetching) ? (
          <GridSkeleton count={8} />
        ) : popular.isError ? (
          <p className='py-10 text-center font-inter text-sm text-gray-500'>
            Could not load events. Please try again.
          </p>
        ) : filteredEvents.length === 0 ? (
          <div className='rounded-2xl border border-dashed border-border-light bg-black/[0.015] px-6 py-16 text-center dark:border-border-dark/40 dark:bg-white/[0.02]'>
            <div className='mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-orange/10 text-brand-orange'>
              <Icon name='RiCalendar' size={26} />
            </div>
            <h3 className='font-newsreader text-2xl font-bold'>
              {typeFilter === 'virtual'
                ? 'No matching online events yet'
                : nationwide || (manualOverride && !trimmedLocation)
                  ? 'No matching events yet'
                  : effectiveLocation
                    ? `No events around ${effectiveLocation} yet`
                    : 'No events yet'}
            </h3>
            <p className='mx-auto mt-2 max-w-sm font-inter text-sm text-gray-500'>
              This corner of the community is just getting started. Host the
              first meetup and people nearby will find it right here.
            </p>
            <div className='mt-6 flex flex-wrap justify-center gap-3'>
              <Button asChild variant='brand' className='h-11'>
                <Link href={signedIn ? `${EVENTS_ROUTE}/new` : LOGIN_ROUTE}>
                  Host an event
                </Link>
              </Button>
              {effectiveLocation && typeFilter !== 'virtual' && (
                <Button
                  variant='outline'
                  className='h-11'
                  onClick={() => {
                    setNationwide(true);
                    setRadiusLocked(true);
                    setManualOverride(false);
                    setLocation('');
                    setLocationLive('');
                  }}
                >
                  Show everywhere
                </Button>
              )}
            </div>
          </div>
        ) : (
          <EventGrid
            events={filteredEvents}
            updating={popular.isFetching && !popular.isLoading}
            className='lg:grid-cols-3 xl:grid-cols-3'
            sidebar={
              <InterestsPanel
                activeTag={activeTag}
                applyTag={applyTag}
                moreOpen={moreOpen}
                setMoreOpen={setMoreOpen}
                customTagLive={customTagLive}
                setCustomTagLive={setCustomTagLive}
              />
            }
          />
        )}
        {qLive.trim() === q.trim() &&
          locationLive.trim() === location.trim() &&
          !(
            moreOpen &&
            customTagLive.trim() &&
            customTagLive.trim().toLowerCase() !== activeTag
          ) &&
          popular.isSuccess &&
          !popular.isPlaceholderData &&
          (page > 1 ||
            directoryHasNext(
              popularEvents.length,
              12,
              page,
              popular.data?.total
            )) && (
            <nav
              aria-label='Event pages'
              className='mt-6 flex items-center justify-center gap-3'
            >
              {page > 1 && (
                <Button asChild variant='outline'>
                  <Link
                    prefetch={false}
                    rel='prev'
                    href={directoryHref(
                      'events',
                      filters,
                      page - 1,
                      nationwide
                    )}
                  >
                    Previous
                  </Link>
                </Button>
              )}
              <span className='font-inter text-sm text-gray-500'>
                Page {page}
              </span>
              {directoryHasNext(
                popularEvents.length,
                12,
                page,
                popular.data?.total
              ) && (
                <Button asChild variant='outline'>
                  <Link
                    prefetch={false}
                    rel='next'
                    href={directoryHref(
                      'events',
                      filters,
                      page + 1,
                      nationwide
                    )}
                  >
                    Next
                  </Link>
                </Button>
              )}
            </nav>
          )}
      </section>

      {/* ---- Popular communities ---- */}
      <section>
        <SectionHeader
          eyebrow='Communities'
          title={
            effectiveLocation && !nationwide
              ? `Popular communities in ${effectiveLocation}`
              : nationwide || (manualOverride && !trimmedLocation)
                ? 'Popular communities everywhere'
                : 'Popular communities'
          }
          action={
            <Link
              href={GROUPS_ROUTE}
              className='inline-flex items-center gap-1 font-inter text-sm font-medium text-brand-orange'
            >
              See all
              <Icon name='RiArrowRight' size={16} />
            </Link>
          }
        />
        {(!geoReady && !communities.data) || communities.isLoading ? (
          <GridSkeleton count={4} />
        ) : groups.length === 0 ? (
          <p className='rounded-xl border border-dashed border-border-light py-12 text-center font-inter text-sm text-gray-500 dark:border-border-dark/40'>
            No communities yet. Be the first to start one.
          </p>
        ) : (
          <div className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
            {groups.map((g) => (
              <GroupGridCard key={g.id || g.slug} group={g} />
            ))}
          </div>
        )}
      </section>

      <JsonLd
        data={faqPage(
          absoluteUrl('/events'),
          FAQS.map(({ q, a }) => ({ question: q, answer: a }))
        )}
      />
      {/* ---- FAQ accordion (native details/summary) ---- */}
      <section>
        <SectionHeader eyebrow='Good to know' title='Community FAQ' />
        <div className='divide-y divide-border-light overflow-hidden rounded-xl border border-border-light dark:divide-border-dark/40 dark:border-border-dark/40'>
          {FAQS.map((f) => (
            <details key={f.q} className='group px-5'>
              <summary className='flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-inter font-medium text-text-light marker:hidden dark:text-text-dark'>
                {f.q}
                <span className='shrink-0 text-brand-orange transition-transform duration-200 group-open:rotate-180'>
                  <Icon name='RiArrowDownS' size={20} />
                </span>
              </summary>
              <p className='pb-4 font-inter text-sm text-gray-500 dark:text-gray-400'>
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
