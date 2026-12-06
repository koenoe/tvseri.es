import Core

/// The one sheet a series page shows at a time (HIG Sheets).
enum SeriesSheet: Hashable, Identifiable {
    /// The episode modal, zoomed from its tile.
    case episode(Episode.Ref)
    /// Cast and crew, from the faces.
    case credits
    /// The whole description, from Read more.
    case storyline

    var id: Self { self }
}
