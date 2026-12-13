import Core
import SwiftUI

/// Home, as the web's: the Spotlight owning the top, then when signed in
/// the personal rows (Get started / Continue watching, This week for you,
/// Because you watched, More {genre}, If you liked X) interwoven with the
/// shared editorial sections in the web's order (signed out starts directly
/// with Top picks).
struct HomeScreen: View {
    var onOpenLibrary: (LibraryDestination) -> Void = { _ in }
    /// The Library's History from one source (nil: all), as the sync note's
    /// link (the web's `/u/<you>/history?from=bbc-sync`).
    var onOpenHistory: (ProfileWatchSource?) -> Void = { _ in }

    @Environment(AppModel.self) var model
    @State private var home: Home?
    @State private var failed = false
    /// Fractional Spotlight slide state isolated from `HomeScreen.body`
    /// so 120 Hz Spotlight drags never re-evaluate the Home scroll view.
    @State private var ground = SpotlightGround()
    @State private var wasBackgrounded = false
    @State private var safeAreaInsets = EdgeInsets()
    /// The screen's height, for the Spotlight's stage open wide: measured
    /// here, unless a host already knows it (a snapshot that lays the page
    /// out taller than the screen).
    @State private var measuredScreenHeight: CGFloat = 0
    @State private var toast = ToastCenter()
    /// Continue watching's Remote and watch history, in every pose.
    @State private var presenter = OverlayPresenter<SeriesOverlay>()
    @State private var day = HomeDayMemo()
    @Environment(\.spotlightScreenHeight) var hostScreenHeight
    @Environment(\.homeStackCovered) private var stackCovered
    @Environment(\.pose) var pose
    /// The app's day: a premiere that aired since the answer leaves the page.
    @Environment(\.today) var today
    @Environment(\.openSettings) var openSettings
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.kitWide) var kitWide

    var body: some View {
        let forms = overlayForms
        content
            .environment(\.toastCenter, toast)
            .environment(\.openSeriesHistory, { seriesID in
                openHistoryByID(seriesID)
            })
            .duoOverlays(
                overlays,
                toast: toast,
                sheet: { forms.sheet($0) },
                cardHeader: { forms.cardHeader($0) },
                cardBody: { forms.cardBody($0, maxContentHeight: $1) },
                cardFill: { forms.cardFill($0, expanded: $1) },
                panels: { forms.panels($0) }
            )
            .task { await load() }
            .onChange(of: scenePhase) { _, newPhase in
                switch newPhase {
                case .background:
                    wasBackgrounded = true
                case .active where wasBackgrounded:
                    wasBackgrounded = false
                    Task { await load() }
                default:
                    break
                }
            }
            .onChange(of: model.phase) { _, _ in
                Task { await model.homeViewer.load(model: model) }
            }
            .onChange(of: stackCovered) { wasCovered, isCovered in
                if wasCovered && !isCovered && model.phase == .signedIn {
                    Task { await model.homeViewer.load(model: model) }
                }
            }
            #if DEBUG
            .modifier(OpenSeriesAtLaunch())
            #endif
    }

    private var overlayForms: SeriesOverlayForms {
        SeriesOverlayForms(
            toast: toast,
            onOpenHistory: { target in
                openHistory(page: target.page, series: target.series)
            },
            onClose: { overlays.close() }
        )
    }

    @ViewBuilder private var content: some View {
        // Memory only: the splash restored the device's Home off the main
        // thread under its cover (`LaunchSplashOverlay.prewarm`).
        let activeHome = home ?? model.cached(.home)
        let loading = activeHome == nil
        if loading && failed {
            FullScreenMessage {
                Text(.homeUnavailable)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
            } action: {
                TryAgainButton(.capsule(.md)) { await load() }
            }
        } else {
            // One tree: the real page on a placeholder answer until Home
            // lands, then the same views on the answer, so nothing is rebuilt
            // and nothing moves. Each section pulses itself, never the page.
            page(day.onDay(activeHome ?? .placeholder, today: today), placeholder: loading)
                .placeholderPage(loading)
                // Its snapshot frames are kept apart from the loaded page's.
                .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    // The feed (`HomeScreen+Feed.swift`) reads the screen's state through
    // these: `@State` stays private, so its first value is made once.
    var spotlightGround: SpotlightGround { ground }
    var overlays: OverlayPresenter<SeriesOverlay> { presenter }
    var insets: EdgeInsets {
        get { safeAreaInsets }
        nonmutating set { safeAreaInsets = newValue }
    }
    var screenHeight: CGFloat {
        get { measuredScreenHeight }
        nonmutating set { measuredScreenHeight = newValue }
    }

    func openContinueRemote(_ item: HomeMe.ContinueItem, anchor: CGRect) {
        let page = SeriesPage(id: item.seriesId, region: Locale.appRegion, model: model)
        Task { await page.load() }
        let target = SeriesOverlayTarget(page: page, fallbackSeries: stub(for: item), anchorFrame: anchor)
        overlays.open(.remote(target))
    }

    private func openHistory(page: SeriesPage, series: Series) {
        overlays.open(.history(SeriesOverlayTarget(page: page, fallbackSeries: series)))
    }

    /// The sync note's link: History in the Library, or the service's own
    /// card in Settings' Connected apps.
    func openSyncNote(_ destination: HomeMe.SyncNote.Destination) {
        switch destination {
        case let .history(source):
            onOpenHistory(source)
        case let .connectedApps(service):
            openSettings(.connectedApps, focusing: service)
        }
    }

    func openContinueHistory(_ item: HomeMe.ContinueItem) {
        let region = Locale.appRegion
        let page = SeriesPage(id: item.seriesId, region: region, model: model)
        Task { await page.load() }
        openHistory(page: page, series: model.stored(.series(item.seriesId, region: region)) ?? stub(for: item))
    }

    private func openHistoryByID(_ seriesID: Int) {
        let region = Locale.appRegion
        let page = SeriesPage(id: seriesID, region: region, model: model)
        Task { await page.load() }
        openHistory(page: page, series: model.stored(.series(seriesID, region: region)) ?? Series.untitled(id: seriesID))
    }

    /// The row's series until its page answers: its title on its colour.
    private func stub(for item: HomeMe.ContinueItem) -> Series {
        var stub = Series.placeholder(ground: item.backdropColor, id: item.seriesId)
        stub.title = item.title
        return stub
    }

    func load() async {
        failed = false
        async let viewerTask: Void = model.homeViewer.load(model: model)
        failed = await model.loadPage(.home, showing: home) { home = $0 } != nil
        await viewerTask
    }
}
