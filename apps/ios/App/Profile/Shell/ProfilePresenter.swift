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
    /// Hands one overlay to the next on real completion, so a request from
    /// a context menu or the Remote simply waits for what's leaving.
    let presentation = OverlayPresenter<ProfileOverlay>()

    init(session: ProfileSession) {
        self.session = session
    }

    func open(_ overlay: ProfileOverlay) {
        presentation.open(overlay)
    }

    /// The series' Remote; `frame` anchors the open-wide popover.
    func openRemote(
        seriesID: Int,
        title: String,
        poster: String,
        backdrop: String = "",
        color: String = "",
        frame: CGRect = .zero,
        model: AppModel
    ) {
        let page = SeriesPage(id: seriesID, region: session.region, model: model)
        let fallback = Self.placeholderSeries(id: seriesID, title: title, poster: poster, backdrop: backdrop, color: color)
        Task { await page.load() }
        presentation.open(.series(.remote(SeriesOverlayTarget(page: page, fallbackSeries: fallback, anchorFrame: frame))))
    }

    /// A series' watch history by its id (a lane's or a History row's).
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
            series: Self.placeholderSeries(id: seriesID, title: title, poster: poster, backdrop: backdrop, color: color)
        )
    }

    /// A series' watch history from the Remote: it takes the Remote's place.
    func openHistory(page: SeriesPage, series: Series) {
        presentation.open(.series(.history(SeriesOverlayTarget(page: page, fallbackSeries: series))))
    }

    func openCalendarDay(date: String, frame: CGRect) {
        session.selectedCalendarDay = date
        open(.calendarDay(ProfileCalendarDayTarget(date: date, anchorFrame: frame)))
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

    @Environment(AppModel.self) private var model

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
            // A long-press menu's Open Remote, from the pages and the
            // overlays alike (a calendar day's tickets).
            .environment(\.openSeriesRemote) { tile in
                presenter.openRemote(
                    seriesID: tile.id,
                    title: tile.title,
                    poster: tile.poster,
                    backdrop: tile.backdrop,
                    color: tile.color,
                    model: model
                )
            }
    }
}
