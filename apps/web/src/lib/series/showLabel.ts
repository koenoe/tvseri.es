import 'server-only';

import { loadSeriesOrNull } from './loaders';
import { showLabelOf } from './showLabelOf';

/** "Task (2025)" from the cached show; "this series" when it can't be read */
export async function showLabel(seriesId: number): Promise<string> {
  return showLabelOf(await loadSeriesOrNull(seriesId));
}
