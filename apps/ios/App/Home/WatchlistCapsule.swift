import AuthenticationServices
import Core
import SwiftUI

/// Home's Watchlist (a Premieres ticket, Pick one): the bordered sm capsule
/// with the plus, as the boards' `k-btn k-sm k-borderedbtn`. Signed out it
/// opens sign-in, as the web's and the series hero's circles do. Signed in
/// it waits for the marking routes: drawn invisible, so it keeps its place
/// and nothing moves between the two states.
///
/// Inside a tile that opens the series, the tile draws `Room` where the
/// capsule goes and the capsule sits over it (`watchlistOverRoom(title:)`), outside
/// the tile's link, so a tap on it never opens the series.
struct WatchlistCapsule: View {
    let title: String

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        let signedIn = model.phase == .signedIn
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            Self.face
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.capsule)
        .tint(.white)
        .disabled(model.isSigningIn)
        .opacity(signedIn ? 0 : 1)
        .allowsHitTesting(!signedIn)
        .accessibilityHidden(signedIn)
        .accessibilityLabel(Text(.watchlist))
        .accessibilityHint(Text(verbatim: title))
    }

    private static var face: some View {
        Label {
            Text(.watchlist)
        } icon: {
            GlyphImage(glyph: .plus16)
        }
        .kitFont(.bodySm, weight: .medium)
        .lineLimit(1)
    }

    /// The capsule's place inside a tile: its exact size, invisible.
    struct Room: View {
        var body: some View {
            Button {} label: { WatchlistCapsule.face }
                .buttonStyle(.bordered)
                .buttonBorderShape(.capsule)
                .hidden()
                .anchorPreference(key: WatchlistRoomKey.self, value: .bounds) { $0 }
        }
    }
}

/// A glyph at the reader's legibility weight.
private struct GlyphImage: View {
    let glyph: Glyph

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Image(glyph.image(bold: legibility == .bold))
            .accessibilityHidden(true)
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
    func watchlistOverRoom(title: String) -> some View {
        overlayPreferenceValue(WatchlistRoomKey.self) { anchor in
            GeometryReader { proxy in
                if let anchor {
                    let rect = proxy[anchor]
                    WatchlistCapsule(title: title)
                        .frame(width: rect.width, height: rect.height)
                        .offset(x: rect.minX, y: rect.minY)
                }
            }
        }
    }
}
