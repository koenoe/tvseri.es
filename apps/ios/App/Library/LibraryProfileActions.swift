import Core
import SwiftUI

/// The profile's own actions as system toolbar items, each once (owner,
/// 10 Dec: no doubled actions, the native toolbar only): yours Edit
/// profile and Settings, no Share (owner, 10 Dec: not on your own); a
/// member's Share alone (Settings is the viewer's, Edit yours). A member's
/// Follow is the one action in the identity block, where it shows the
/// viewer's state. They sit where Settings sat: open wide on the page's
/// bar, otherwise on the menu's.
struct LibraryProfileActions: ToolbarContent {
    let isOwner: Bool
    let shareURL: URL?
    /// The profile's handle, for a member's Share label.
    let username: String
    let bold: Bool
    let openSettings: OpenSettingsAction

    var body: some ToolbarContent {
        if isOwner {
            ToolbarItem(placement: .topBarTrailing) {
                Button { openSettings(.profile) } label: {
                    Label("Edit profile", glyph: .pencil15, bold: bold)
                }
            }
        }
        if !isOwner, let shareURL {
            ToolbarItem(placement: .topBarTrailing) {
                ShareLink(item: shareURL) {
                    Label(.share, glyph: .share22, bold: bold)
                }
                .accessibilityLabel("Share @\(username)’s profile")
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
}

extension AppModel {
    /// A profile's web link (`/u/{username}`): what every profile Share sends.
    func profileURL(username: String) -> URL? {
        webURL("/u/\(username)")
    }
}
