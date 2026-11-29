/**
 * A dot segment, plain or encoded: a path holding one never matches an edge
 * allowlist (a normalising origin could resolve it to another route). A
 * regex source, used case-insensitively.
 */
export const DOT_SEGMENT_SOURCE = '\\.\\.|%2e';
