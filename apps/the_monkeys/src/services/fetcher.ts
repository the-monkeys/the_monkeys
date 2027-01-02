import axiosInstance from './api/axiosInstance';
import axiosInstanceNoAuth from './api/axiosInstanceNoAuth';
import axiosInstanceNoAuthV2 from './api/axiosInstanceNoAuthV2';
import axiosInstanceV2 from './api/axiosInstanceV2';

// Fetcher function for authenticated API requests
export const authFetcher = (url: string) =>
  axiosInstance.get(url).then((res) => res.data);

// Axios errors may carry search text, URLs and headers. Let the caller
// handle the rejection without copying request details to the console.
export const fetcher = (url: string, signal?: AbortSignal) =>
  axiosInstanceNoAuth.get(url, { signal }).then((res) => res.data);

export const authFetcherV2 = (url: string) =>
  axiosInstanceV2.get(url).then((res) => res.data);

export const fetcherV2 = (
  url: string,
  signal?: AbortSignal,
  timeout?: number
) =>
  axiosInstanceNoAuthV2.get(url, { signal, timeout }).then((res) => res.data);
