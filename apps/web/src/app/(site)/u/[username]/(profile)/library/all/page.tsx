import { shelfRoute } from '../_components/shelfRoute';

const route = shelfRoute('all');

export const generateMetadata = route.generateMetadata;

export default route.Page;
