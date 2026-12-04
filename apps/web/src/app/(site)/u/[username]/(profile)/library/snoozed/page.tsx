import { shelfRoute } from '../_components/shelfRoute';

const route = shelfRoute('snoozed');

export const generateMetadata = route.generateMetadata;

export default route.Page;
