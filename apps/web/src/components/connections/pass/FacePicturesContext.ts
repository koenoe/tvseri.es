import { createContext } from 'react';

/**
 * When a face may load its pictures: `now` in view, `idle` under the pass in
 * front of it while it may still open, `never` there where passes only stack
 * (the welcome)
 */
export type FacePictures = 'idle' | 'never' | 'now';

export const FacePicturesContext = createContext<FacePictures>('now');
