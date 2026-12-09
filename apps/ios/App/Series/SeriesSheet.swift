import Core

/// The one sheet a series page shows at a time (HIG Sheets).
enum SeriesSheet: Hashable, Identifiable {
    /// The episode modal, zoomed from its tile.
    case episode(Episode.Ref)
    /// Cast and crew, from the faces.
    case credits
    /// The whole description, from Read more.
    case storyline
    /// The Remote: every action on the series, from the bar's ⋯.
    case remote
    /// Your circle on this series, from the Circle row.
    case circle
    /// The watch history editor: a `ClosedBottomCard` closed, a `.sheet` held tall, a full modal in the page open wide (`isFullModal`).
    case history(season: Int?)
    /// "I'm up to…" bulk-up-to sheet from the Seen-before card.
    case upTo
    /// Liquid Glass season picker panel.
    case season

    var id: Self { self }

    var isEpisode: Bool {
        if case .episode = self { return true }
        return false
    }

    var isFullModal: Bool {
        switch self {
        case .episode, .history: true
        default: false
        }
    }
}
