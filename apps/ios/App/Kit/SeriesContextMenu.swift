import AuthenticationServices
import Core
import SwiftUI

/// What a series tile knows for its long-press menu: the share's subject,
/// the Remote's stand-in until the series answers, and the tile's own words
/// for what the member's state may not hold yet.
struct SeriesMenuTile: Equatable, Sendable {
    let id: Int
    var title = ""
    var poster = ""
    var backdrop = ""
    var color = ""
    /// The tile's word (`inferredHasAired()`); a ticket's: its episode is out.
    var hasAired = true
    /// On the owner's Stopped shelf.
    var stopped = false
    /// The next episode the tile shows (Up next, the lane), and its title.
    var nextCode: String?
    var nextTitle: String?
}

extension SeriesMenuTile {
    /// A Continue watching row: its next episode, and its art for the Remote.
    init(_ item: HomeMe.ContinueItem) {
        self.init(
            id: item.seriesId,
            title: item.title,
            poster: item.poster,
            backdrop: item.backdrop,
            color: item.backdropColor,
            nextCode: item.code.isEmpty ? nil : item.code,
            nextTitle: item.episodeTitle
        )
    }
}

private struct OpenSeriesRemoteKey: EnvironmentKey {
    static let defaultValue: (@MainActor @Sendable (SeriesMenuTile) -> Void)? = nil
}

extension EnvironmentValues {
    /// Opens a series' Remote from a long-press menu: set where the
    /// viewer's own in-progress surfaces live (Home, the Library).
    var openSeriesRemote: (@MainActor @Sendable (SeriesMenuTile) -> Void)? {
        get { self[OpenSeriesRemoteKey.self] }
        set { self[OpenSeriesRemoteKey.self] = newValue }
    }
}

extension View {
    /// The long-press menu on a series tile (`SeriesMenu`, owner 12 Dec):
    /// lifts only the real tile with `.contentShape(.contextMenuPreview,
    /// shape)` and lists the keys `SeriesMenu` gives `surface` for the
    /// viewer's state; no menu at all where it lists none.
    func seriesContextMenu(
        _ tile: SeriesMenuTile,
        on surface: SeriesMenu.Surface,
        in shape: some Shape
    ) -> some View {
        modifier(SeriesContextMenuModifier(tile: tile, surface: surface, shape: AnyShape(shape)))
    }
}

private struct SeriesContextMenuModifier: ViewModifier {
    let tile: SeriesMenuTile
    let surface: SeriesMenu.Surface
    let shape: AnyShape

    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        if model.phase != .signedIn && !surface.allowsSignedOut {
            content
        } else {
            content
                .contentShape(.contextMenuPreview, shape)
                .contextMenu {
                    SeriesMenuKeys(tile: tile, surface: surface)
                }
                // The menu's facts and the share's link, kept on the device,
                // read in on the press (a tile without its own zoom
                // source's warm: Search's).
                .warmsOnPress(warm)
        }
    }

    private func warm() {
        guard tile.id > 0 else { return }
        let model = model
        let id = tile.id
        Task { await SeriesPage.restoreKept(id, region: Locale.appRegion, model: model) }
    }
}

/// The menu's keys, as `SeriesMenu` lists them.
struct SeriesMenuKeys: View {
    let tile: SeriesMenuTile
    let surface: SeriesMenu.Surface

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.openSeriesRemote) private var openSeriesRemote
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let state = state
        let sections = SeriesMenu.sections(on: surface, state)
        // A key is in a menu once, so it is its own identity.
        ForEach(sections.indices, id: \.self) { index in
            Section {
                ForEach(sections[index], id: \.self) { item in
                    key(item, state: state)
                }
            }
        }
    }

    private var state: SeriesMenu.State {
        let region = Locale.appRegion
        let signedIn = model.phase == .signedIn
        let me = signedIn ? model.seriesStore.entry(tile.id).me ?? model.stored(.seriesMe(tile.id, region: region)) : nil
        let viewer = model.homeViewer
        return SeriesMenu.State(
            signedIn: signedIn,
            seriesID: tile.id,
            on: surface,
            me: me,
            watchlistIds: viewer.watchlistIds,
            inProgressIds: viewer.inProgressIds,
            watchedIds: viewer.watchedIds,
            airedHint: tile.hasAired,
            stoppedHint: tile.stopped,
            nextCode: tile.nextCode
        )
    }

    @ViewBuilder
    private func key(_ item: SeriesMenu.Item, state: SeriesMenu.State) -> some View {
        let label = item.label
        switch item {
        case .markSeries:
            Button { run(.markUnstartedSeries) } label: { eyeLabel(label) }
        case let .markNext(code):
            // The tile's episode title joins its own code only.
            let line = code.map { MenuText.episodeLine(code: $0, title: $0 == tile.nextCode ? tile.nextTitle : nil) }
            Button { run(.markNext) } label: { eyeLabel(label, subtitle: line ?? item.subtitle) }
        case .watchingAgain:
            Button { run(.toggleStop(latched: true)) } label: {
                Label(label, systemImage: "play.fill")
            }
        // Native menu toggles (owner, 12 Dec): the checkmark shows the state
        // before the tap, and the write toasts with Undo as every other key.
        case let .watchlist(on):
            Toggle(isOn: pressed(on) {
                run(.toggleWatchlist(currentlyOn: on, started: state.started, allWatched: state.allWatched, quiet: false))
            }) {
                Label(label, systemImage: "bookmark")
            }
        case let .favourite(on):
            Toggle(isOn: pressed(on) { run(.toggleFavourite(currentlyOn: on, quiet: false)) }) {
                Label(label, systemImage: "heart")
            }
        case .share:
            ShareKey(url: shareURL, subject: shareSubject)
        case .openRemote:
            Button {
                openSeriesRemote?(tile)
            } label: {
                Label(label, systemImage: "ellipsis.circle")
            }
        case .signIn:
            Button {
                Task { await model.signIn(with: webAuthenticationSession) }
            } label: {
                Label(label, systemImage: "person.crop.circle")
            }
            .disabled(model.isSigningIn)
        }
    }

    /// A menu toggle's state: what the viewer's state says, and a flip is
    /// the write (the store redraws it from the answer).
    private func pressed(_ on: Bool, flip: @escaping () -> Void) -> Binding<Bool> {
        Binding(get: { on }, set: { _ in flip() })
    }

    /// A menu key's second line is a `Text` beside its `Label` in the
    /// button's label: how iOS menus take a subtitle.
    @ViewBuilder
    private func eyeLabel(_ text: String, subtitle: String? = nil) -> some View {
        Label {
            Text(verbatim: text)
        } icon: {
            Glyph.eye20.systemImage(bold: legibility == .bold)
        }
        if let subtitle { Text(verbatim: subtitle) }
    }

    /// The Series page's own link: its slugged path once the series is in
    /// hand, else `/id`, which the website sends on to it.
    private var shareURL: URL? {
        model.webURL(Series.webPath(tile.id, series: kept))
    }

    private var shareSubject: String {
        kept?.title ?? tile.title
    }

    private var kept: Series? {
        model.cached(.series(tile.id, region: Locale.appRegion))
    }

    private func run(_ action: SeriesAction) {
        switch action.plan() {
        case let .blocked(message):
            toast?.show(message)
        case let .run(plan):
            let marks = model.marks(tile.id)
            let toast = toast
            Task { await marks.press(plan, toast: toast) }
        case .nothing:
            break
        }
    }
}
