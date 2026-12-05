import IndexPage, { indexMetadata } from '../_discover/lists/IndexPage';

export const metadata = indexMetadata('country');

export default function Page() {
  return <IndexPage kind="country" />;
}
