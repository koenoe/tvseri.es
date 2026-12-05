import Header from '@/components/header/Header';
import ForbiddenView from '@/components/ui/error/ForbiddenView';

export default function Forbidden() {
  return <ForbiddenView header={<Header />} />;
}
