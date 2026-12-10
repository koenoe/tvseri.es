import Core
import SwiftUI

extension AppModel {
    /// A profile's web link (`/u/{username}`): what every profile Share sends.
    func profileURL(username: String) -> URL? {
        webURL("/u/\(username)")
    }
}

extension View {
    /// A member's page's Share: the web profile's link, in the toolbar.
    func profileShareToolbar(username: String) -> some View {
        modifier(ProfileShareToolbar(username: username))
    }
}

private struct ProfileShareToolbar: ViewModifier {
    let username: String

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility

    func body(content: Content) -> some View {
        content.toolbar {
            if let url = model.profileURL(username: username) {
                ToolbarItem(placement: .topBarTrailing) {
                    ShareLink(item: url) {
                        Label(.share, glyph: .share22, bold: legibility == .bold)
                    }
                }
            }
        }
    }
}

/// Your identity's Share (LIBRARY-STRUCTURE-10DEC): a 44 pt bordered circle
/// beside Edit, so Share goes wherever the identity goes, never a toolbar
/// that leaves with the panel.
struct ProfileShareCircle: View {
    let url: URL

    var body: some View {
        ShareLink(item: url) {
            GlyphIcon(glyph: .share22, size: 16, textStyle: .subheadline)
                .accessibilityHidden(true)
        }
        .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
        .accessibilityLabel("Share your profile")
    }
}
