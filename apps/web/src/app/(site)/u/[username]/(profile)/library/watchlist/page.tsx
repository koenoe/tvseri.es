import { shelfRoute } from '../_components/shelfRoute';

const route = shelfRoute('watchlist');

export const generateMetadata = route.generateMetadata;

export default route.Page;
