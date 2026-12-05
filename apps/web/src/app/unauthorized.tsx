import Header from '@/components/header/Header';

import UnauthorizedForPath from './_unauthorized/UnauthorizedForPath';

export default function Unauthorized() {
  return <UnauthorizedForPath header={<Header />} />;
}
