import Core

/// The one sheet a series page shows at a time (HIG Sheets).
enum SeriesSheet: Hashable, @MainActor DuoOverlay {
    /// The episode modal, zoomed from its tile; `picksDate` from a tile's
    /// "Add a date…", on the date picker.
    case episode(Episode.Ref, picksDate: Bool = false)
    /// Cast and crew, from the faces.
    case credits
    /// The whole description, from Read more.
    case storyline
    /// The Remote: every action on the series, from the bar's ⋯.
    case remote
    /// Your circle on this series, from the Circle row.
    case circle
    /// The watch history editor: a `ClosedBottomCard` closed, a `.sheet` held tall, a full modal in the page open wide.
    case history(season: Int?)
    /// "I'm up to…" bulk-up-to sheet from the Seen-before card, or at the
    /// tile it was asked from.
    case upTo(Episode.Ref? = nil)
    /// Liquid Glass season picker panel.
    case season

    var id: Self { self }

    var wideForm: DuoWideForm {
        switch self {
        case .remote: .popover
        case .episode, .history: .modal
        case .credits, .storyline, .circle, .upTo: .inspector
        // Open wide the season menu is its own `.popover` (`SeasonPanel`).
        case .season: .none
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case .credits, .circle: ClosedCardStyle(sizing: .expandable)
        case .history: .watchHistory
        case .storyline, .upTo, .season: ClosedCardStyle(sizing: .fit)
        case .remote: .remote
        case .episode: ClosedCardStyle(sizing: .large, overlayGrabber: true)
        }
    }
}
