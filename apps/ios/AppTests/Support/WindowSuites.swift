import Testing

/// The suites that put a window on screen take turns: two key windows must
/// never interleave across a suspension.
@Suite(.serialized) enum WindowSuites {}
