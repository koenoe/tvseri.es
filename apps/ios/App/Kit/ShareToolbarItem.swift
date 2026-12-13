import SwiftUI

/// A page's Share (ACTION-AUDIT §0, trailing slot 4) on Series, Person and
/// Stats, the same item on all three. It's on the bar from the first frame,
/// disabled until the page knows its link, so it never pops in late.
struct ShareToolbarItem: ToolbarContent {
    /// The page's web link; nil while it isn't known.
    let url: URL?
    /// The share sheet's subject (a series' or person's name).
    var subject = ""
    /// What VoiceOver says, where "Share" alone would be vague (a year's).
    var accessibilityLabel: String?
    /// Off the bar where the page has nothing to share (it failed).
    var isHidden = false

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            ShareKey(url: url, subject: subject)
                .accessibilityLabel(accessibilityLabel.map { Text(verbatim: $0) } ?? Text(.share))
        }
        .visibilityPriority(.high)
        .tabHidden(isHidden)
    }
}

/// The app's one Share: a page's web link through the system share sheet,
/// with the bars' label and glyph. The page bars and the long-press menus of
/// series tiles and faces (owner, 12 Dec) all share through it.
struct ShareKey: View {
    /// The page's web link; nil while it isn't known (disabled).
    let url: URL?
    /// The share sheet's subject (a series' or person's name).
    var subject = ""

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        ShareLink(
            item: url ?? Self.unknown,
            subject: subject.isEmpty ? nil : Text(verbatim: subject)
        ) {
            Label(.share, glyph: .share22, bold: legibility == .bold)
        }
        .disabled(url == nil)
    }

    /// Stands in, disabled, until the page's link is known.
    private static let unknown = URL(filePath: "/")
}
