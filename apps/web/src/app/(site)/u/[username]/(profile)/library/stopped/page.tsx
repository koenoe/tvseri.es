import { shelfRoute } from '../_components/shelfRoute';

const route = shelfRoute('stopped');

export const generateMetadata = route.generateMetadata;

export default route.Page;
