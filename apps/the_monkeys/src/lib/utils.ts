import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility function to merge tailwind classes
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const getLocale = () => {
  if (typeof navigator === 'undefined') return 'en';
  return navigator.language || 'en';
};

export const formatCount = (num: number) =>
  new Intl.NumberFormat(getLocale(), {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(num);

export const getRelativeTime = (dateString: string, renderedAt?: number) => {
  const past = new Date(dateString);
  const diff = Math.floor(((renderedAt ?? Date.now()) - past.getTime()) / 1000);

  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  if (diff < 2592000) {
    const days = Math.floor(diff / 86400);
    return days === 1 ? '1 day ago' : `${days} days ago`;
  }

  return past.toLocaleDateString('en-US', {
    timeZone: renderedAt === undefined ? undefined : 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};
