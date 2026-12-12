import AuthenticationServices
import Core
import SwiftUI

/// Home's Watchlist (a Premieres ticket, Pick one, Versus): the bordered sm
/// capsule. Signed out it opens sign-in; signed in it reflects live watchlist
/// state (`On watchlist` / `Watchlist`), a flat ghost until the library is known,
/// and toggles through the shared press (`AppModel.press`).
struct WatchlistCapsule: View {
    let seriesID: Int
    let title: String
    var fullWidth = false
    /// White while off (the web's primary "+ Watchlist" in a landing's mark
    /// pair); outlined with its faint fill once on, like everywhere else.
    var solid = false
    /// What the answer that drew it says (`onWatchlist`), until the library
    /// is known: a landing's Pick one has it, so it never draws a ghost.
    var fallback: Bool?

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @State private var tapTick = 0

    var body: some View {
        let state = model.listState(.watchlist, seriesID: seriesID, fallback: fallback)
        let isOn = state.isOn ?? false

        let button = Button {
            let outcome = model.press(.watchlist, seriesID: seriesID, fallback: fallback, toast: toast, signIn: webAuthenticationSession)
            if outcome == .started {
                tapTick += 1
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
        Group {
            if solid && !isOn {
                button.buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: fullWidth))
            } else {
                button.buttonStyle(.borderedCapsule(active: isOn, minWidth: solid ? nil : Self.smMinWidth, fullWidth: fullWidth))
            }
        }
        .opacity(state.isBusy ? 0.6 : 1)
        .disabled(model.isSigningIn || state.isBusy)
        // A flat ghost in the capsule's own box until the library is known.
        .ghostFace(Capsule(), active: state.isOn == nil)
        .sensoryFeedback(.selection, trigger: tapTick)
        .accessibilityLabel(isOn ? Text("On watchlist") : Text(.watchlist))
        .accessibilityHint(Text(verbatim: title))
        .accessibilityAddTraits(isOn ? [.isToggle, .isSelected] : .isToggle)
    }

    static let smMinWidth: CGFloat = 138

    fileprivate static var face: some View {
        CapsuleLabel(title: .watchlist, glyph: .bookmark20)
    }

    private static var onFace: some View {
        CapsuleLabel(title: LocalizedStringResource(stringLiteral: "On watchlist"), glyph: .bookmarkFilled24)
    }

    private static var sizerFace: some View {
        CapsuleLabel(title: LocalizedStringResource(stringLiteral: "On watchlist"), glyph: .bookmark20)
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
