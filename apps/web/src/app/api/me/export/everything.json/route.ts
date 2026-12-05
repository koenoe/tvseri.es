import type { NextRequest } from 'next/server';

import { forwardExport } from '../forward';

export function GET(req: NextRequest) {
  return forwardExport(req, 'everything.json');
}
