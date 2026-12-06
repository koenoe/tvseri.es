import { appError } from '../_lib/appRoute';

/**
 * Any `/api/app/*` path no route claims (Next prefers every real route to
 * this catch-all): the app's own 404, so a build that asks for a path this
 * server doesn't have reads the contract instead of the website's HTML
 * not-found page
 */
const notFound = (): Response => appError('NotFound', 404);

export {
  notFound as DELETE,
  notFound as GET,
  notFound as HEAD,
  notFound as PATCH,
  notFound as POST,
  notFound as PUT,
};
