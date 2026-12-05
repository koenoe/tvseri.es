import IndexPage, { indexMetadata } from '../_discover/lists/IndexPage';

export const metadata = indexMetadata('language');

export default function Page() {
  return <IndexPage kind="language" />;
}
