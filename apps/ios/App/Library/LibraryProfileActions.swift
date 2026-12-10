import Core
import SwiftUI

/// The profile's own actions as system toolbar items, each once (owner,
/// 10 Dec: native toolbar buttons only, no inline copies): yours Edit
/// profile and Settings; a member's Follow (Settings is the viewer's, Edit
/// yours). No profile is shared: only a year in Stats has Share (owner,
/// 10 Dec). Open wide on the page's bar, held tall on the menu's, closed on
/// the page's.
struct LibraryProfileActions: ToolbarContent {
    let isOwner: Bool
    /// A member's Follow, signed in; nil for yours or signed out.
    var follow: Follow?
    let bold: Bool
    let openSettings: OpenSettingsAction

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
        if let follow {
            ToolbarItem(placement: .topBarTrailing) {
                followButton(follow)
            }
        }
        if isOwner {
            ToolbarItem(placement: .topBarTrailing) {
                Button { openSettings(.profile) } label: {
                    Label("Edit profile", glyph: .pencil15, bold: bold)
                }
            }
        }
        if isOwner {
            ToolbarItem(placement: .topBarTrailing) {
                Button { openSettings() } label: {
                    Label(.settings, glyph: .settings22, bold: bold)
                }
            }
        }
    }

    @ViewBuilder
    private func followButton(_ follow: Follow) -> some View {
        switch follow.state {
        case let .following(following):
            Button(action: follow.press) {
                Label(following ? "Following" : "Follow", glyph: following ? .userCheck15 : .userPlus15, bold: bold)
            }
            .disabled(follow.busy)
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
