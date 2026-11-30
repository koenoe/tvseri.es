import { shelfRoute } from '../_components/shelfRoute';

const route = shelfRoute('hidden');

export const generateMetadata = route.generateMetadata;

export default route.Page;
