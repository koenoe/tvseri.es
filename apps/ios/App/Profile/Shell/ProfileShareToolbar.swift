import Core
import SwiftUI

extension View {
    /// A profile page's Share: the web profile's link.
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
            if let url = model.webURL("/u/\(username)") {
                ToolbarItem(placement: .topBarTrailing) {
                    ShareLink(item: url) {
                        Label(.share, glyph: .share22, bold: legibility == .bold)
                    }
                }
            }
        }
    }
}
