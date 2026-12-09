import Core
import SwiftUI

/// The one presentation host behind a profile's pages: its toast and every
/// overlay they open (the Remote, a series' watch history, a calendar day and
/// the pickers), in the surface each Duo pose gives it. The member profile
/// shell and the Library tab each own one; pages reach it through the
/// environment (`.profilePresenter(_:)`), so the calls live here once.
@MainActor
@Observable
final class ProfilePresenter {
    let session: ProfileSession
    let toast = ToastCenter()
    let presentation = DuoPresentationCoordinator<ProfileOverlay>(
        surface: { target, pose, wide in
            switch target {
            case .remote, .history, .calendarDay:
                switch pose {
                case .tall: .sheet
                case .closed: .card
                case .wide: wide ? .panel : .card
                }
            case .libraryStatus, .libraryFilter, .historyCameFrom, .historyJump, .statsYears:
                pose == .closed ? .card : .sheet
            }
        },
        asyncTransition: { updates in
            withAnimation(.snappy(duration: 0.25), updates)
        }
    )
    /// Kept in step with the window by the host (`.profilePresenter(_:)`).
    var reduceMotion = false

    init(session: ProfileSession) {
        self.session = session
    }

    func open(_ overlay: ProfileOverlay) {
        withAnimation(animation(0.24)) {
            presentation.open(overlay)
        }
    }

    /// The series' Remote; `frame` anchors the open-wide popover. From a
    /// context menu it waits for the menu to finish closing first.
    func openRemote(
        seriesID: Int,
        title: String,
        poster: String,
        backdrop: String = "",
        color: String = "",
        frame: CGRect = .zero,
        fromContextMenu: Bool = false,
        model: AppModel
    ) {
        let page = SeriesPage(id: seriesID, region: session.region, model: model)
        let target = ProfileRemoteTarget(
            seriesID: seriesID,
            title: title,
            anchorFrame: frame,
            page: page,
            fallbackSeries: Self.placeholderSeries(id: seriesID, title: title, poster: poster, backdrop: backdrop, color: color)
        )
        Task { await page.load() }
        withAnimation(animation(0.24)) {
            presentation.open(.remote(target), after: fromContextMenu ? .milliseconds(180) : .zero)
        }
    }

    /// A series' watch history, opened from a context menu.
    func openHistory(
        seriesID: Int,
        title: String,
        poster: String,
        backdrop: String,
        color: String,
        model: AppModel
    ) {
        let page = SeriesPage(id: seriesID, region: session.region, model: model)
        Task { await page.load() }
        openHistory(
            page: page,
            series: Self.placeholderSeries(id: seriesID, title: title, poster: poster, backdrop: backdrop, color: color),
            afterContextMenu: true
        )
    }

    /// A series' watch history from the Remote: it takes the Remote's place.
    func openHistory(page: SeriesPage, series: Series, afterContextMenu: Bool = false) {
        let target = ProfileHistoryTarget(page: page, fallbackSeries: series)
        let hadRemotePanel: Bool = if case .remote = presentation.inPageTarget { true } else { false }
        withAnimation(animation(0.25)) {
            presentation.open(
                .history(target),
                dismissFirst: hadRemotePanel,
                after: afterContextMenu ? .milliseconds(180) : .zero
            )
        }
    }

    func openCalendarDay(date: String, frame: CGRect) {
        session.selectedCalendarDay = date
        open(.calendarDay(ProfileCalendarDayTarget(date: date, anchorFrame: frame)))
    }

    private func animation(_ duration: Double) -> Animation? {
        reduceMotion ? nil : .snappy(duration: duration)
    }

    private static func placeholderSeries(
        id: Int,
        title: String,
        poster: String,
        backdrop: String,
        color: String
    ) -> Series {
        var series = Series.placeholder(ground: color, id: id)
        series.title = title
        series.art.poster = poster
        series.art.backdrop = backdrop
        return series
    }
}

extension View {
    /// Hosts `presenter`'s overlays and toast over this view and hands it to
    /// the pages inside.
    func profilePresenter(_ presenter: ProfilePresenter) -> some View {
        modifier(ProfilePresenterHost(presenter: presenter))
    }
}

private struct ProfilePresenterHost: ViewModifier {
    let presenter: ProfilePresenter

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .environment(presenter)
            .modifier(
                ProfileOverlayHost(
                    presentation: presenter.presentation,
                    session: presenter.session,
                    toast: presenter.toast,
                    onOpenHistory: { page, series in
                        presenter.openHistory(page: page, series: series)
                    }
                )
            )
            .onAppear { presenter.reduceMotion = reduceMotion }
            .onChange(of: reduceMotion) { _, next in presenter.reduceMotion = next }
    }
}
