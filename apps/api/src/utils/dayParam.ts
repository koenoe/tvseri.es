import { addDaysUtc, todayUtc } from '@tvseri.es/utils';
import * as v from 'valibot';

/**
 * `?date=YYYY-MM-DD` for the date-pure home routes: exactly yesterday, today
 * or tomorrow (UTC), compared as date strings. A wider window would let the
 * date make the API build (and cache) an unbounded number of days.
 */
export const DayQuerySchema = v.object({
  date: v.pipe(
    v.string(),
    v.isoDate(),
    v.check((date) => {
      const today = todayUtc();
      return (
        date === addDaysUtc(today, -1) ||
        date === today ||
        date === addDaysUtc(today, 1)
      );
    }, 'Date out of range'),
  ),
});
