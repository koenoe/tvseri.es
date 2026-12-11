import Core
import SwiftUI

/// A series opened in an overlay away from its own page (Home, a profile,
/// Search): its page loads behind the overlay, its stub draws until then.
struct SeriesOverlayTarget: Identifiable, Equatable {
    let id = UUID()
    let page: SeriesPage
    let fallbackSeries: Series
    /// The button it opened from: the Remote's popover grows out of it.
    var anchorFrame = CGRect.zero

    var series: Series { page.series ?? fallbackSeries }

    static func == (lhs: SeriesOverlayTarget, rhs: SeriesOverlayTarget) -> Bool {
        lhs.id == rhs.id
    }
}

/// A series' Remote or watch history, opened away from its page.
enum SeriesOverlay: @MainActor DuoOverlay {
    case remote(SeriesOverlayTarget)
    case history(SeriesOverlayTarget)

    var target: SeriesOverlayTarget {
        switch self {
        case let .remote(target), let .history(target): target
        }
    }

    var id: UUID { target.id }

    var wideForm: DuoWideForm {
        switch self {
        case .remote: .popover
        case .history: .modal
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case .remote: .remote
        case .history: .watchHistory
        }
    }
}

/// `SeriesOverlay`'s three forms, for every host that shows one.
@MainActor
struct SeriesOverlayForms {
    let toast: ToastCenter
    /// The Remote's Edit watch history.
    let onOpenHistory: (SeriesOverlayTarget) -> Void
    let onClose: () -> Void

    @ViewBuilder
    func sheet(_ overlay: SeriesOverlay) -> some View {
        switch overlay {
        case let .remote(target):
            RemoteSheet(
                series: target.series,
                page: target.page,
                toast: toast,
                onOpenHistory: { onOpenHistory(target) }
            )
        case let .history(target):
            WatchHistorySheet(page: target.page, series: target.series, toast: toast, asSheet: true, onClose: onClose)
        }
    }

    @ViewBuilder
    func cardHeader(_ overlay: SeriesOverlay) -> some View {
        if case let .remote(target) = overlay {
            OverlayHeader(title: target.series.title, lightSurface: true, onClose: onClose)
        }
    }

    @ViewBuilder
    func cardBody(_ overlay: SeriesOverlay, maxContentHeight: CGFloat) -> some View {
        switch overlay {
        case let .remote(target):
            RemoteCardKeys(
                series: target.series,
                page: target.page,
                toast: toast,
                onOpenHistory: { onOpenHistory(target) },
                onClose: onClose,
                maxHeight: maxContentHeight
            )
        case let .history(target):
            WatchHistorySheet(page: target.page, series: target.series, toast: toast, asSheet: false, onClose: onClose)
        }
    }

    @ViewBuilder
    func cardFill(_ overlay: SeriesOverlay, expanded: Bool) -> some View {
        switch overlay {
        case .remote:
            Color.white
        case let .history(target):
            ExpandingCardFill(expanded: expanded, ground: .watchHistoryGround(target.series))
        }
    }

    /// Open wide: the Remote's popover and the history modal.
    @ViewBuilder
    func panels(_ overlay: SeriesOverlay?, leadingBarInset: CGFloat = 0, trailingBarInset: CGFloat = 0) -> some View {
        let remote: SeriesOverlayTarget? = if case let .remote(target) = overlay { target } else { nil }
        let history: WatchHistoryItem? = if case let .history(target) = overlay {
            WatchHistoryItem(page: target.page, series: target.series)
        } else {
            nil
        }
        ZStack {
            RemotePopoverOverlay(
                item: remote,
                series: \.series,
                page: \.page,
                toast: toast,
                anchorFrame: \.anchorFrame,
                onOpenHistory: onOpenHistory,
                onClose: onClose
            )
            WatchHistoryModal(
                history: history,
                toast: toast,
                leadingBarInset: leadingBarInset,
                trailingBarInset: trailingBarInset,
                onClose: onClose
            )
        }
    }
}
