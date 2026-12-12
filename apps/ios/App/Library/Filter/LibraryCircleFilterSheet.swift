import Core
import SwiftUI

/// A member's Circle's Filter sheet (ACTION-AUDIT LB48: a list's filter is
/// the page's Filter sheet, never inline): Show, who they follow or who
/// follows them, with the server's titles and counts. A pick applies at
/// once and the sheet stays, as a shelf's Show.
struct LibraryCircleFilterSheet: View {
    @Bindable var session: ProfileSession
    var asSheet = true
    let onClose: () -> Void

    var body: some View {
        if let circle = session.circle {
            LibraryFilterSheet(asSheet: asSheet, onClose: onClose) {
                LibraryFilterSection(title: "Show") {
                    row(circle.copy.following, kind: .following)
                    if let followers = circle.copy.followers {
                        row(followers, kind: .followers)
                    }
                }
            }
        }
    }

    private func row(_ list: ProfileCircle.ListCopy, kind: ProfileSocialKind) -> some View {
        let selected = session.circleVisitorKind == kind
        return LibraryFilterRow(title: list.title, count: list.count, glyph: selected ? .check16 : nil, selected: selected) {
            session.circleVisitorKind = kind
        }
    }
}
