'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import Icon, { IconName } from '@/components/icon';
import { EVENTS_ROUTE } from '@/constants/routeConstants';
import { loginHref } from '@/lib/authRedirect';
import {
  EventItem,
  REACTION_TYPES,
  ReactionType,
} from '@/services/events/eventTypes';
import {
  addReaction,
  eventError,
  removeReaction,
} from '@/services/events/eventsApi';
import { IUser } from '@/services/models/user';
import { useToast } from '@the-monkeys/ui/hooks/use-toast';

// Each reaction maps to a Remix glyph. Line = idle, Fill = active — the Icon
// component appends the variant, so we only store the base name here.
const META: Record<ReactionType, { label: string; icon: IconName }> = {
  like: { label: 'Like', icon: 'RiThumbUp' },
  love: { label: 'Love', icon: 'RiHeart3' },
  celebrate: { label: 'Celebrate', icon: 'RiTrophy' },
  insightful: { label: 'Insight', icon: 'RiLightbulb' },
  curious: { label: 'Curious', icon: 'RiQuestion' },
};

export function EventReactions({
  event,
  session,
}: {
  event: EventItem;
  session?: IUser | null;
}) {
  const { toast } = useToast();
  const router = useRouter();

  // Start with server data and reconcile viewer refreshes without overwriting
  // an optimistic change whose request is still in flight.
  const [counts, setCounts] = useState<Record<string, number>>(() => {
    const seed: Record<string, number> = {};
    for (const r of event.reactions || []) seed[r.reaction_type] = r.count;
    return seed;
  });
  const [mine, setMine] = useState<Record<string, boolean>>(() => {
    const seed: Record<string, boolean> = {};
    for (const t of event.viewer_reactions || []) seed[t] = true;
    return seed;
  });
  // Per-type in-flight guard: prevents a second request racing the first while
  // still keeping the other reactions fully interactive.
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const pendingRef = useRef<Record<string, boolean>>({});
  const identity = `${event.slug}:${session?.username || ''}`;
  const identityRef = useRef(identity);
  const identityGeneration = useRef(0);
  const requestTokens = useRef<Record<string, symbol>>({});
  // Drives the one-shot pop animation; cleared on animationend so it retriggers.
  const [pop, setPop] = useState<string>('');

  useEffect(() => {
    if (identityRef.current !== identity) {
      identityRef.current = identity;
      identityGeneration.current += 1;
      requestTokens.current = {};
      pendingRef.current = {};
      setPending({});
    }
    const nextCounts: Record<string, number> = {};
    for (const reaction of event.reactions || []) {
      nextCounts[reaction.reaction_type] = reaction.count;
    }
    const nextMine: Record<string, boolean> = {};
    for (const type of event.viewer_reactions || []) nextMine[type] = true;
    const pendingAtRefresh = { ...pendingRef.current };
    setCounts((previous) => {
      for (const type of REACTION_TYPES) {
        if (pendingAtRefresh[type]) nextCounts[type] = previous[type] || 0;
      }
      return nextCounts;
    });
    setMine((previous) => {
      for (const type of REACTION_TYPES) {
        if (pendingAtRefresh[type]) nextMine[type] = !!previous[type];
      }
      return nextMine;
    });
  }, [event.reactions, event.viewer_reactions, identity]);

  const onToggle = async (type: ReactionType) => {
    if (!session) {
      router.push(loginHref(`${EVENTS_ROUTE}/${event.slug}`));
      return;
    }
    if (pendingRef.current[type]) return;
    const requestIdentity = identity;
    const requestGeneration = identityGeneration.current;
    const requestToken = Symbol(type);
    requestTokens.current[type] = requestToken;
    const isCurrentRequest = () =>
      identityRef.current === requestIdentity &&
      identityGeneration.current === requestGeneration &&
      requestTokens.current[type] === requestToken;

    const wasOn = !!mine[type];
    const delta = wasOn ? -1 : 1;

    // --- Optimistic update: flip state + adjust count immediately. ---
    setMine((p) => ({ ...p, [type]: !wasOn }));
    setCounts((p) => ({ ...p, [type]: Math.max(0, (p[type] || 0) + delta) }));
    setPop(type);
    pendingRef.current[type] = true;
    setPending((p) => ({ ...p, [type]: true }));

    try {
      // The backend is idempotent (ON CONFLICT DO NOTHING on add, plain DELETE
      // on remove), so a repeated add/remove never errors — the UI stays truthful.
      if (wasOn) await removeReaction(event.slug, type);
      else await addReaction(event.slug, type);
    } catch (err) {
      if (!isCurrentRequest()) return;
      // Roll the optimistic change back only if the network genuinely failed.
      setMine((p) => ({ ...p, [type]: wasOn }));
      setCounts((p) => ({ ...p, [type]: Math.max(0, (p[type] || 0) - delta) }));
      toast({ title: 'Could not react', description: eventError(err) });
    } finally {
      if (isCurrentRequest()) {
        delete requestTokens.current[type];
        pendingRef.current[type] = false;
        setPending((p) => ({ ...p, [type]: false }));
      }
    }
  };

  return (
    <div className='relative flex flex-wrap items-center gap-2'>
      {/* Primary trigger button + hover popover */}
      <div className='group flex items-center'>
        <button
          type='button'
          aria-pressed={!!mine.like}
          aria-busy={!!pending.like}
          onClick={() => onToggle('like')}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-inter transition-colors ${
            mine['like']
              ? 'border-brand-orange bg-brand-orange/10 text-brand-orange'
              : 'border-border-light text-gray-600 hover:border-brand-orange hover:text-brand-orange dark:border-border-dark/40 dark:text-gray-400'
          }`}
        >
          <Icon
            name='RiThumbUp'
            type={mine['like'] ? 'Fill' : 'Line'}
            size={16}
          />
          <span className='font-medium'>Like</span>
        </button>

        {/* Hover popover for all reactions */}
        <div className='invisible absolute bottom-full left-0 mb-2 flex w-max max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl sm:rounded-full border border-border-light bg-white px-3 py-2 shadow-xl opacity-0 transition-all duration-200 group-hover:visible group-hover:-translate-y-1 group-hover:opacity-100 group-focus-within:visible group-focus-within:-translate-y-1 group-focus-within:opacity-100 dark:border-border-dark/40 dark:bg-background-dark z-50'>
          {REACTION_TYPES.map((type) => {
            const on = !!mine[type];
            return (
              <button
                key={type}
                type='button'
                aria-pressed={on}
                title={META[type].label}
                onClick={() => onToggle(type)}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-125 hover:bg-gray-50 dark:hover:bg-gray-800 ${
                  on
                    ? 'text-brand-orange'
                    : 'text-gray-500 hover:text-brand-orange'
                }`}
              >
                <Icon
                  name={META[type].icon}
                  type={on ? 'Fill' : 'Line'}
                  size={24}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Active reaction counts (chips) */}
      {REACTION_TYPES.filter((t) => counts[t] > 0).map((type) => (
        <div
          key={type}
          title={`${counts[type]} ${META[type].label}`}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-inter transition-colors ${
            mine[type]
              ? 'border-brand-orange bg-brand-orange/10 text-brand-orange'
              : 'border-border-light text-gray-600 dark:border-border-dark/40 dark:text-gray-400'
          }`}
        >
          <Icon
            name={META[type].icon}
            type={mine[type] ? 'Fill' : 'Line'}
            size={14}
          />
          <span className='tabular-nums font-medium'>{counts[type]}</span>
        </div>
      ))}
    </div>
  );
}
