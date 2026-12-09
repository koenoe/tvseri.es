import Core
import SwiftUI

extension ClosedCardStyle {
    /// Watch history closed: drags between medium and full height, its
    /// content running under the grabber.
    static let watchHistory = ClosedCardStyle(sizing: .expandable, overlayGrabber: true)
}

extension Color {
    /// The history editor's surface, the board's `--k-editor-surface`:
    /// `color-mix(in srgb, var(--k-show-ink) 97%, white)`.
    static func watchHistoryGround(_ series: Series) -> Color {
        Color(ink: series.art.backdropColor).mix(with: .white, by: 0.03, in: .device)
    }
}

/// A series' watch history, as its overlays show it.
struct WatchHistoryItem: Equatable {
    let page: SeriesPage
    let series: Series
    var season: Int?

    static func == (lhs: WatchHistoryItem, rhs: WatchHistoryItem) -> Bool {
        lhs.page === rhs.page && lhs.season == rhs.season
    }
}

/// Open wide, watch history as the full-width modal over the page.
struct WatchHistoryModal: View {
    let history: WatchHistoryItem?
    let toast: ToastCenter
    var leadingBarInset: CGFloat = 0
    var trailingBarInset: CGFloat = 0
    let onClose: () -> Void

    var body: some View {
        WideModalOverlay(
            item: history,
            leadingBarInset: leadingBarInset,
            trailingBarInset: trailingBarInset,
            onClose: onClose
        ) { history in
            WatchHistorySheet(
                page: history.page,
                series: history.series,
                initialSeason: history.season,
                toast: toast,
                asSheet: false,
                onClose: onClose
            )
        } background: { history in
            Color.watchHistoryGround(history.series)
        }
    }
}
