'use client';

import { dotLabels } from '@/components/ui/dots/dotLabels';
import PageDots from '@/components/ui/dots/PageDots';
import cn from '@/lib/cn';
import { pad2 } from '@/lib/format/pad2';

import { SPOTLIGHT_DOTS } from './slideFrame';
import styles from './spotlight.module.css';

type Props = Readonly<{
  countdownKey: string;
  current: number;
  hydrated: boolean;
  onCountdownEnd: () => void;
  onCountdownStart: () => void;
  /** a dot is hovered or focused: decode its backdrop, so a press switches at once */
  onIntent: (index: number) => void;
  onSelect: (index: number) => void;
  onTogglePlay: () => void;
  /** the pressed slide's backdrop is still decoding: its countdown waits */
  pending: boolean;
  /** no autoplay: the pill is solid and pauses nothing */
  reducedMotion: boolean;
  running: boolean;
  titles: ReadonlyArray<string>;
  userPaused: boolean;
}>;

/** The pill's fill before its countdown runs: empty, or full with reduced motion (which never counts down) */
const STILL_FILL =
  'absolute inset-0 block origin-left scale-x-0 rounded-full bg-white motion-reduce:scale-x-100';

const COUNTDOWN = cn(
  'absolute inset-0 block rounded-full bg-white transition-opacity duration-200',
  styles.countdown,
);

/**
 * The spotlight's dots (`PageDots`, Apple TV's): the current one a pill
 * whose white fill grows over the slide's 8s (it is the countdown, one
 * finite CSS animation; paused, it freezes and dims). Pressing the pill (or
 * Space on the focused row) pauses or plays; pressing another dot goes to
 * its slide and starts its fill. With reduced motion nothing counts down:
 * the pill is solid and the dots or a swipe move the slides.
 */
export default function Dots({
  countdownKey,
  current,
  hydrated,
  onCountdownEnd,
  onCountdownStart,
  onIntent,
  onSelect,
  onTogglePlay,
  pending,
  reducedMotion,
  running,
  titles,
  userPaused,
}: Props) {
  const count = titles.length;
  const counting = hydrated && !pending && !reducedMotion;
  const countdownStyle = {
    animationPlayState: running ? 'running' : 'paused',
  } as const;
  const countdownClasses = cn(COUNTDOWN, !running && 'opacity-45');
  const labels = dotLabels(titles);
  const hint = reducedMotion
    ? undefined
    : `Press Space to ${userPaused ? 'play' : 'pause'} the slideshow`;
  const fill = counting ? (
    <i
      className={countdownClasses}
      data-countdown=""
      key={countdownKey}
      onAnimationEnd={onCountdownEnd}
      onAnimationStart={onCountdownStart}
      style={countdownStyle}
    />
  ) : (
    <i className={STILL_FILL} />
  );
  const onPressCurrent = reducedMotion ? undefined : onTogglePlay;

  return (
    <div className={SPOTLIGHT_DOTS}>
      {/* polite only while it holds still: a rotating slideshow stays quiet */}
      <span aria-live={running ? 'off' : 'polite'} className="sr-only">
        Series {pad2(current + 1)} of {count}
      </span>
      <PageDots
        current={current}
        fill={fill}
        hint={hint}
        label="Trending series"
        labels={labels}
        onIntent={onIntent}
        onPressCurrent={onPressCurrent}
        onSelect={onSelect}
        tipAlign="responsive"
        titles={titles}
      />
    </div>
  );
}
