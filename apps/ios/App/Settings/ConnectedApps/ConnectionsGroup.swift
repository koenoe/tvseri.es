import Core
import SwiftUI

/// A group of Connected apps' cards (the web's `AppGroup`): a quiet dot and
/// its title, a line on how the cards are ordered, then the cards 16 apart.
struct ConnectionsGroup<Content: View>: View {
    let group: ConnectedApps.Groups.Streaming
    /// The hint's link: Settings' Streaming services, whose order the cards keep
    let onOpenServices: () -> Void
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s6) {
                HStack(spacing: Spacing.s8) {
                    Circle()
                        .fill(.white.opacity(0.35))
                        .frame(width: 6, height: 6)
                        .accessibilityHidden(true)
                    Text(verbatim: group.title)
                        .kitFont(.body, weight: .medium)
                        .foregroundStyle(.white)
                }
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
                Button(action: onOpenServices) {
                    Text(hint)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(.isLink)
            }
            content
        }
    }

    /// "Problems first, then in the order of your streaming services", the
    /// link's words underlined
    private var hint: AttributedString {
        var link = AttributedString(group.hint.link)
        link.underlineStyle = Text.LineStyle(pattern: .solid, color: .white.opacity(0.35))
        link.foregroundColor = .white.opacity(0.8)
        return AttributedString(group.hint.lead + " ") + link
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
