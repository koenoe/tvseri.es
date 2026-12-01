import IndexPage, { indexMetadata } from '../_discover/lists/IndexPage';

export const metadata = indexMetadata('decade');

/** `/decade`: every decade landing (`IndexPage`); Discover's Before 1990 opens it */
export default function Page() {
  return <IndexPage kind="decade" />;
}
