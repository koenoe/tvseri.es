import { menuSuite } from './helpers/menuSuite';

// Opening it and its keyboard focus are Menu.test.tsx's; the Back and the
// real click target need a browser
menuSuite(['back', 'page-chosen', 'signed-in']);
