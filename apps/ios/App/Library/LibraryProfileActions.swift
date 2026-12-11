import Core
import SwiftUI

/// The profile page's own action, on the landing's bar only (owner, 10 Dec:
/// a page's bar holds only that page's actions): a member's Follow, a native
/// toolbar item, never in their identity. Yours has none: Settings (with
/// your profile in it) is the gear by the menu's identity. No profile is
/// shared: only a year in Stats has Share. Mounted on every page from the
/// first frame and switched with `.hidden()`, never created by an `if`
/// (ACTION-AUDIT LB10), so a page switch rebuilds no platform item.
struct LibraryProfileActions: ToolbarContent {
    /// A member's Follow, signed in; nil for yours or signed out.
    var follow: Follow?
    /// The landing is shown: the one page whose bar holds Follow.
    let isShown: Bool
    let bold: Bool

    /// Follow as the viewer stands with the member (the web's
    /// `ProfileAction`): disabled while their profile loads, while a press
    /// is out, and when the API couldn't say.
    struct Follow {
        enum State: Equatable {
            case loading
            /// The API couldn't say whether the viewer follows them.
            case unavailable
            case following(Bool)
        }

        let state: State
        /// A follow write is out: one press, one write.
        let busy: Bool
        let press: () -> Void
    }

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            followButton(follow)
        }
        .visibilityPriority(.high)
        .hidden(!isShown || follow == nil)
    }

    @ViewBuilder
    private func followButton(_ follow: Follow?) -> some View {
        switch follow?.state ?? .loading {
        case let .following(following):
            Button { follow?.press() } label: {
                Label(following ? "Following" : "Follow", glyph: following ? .userCheck15 : .userPlus15, bold: bold)
            }
            .disabled(follow?.busy ?? true)
        case .unavailable:
            Button {} label: {
                Label("Follow", glyph: .userPlus15, bold: bold)
            }
            .disabled(true)
            .accessibilityLabel("Follow, unavailable right now")
        case .loading:
            Button {} label: {
                Label("Follow", glyph: .userPlus15, bold: bold)
            }
            .disabled(true)
        }
    }
}
