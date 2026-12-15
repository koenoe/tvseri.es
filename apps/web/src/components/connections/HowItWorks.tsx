import { HowItWorksButton } from '@/components/extension/HowItWorks';
import { MD_BUTTON } from '@/lib/connections/appButtons';

/**
 * A service row's How it works: the extension page's button, in the size
 * of the row's other buttons, naming what it explains to a screen reader
 */
export default function HowItWorks() {
  return <HowItWorksButton className={MD_BUTTON} context="the extension" />;
}
