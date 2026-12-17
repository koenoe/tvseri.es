import Core
import SwiftUI

/// A group of Connected apps' cards (the web's `AppGroup`): a quiet dot and
/// its title, its note beside it (under it where it doesn't fit), a line on
/// how the cards are ordered where the group has one (its list-order
/// glyph, its link to Streaming services), then the cards 16 apart.
struct ConnectionsGroup<Content: View>: View {
    let title: String
    /// Beside the title: what the group needs ("Needs Plex Pass")
    var note: String?
    /// "Problems first, then in the order of your", then the link's words
    var hint: ConnectedApps.Groups.Streaming.Hint?
    /// The hint's link: Settings' Streaming services, whose order the cards keep
    var onOpenServices: () -> Void = {}
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s6) {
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
                if let hint {
                    LinkedNote(glyph: .listOrder14, lead: hint.lead, link: hint.link, action: onOpenServices)
                }
            }
            content
        }
    }

    private var heading: some View {
        HStack(spacing: Spacing.s8) {
            Circle()
                .fill(.white.opacity(0.35))
                .frame(width: 6, height: 6)
                .accessibilityHidden(true)
            Text(verbatim: title)
                .kitFont(.body, weight: .medium)
                .foregroundStyle(.white)
                .fixedSize()
        }
        .accessibilityElement(children: .combine)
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

/// "More you can connect": an overline and a hairline to the end, over the
/// services the member doesn't have (the web's `MORE` divider).
struct ConnectionsDivider: View {
    let title: String

    var body: some View {
        HStack(spacing: Spacing.s12) {
            Text(verbatim: title)
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize()
            Rectangle()
                .fill(.white.opacity(0.1))
                .frame(height: 1)
                .accessibilityHidden(true)
        }
        .padding(.top, Spacing.s8)
        .accessibilityAddTraits(.isHeader)
    }
}
