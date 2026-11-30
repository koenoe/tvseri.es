import { shelfRoute } from '../_components/shelfRoute';

const route = shelfRoute('favourites');

export const generateMetadata = route.generateMetadata;

export default route.Page;
