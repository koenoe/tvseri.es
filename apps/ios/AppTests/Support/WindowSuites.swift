import Testing

/// The suites that put a window on screen take turns: two key windows must
/// never interleave across a suspension. Their review PNGs are all written
/// before the run ends (`SnapshotPNG`).
@Suite(.serialized, .drainsSnapshots) enum WindowSuites {}
