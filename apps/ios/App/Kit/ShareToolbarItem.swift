import SwiftUI

/// A page's Share (ACTION-AUDIT §0, trailing slot 4): only on Series, Person
/// and Stats (owner rule 10), the same item on all three. It's on the bar
/// from the first frame, disabled until the page knows its link, so it
/// never pops in late.
struct ShareToolbarItem: ToolbarContent {
    /// The page's web link; nil while it isn't known.
    let url: URL?
    /// The share sheet's subject (a series' or person's name).
    var subject = ""
    /// What VoiceOver says, where "Share" alone would be vague (a year's).
    var accessibilityLabel: String?
    /// Off the bar where the page has nothing to share (it failed).
    var isHidden = false

    @Environment(\.legibilityWeight) private var legibility

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            ShareLink(
                item: url ?? Self.unknown,
                subject: subject.isEmpty ? nil : Text(verbatim: subject)
            ) {
                Label(.share, glyph: .share22, bold: legibility == .bold)
            }
            .disabled(url == nil)
            .accessibilityLabel(accessibilityLabel.map { Text(verbatim: $0) } ?? Text(.share))
        }
        .visibilityPriority(.high)
        .tabHidden(isHidden)
    }

    /// Stands in, disabled, until the page's link is known.
    private static let unknown = URL(filePath: "/")
}
