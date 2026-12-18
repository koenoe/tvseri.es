'use client';

import { createContext } from 'react';

/**
 * How often the head's Review was pressed: each press opens the pass with
 * its review list out (the list is the server's, so this is how it hears)
 */
export const ReviewAskedContext = createContext(0);
