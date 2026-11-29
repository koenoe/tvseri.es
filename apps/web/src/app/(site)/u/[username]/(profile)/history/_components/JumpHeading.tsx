import { CAME_FROM_HEADING } from './cameFromStyles';
import JumpHeadingText from './JumpHeadingText';

/** Above Jump to in the sidebar: what the numbers count */
export default function JumpHeading() {
  return (
    <div className={CAME_FROM_HEADING}>
      <JumpHeadingText title="Jump to" />
    </div>
  );
}
