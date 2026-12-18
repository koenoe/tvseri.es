import Core
import SwiftUI

/// A group of Connected apps' rows (spec, closed `s2`, `p1`): its title, its
/// note a fact pill 10 beside it (under it where it doesn't fit), then the
/// rows 16 below.
struct ConnectionsGroup<Content: View>: View {
    let title: String
    /// Beside the title: what the group needs ("Needs Plex Pass")
    var note: String?
    @ViewBuilder let content: Content

    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) {
                    heading
                    noteText
                }
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    heading
                    noteText
                }
            }
            content
        }
        .ghostPulse(redaction.isGhost)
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
            BadgePill(text: note, variant: .fact)
        }
    }
}
