import Core
import SwiftUI

/// A group of Connected apps' rows (spec, closed `s2`): its title, its note
/// beside it (under it where it doesn't fit), then the rows 16 below.
struct ConnectionsGroup<Content: View>: View {
    let title: String
    /// Beside the title: what the group needs ("Needs Plex Pass")
    var note: String?
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Spacing.s16) {
                    heading
                    Spacer(minLength: 0)
                    noteText
                }
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    heading
                    noteText
                }
            }
            content
        }
    }

    private var heading: some View {
        Text(verbatim: title)
            .kitFont(.title3)
            .foregroundStyle(.white)
            .fixedSize()
            .accessibilityAddTraits(.isHeader)
    }

    @ViewBuilder
    private var noteText: some View {
        if let note {
            Text(verbatim: note)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}
