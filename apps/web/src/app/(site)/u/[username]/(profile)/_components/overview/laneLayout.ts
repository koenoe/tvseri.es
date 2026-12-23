/**
 * The two lanes of an overview, shared by the owner's blocks and the lanes'
 * placeholders. Below 1280px the lanes are no boxes of their own (`contents`):
 * one stack with one gap, also where a lane has nothing to show at that width.
 */
export const LANES =
  'flex flex-col gap-5 xl:grid xl:grid-cols-2 xl:items-start';
export const LANE = 'contents xl:flex xl:min-w-0 xl:flex-col xl:gap-5';
