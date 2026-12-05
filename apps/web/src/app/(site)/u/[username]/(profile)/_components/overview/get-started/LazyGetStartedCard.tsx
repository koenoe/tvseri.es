'use client';

import dynamic from 'next/dynamic';

/**
 * Get started's code loads only where the card renders: a new member's own
 * profile. Imported directly, the server's reference would put it in every
 * profile's first load. next/dynamic on purpose: the card is also rendered on
 * the server, which a client-only loader cannot do, and the server's HTML
 * preloads its code, so the card hydrates as soon as it can.
 */
const LazyGetStartedCard = dynamic(() => import('./GetStartedCard'));

export default LazyGetStartedCard;
