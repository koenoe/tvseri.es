import AuthenticationServices
import Core
import SwiftUI

/// Home's Watchlist (a Premieres ticket, Pick one, Versus): the bordered sm
/// capsule. Signed out it opens sign-in; signed in it reflects live watchlist
/// state (`On watchlist` / `Watchlist`) and toggles optimistically via
/// `AppModel.homeViewer`.
struct WatchlistCapsule: View {
    let seriesID: Int
    let title: String
    var fullWidth = false

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @State private var tapTick = 0

    var body: some View {
        let signedIn = model.phase == .signedIn
        let viewer = model.homeViewer
        let isOn = signedIn && viewer.watchlistIds.contains(seriesID)
        let isBusy = signedIn && viewer.togglingWatchlist.contains(seriesID)
        let started = signedIn && (viewer.inProgressIds.contains(seriesID) || viewer.watchedIds.contains(seriesID))
        let allWatched = signedIn && viewer.watchedIds.contains(seriesID)

        Button {
            if signedIn {
                let plan = SeriesAction.toggleWatchlist(
                    currentlyOn: isOn,
                    started: started,
                    allWatched: allWatched,
                    quiet: true
                ).plan()
                switch plan {
                case .blocked(let message):
                    toast?.show(message)
                case .run:
                    tapTick += 1
                    viewer.toggleWatchlist(seriesID: seriesID, model: model) {
                        toast?.show(MarkingCopy.errorMessage, isError: true)
                    }
                }
            } else {
                Task { await model.signIn(with: webAuthenticationSession) }
            }
        } label: {
            ZStack {
                Self.sizerFace.hidden()
                if isOn {
                    Self.onFace
                } else {
                    Self.face
                }
            }
        }
        .buttonStyle(.borderedCapsule(active: isOn, minWidth: Self.smMinWidth, fullWidth: fullWidth))
        .opacity(isBusy ? 0.6 : 1)
        .disabled(model.isSigningIn || isBusy)
        .sensoryFeedback(.selection, trigger: tapTick)
        .accessibilityLabel(isOn ? Text("On watchlist") : Text(.watchlist))
        .accessibilityHint(Text(verbatim: title))
        .accessibilityAddTraits(isOn ? [.isToggle, .isSelected] : .isToggle)
    }

    static let smMinWidth: CGFloat = 138

    fileprivate static var face: some View {
        CapsuleLabel(title: .watchlist, glyph: .plus16)
    }

    private static var onFace: some View {
        CapsuleLabel(title: LocalizedStringResource(stringLiteral: "On watchlist"), glyph: .bookmarkFilled24)
    }

    private static var sizerFace: some View {
        CapsuleLabel(title: LocalizedStringResource(stringLiteral: "On watchlist"), glyph: .plus16)
    }

    /// The capsule's place inside a tile: its exact size, invisible.
    struct Room: View {
        var body: some View {
            Button {} label: { WatchlistCapsule.sizerFace }
                .buttonStyle(.borderedCapsule(minWidth: WatchlistCapsule.smMinWidth))
                .hidden()
                .anchorPreference(key: WatchlistRoomKey.self, value: .bounds) { $0 }
        }
    }
}

private nonisolated struct WatchlistRoomKey: PreferenceKey {
    static var defaultValue: Anchor<CGRect>? { nil }

    static func reduce(value: inout Anchor<CGRect>?, nextValue: () -> Anchor<CGRect>?) {
        value = value ?? nextValue()
    }
}

extension View {
    /// Puts the tile's Watchlist capsule over its `Room`.
    func watchlistOverRoom(seriesID: Int, title: String, alignment: Alignment = .trailing) -> some View {
        overlayPreferenceValue(WatchlistRoomKey.self) { anchor in
            GeometryReader { proxy in
                if let anchor {
                    let rect = proxy[anchor]
                    WatchlistCapsule(seriesID: seriesID, title: title)
                        .frame(width: rect.width, height: rect.height, alignment: alignment)
                        .offset(x: rect.minX, y: rect.minY)
                }
            }
        }
    }
}
