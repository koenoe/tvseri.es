import Core
import SwiftUI

/// A person's page (PERSON-10DEC, board P-refined), pushed on the stack it
/// opened from. It works signed out, as the website; signed in, the
/// viewer's part (`/me`: the watched line and each series' mark) comes with
/// it. Its first frame is the page drawn on a placeholder answer.
struct PersonScreen: View {
    let route: PersonRoute

    @Environment(AppModel.self) private var model
    @State private var page: PersonPage?
    @State private var me: PersonMe?
    /// `/me` failed: the page draws as for everyone, with no room held.
    @State private var meFailure: PageFailure?
    /// Why the page has nothing to draw; a 404 wins over a kept copy.
    @State private var failure: PageFailure?
    @State private var presentation = OverlayPresenter<PersonSheet>()
    /// Which of their series the list shows: the page's Filter sheet sets it.
    @State private var seriesFilter = PersonPage.Filter.ID.all

    var body: some View {
        let answer = page ?? model.cached(.person(route.id))
        let loading = answer == nil
        let shown = answer ?? .placeholder(id: route.id, name: route.name)
        Group {
            // The web's `PersonRoute`: its not-found view for an unknown
            // id, the data-down page while nothing came.
            if let failure, failure == .notFound || loading {
                PageFailureView(failure: failure) { await load() }
            } else {
                PersonPageView(
                    page: shown,
                    me: viewerPart,
                    holdsWatched: model.phase == .signedIn && viewerPart == nil && meFailure == nil,
                    loading: loading,
                    filter: $seriesFilter,
                    open: { presentation.open($0) },
                    retry: { await load(fresh: true) }
                )
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
            }
        }
        .offlinePage(failure == .offline && loading, needing: .offlinePerson) { await load() }
        .background(Color(.ground).ignoresSafeArea())
        .navigationTitle(Text(verbatim: answer?.name ?? route.name))
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .tabToolbar {
            // Both on the bar from the first frame, disabled until the page
            // lands; Filter hidden for a list with nothing to choose, both
            // hidden over the failure page (nothing to filter or share).
            // Share first after Back, as on the series page (owner, 11 Dec).
            let failed = failure != nil && (failure == .notFound || loading)
            ShareToolbarItem(url: shareURL(answer), subject: answer?.name ?? "", isHidden: failed)
            LibraryFilterToolbarItem(isEnabled: !loading, isHidden: failed || (!loading && shown.series.filters.count < 2)) {
                presentation.open(.seriesFilter)
            }
        }
        // Scrolling inside an overlay never pops the page.
        .background {
            NavigationPopLock(locked: presentation.inPageTarget != nil)
                .frame(width: 0, height: 0)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
        .duoOverlays(presentation) { sheet in
            PersonOverlays(page: shown, filter: $seriesFilter, onClose: close).sheet(sheet)
        } cardHeader: { sheet in
            PersonOverlays(page: shown, filter: $seriesFilter, onClose: close).cardHeader(sheet)
        } cardBody: { sheet, maxContentHeight in
            PersonOverlays(page: shown, filter: $seriesFilter, onClose: close).cardBody(sheet, maxContentHeight: maxContentHeight)
        } cardFill: { _, _ in
            CardLiquidGlassFill()
        } panels: { panel in
            PersonOverlays(page: shown, filter: $seriesFilter, onClose: close).panels(panel)
        }
        // A family name opens their page on this stack.
        .opensPeople(closed: presentation.activeTarget == nil, close: close)
        // The viewer's part is one member's: it never outlives their
        // session, even if the next member's read fails.
        .onChange(of: model.phase) { _, _ in
            me = nil
            meFailure = nil
        }
        .task(id: model.phase) { await load() }
    }

    /// The viewer's part, signed in only: nil until it's in, and nil when its
    /// read failed, so the page draws as for everyone rather than "watched
    /// nothing".
    private var viewerPart: PersonMe? {
        guard model.phase == .signedIn else { return nil }
        return me ?? model.cached(.personMe(route.id))
    }

    private func shareURL(_ answer: PersonPage?) -> URL? {
        guard let answer, !answer.path.isEmpty else { return nil }
        return model.webURL(answer.path)
    }

    private func close() {
        presentation.close()
    }

    private func load(fresh: Bool = false) async {
        async let viewer: Void = loadViewerPart()
        let id = route.id
        // The last failure stands until the answer, as Home's.
        failure = await model.loadPage(.person(id), showing: fresh ? nil : page, failed: failure) { page = $0 }
        if failure == .notFound { page = nil }
        await viewer
    }

    private func loadViewerPart() async {
        guard model.phase == .signedIn else { return }
        meFailure = await model.loadPage(.personMe(route.id), showing: me, failed: meFailure) { me = $0 }
    }
}

/// The one overlay a person page shows at a time (HIG Sheets): the whole
/// biography from Read more, the awards from "All 12", and the series
/// list's Filter from the bar.
enum PersonSheet: Hashable, @MainActor DuoOverlay {
    case biography
    case awards
    case seriesFilter

    var id: Self { self }

    /// The Filter is a system sheet open wide, as every Filter sheet.
    var wideForm: DuoWideForm { self == .seriesFilter ? .sheet : .inspector }

    var cardStyle: ClosedCardStyle {
        switch self {
        case .biography: ClosedCardStyle(sizing: .fit)
        case .awards, .seriesFilter: ClosedCardStyle(sizing: .expandable)
        }
    }
}
