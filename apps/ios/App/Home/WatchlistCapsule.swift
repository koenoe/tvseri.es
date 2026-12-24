import Core
import SwiftUI

/// Home's Watchlist (Pick one): the bordered sm capsule. Signed out it opens
/// sign-in; signed in it reflects live watchlist state (`On watchlist` /
/// `Watchlist`), a flat ghost until the library is known, and toggles through the shared press (`AppModel.press`).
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
    @Environment(\.signInActions) private var signInActions
    @State private var tapTick = 0

    var body: some View {
        let state = model.listState(.watchlist, seriesID: seriesID, fallback: fallback)
        let isOn = state.isOn ?? false

        let button = Button {
            let outcome = model.press(.watchlist, seriesID: seriesID, fallback: fallback, toast: toast, signIn: signInActions)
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

    private static var face: some View {
        CapsuleLabel(title: .watchlist, glyph: .bookmark20)
    }

    private static var onFace: some View {
        CapsuleLabel(title: LocalizedStringResource(stringLiteral: "On watchlist"), glyph: .bookmarkFilled24)
    }

    private static var sizerFace: some View {
        CapsuleLabel(title: LocalizedStringResource(stringLiteral: "On watchlist"), glyph: .bookmark20)
    }
}
