'use client';

import QuietClose from '@/components/ui/button/QuietClose';

import { useSetupClose } from './SetupClosable';

/** At the eyebrow's first line, top right: 22/14, from 680 wide 26/18 */
const PLACE = 'top-5.5 right-3.5 @[680px]:top-6.5 @[680px]:right-4.5';

/** The card's × (`passes-spec` §1.9) */
export default function SetupCloseButton({
  label,
}: Readonly<{ label: string }>) {
  const close = useSetupClose();
  return close ? (
    <QuietClose className={PLACE} label={label} onClick={close} />
  ) : null;
}
