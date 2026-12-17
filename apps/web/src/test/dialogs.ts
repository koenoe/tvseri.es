import { MotionGlobalConfig } from 'motion/react';

/**
 * jsdom has HTMLDialogElement but no showModal/close: stands in for the
 * browser's part (the `open` attribute, the close event), its motion
 * skipped. For `beforeAll`.
 */
export function stubDialogs() {
  MotionGlobalConfig.skipAnimations = true;
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
