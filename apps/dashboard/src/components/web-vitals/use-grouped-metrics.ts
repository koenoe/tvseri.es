import { useMemo } from 'react';

import { useMetricsCountries, useMetricsRoutes } from '@/lib/api/hooks';
import {
  EMPTY_GROUPED,
  groupCountriesByStatus,
  groupRoutesByStatus,
} from '@/lib/api/utils';
import type { MetricType } from '@/lib/web-vitals';

type GroupedMetricsParams = Readonly<{
  country: string | undefined;
  days: number;
  device: string;
  metric: MetricType;
}>;

export function useGroupedMetrics({
  country,
  days,
  device,
  metric,
}: GroupedMetricsParams) {
  const routes = useMetricsRoutes({ country, days, device });
  const countries = useMetricsCountries({ days, device });

  const routeRows = routes.data?.routes;
  const countryRows = countries.data?.countries;

  const routesGrouped = useMemo(
    () => (routeRows ? groupRoutesByStatus(routeRows, metric) : EMPTY_GROUPED),
    [routeRows, metric],
  );
  const countriesGrouped = useMemo(
    () =>
      countryRows ? groupCountriesByStatus(countryRows, metric) : EMPTY_GROUPED,
    [countryRows, metric],
  );

  // Either list failing is the section's error: its empty columns would read
  // as "nothing rated" (Try again fetches both)
  const failed = routes.isError ? routes : countries.isError ? countries : null;
  const failure = failed && {
    error: failed.error,
    refetch: () => Promise.all([routes.refetch(), countries.refetch()]),
  };

  return {
    countriesGrouped,
    failure,
    isLoading: routes.isLoading || countries.isLoading,
    routesGrouped,
  };
}
