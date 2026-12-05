'use client';

import { create } from 'zustand';

import type { MonthKey } from '@/lib/profile/diary';

/**
 * Shared by the diary (main column) and Jump to (the sidebar, the phone's
 * sheet). One per tab: a module-level store.
 */
const useDiaryCursor = create<
  Readonly<{ active: MonthKey | null; jumping: boolean }>
>()(() => ({ active: null, jumping: false }));

export const setActiveMonth = (active: MonthKey | null) =>
  useDiaryCursor.setState({ active });

export const getActiveMonth = () => useDiaryCursor.getState().active;

export const setJumping = (jumping: boolean) =>
  useDiaryCursor.setState({ jumping });

/** Read outside render (the diary's landing effect) */
export const isJumping = () => useDiaryCursor.getState().jumping;

/**
 * The month you're reading; null before the diary has said, and while
 * `follow` is false (a hidden reader then doesn't re-render on every scrolled month)
 */
export const useActiveMonth = (follow = true): MonthKey | null =>
  useDiaryCursor((state) => (follow ? state.active : null));

/** A jump was asked for and its list hasn't landed yet */
export const useJumping = (): boolean =>
  useDiaryCursor((state) => state.jumping);
