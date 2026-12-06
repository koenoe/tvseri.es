import type { ComponentProps } from 'react';

import { type BadgeVariantProps, badgeStyles } from './buttonStyles';

/**
 * A small label: "New" on an option, an episode code (S04E02), a count, a
 * relation ("Follows you").
 *
 * @example
 * <Badge>New</Badge>
 * <Badge variant="code">S04E02</Badge>
 * <Badge variant="relation">Follows you</Badge>
 */
export default function Badge({
  className,
  variant,
  ...rest
}: ComponentProps<'span'> & BadgeVariantProps) {
  const classes = badgeStyles({ className, variant });
  return <span className={classes} {...rest} />;
}
