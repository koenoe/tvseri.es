import Core
import SwiftUI

/// Home, as the web's: the Spotlight owning the top, then when signed in
/// the personal rows (Finish setting up / Continue watching, This week for you,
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
    @State private var failure: PageFailure?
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
    @Environment(\.accessibilityReduceMotion) var reduceMotion
    /// The app's day: a premiere that aired since the answer leaves the page.
    @Environment(\.today) var today
    @Environment(\.openSettings) var openSettings
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.kitWide) var kitWide

    var body: some View {
        let forms = overlayForms
        content
            .offlinePage(failure == .offline && answer == nil, needing: .tabHome, wordmark: true) { await load() }
            .environment(\.toastCenter, toast)
            .environment(\.openSeriesRemote) { tile in
                openRemote(tile)
            }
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
            .modifier(OpenAtLaunch())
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

    /// Memory only: the splash restored the device's Home off the main
    /// thread under its cover (`LaunchSplashOverlay.prewarm`).
    private var answer: Home? { home ?? model.cached(.home) }

    @ViewBuilder private var content: some View {
        let activeHome = answer
        let loading = activeHome == nil
        if loading && failure != nil {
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

    /// A series' Remote from a Continue watching ⋯ (anchored on it) or a
    /// long-press menu's Open Remote.
    func openRemote(_ tile: SeriesMenuTile, anchor: CGRect = .zero) {
        let page = SeriesPage(id: tile.id, region: Locale.appRegion, model: model)
        Task { await page.load() }
        let target = SeriesOverlayTarget(page: page, fallbackSeries: stub(for: tile), anchorFrame: anchor)
        overlays.open(.remote(target))
    }

    private func openHistory(page: SeriesPage, series: Series) {
        overlays.open(.history(SeriesOverlayTarget(page: page, fallbackSeries: series)))
    }

    /// The sync note's link: History in the Library, or a service's card
    /// on Connected apps.
    func openSyncNote(_ destination: HomeMe.SyncNote.Destination) {
        switch destination {
        case let .history(source):
            onOpenHistory(source)
        case let .connectedApp(service):
            openSettings.connectedApp(service)
        }
    }

    /// The tile's series until its page answers: its title on its colour.
    private func stub(for tile: SeriesMenuTile) -> Series {
        var stub = Series.placeholder(ground: tile.color, id: tile.id)
        stub.title = tile.title
        return stub
    }

    func load() async {
        async let viewerTask: Void = model.homeViewer.load(model: model)
        // The last failure stands until the answer: the page that said so
        // stays up, its Try again busy.
        failure = await model.loadPage(.home, showing: home, failed: failure) { home = $0 }
        await viewerTask
    }
}
