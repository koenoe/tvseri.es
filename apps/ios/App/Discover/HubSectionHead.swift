import Core
import SwiftUI

/// A hub section's head (the web's `HubSection` over `RowHeader`): the name
/// in title2, the line under it in caption white/60 on a phone and meta open
/// wide (its icon first where the server names one), and an action at the
/// line's end: Network's "All" closed and held tall, Genre's note open wide.
struct HubSectionHead<Action: View>: View {
    let section: Discover.Section
    @ViewBuilder var action: Action

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let line = section.description.text(wide: wide)
        HStack(alignment: .center, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: section.title)
                    .kitFont(.title2)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
                if !line.isEmpty {
                    IconLine(section.descriptionIcon?.glyph, font: wide ? .meta : .caption) {
                        Text(verbatim: line)
                            .kitFont(wide ? .meta : .caption)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .foregroundStyle(.white.opacity(0.6))
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            // The section's own words, drawn while it loads (the web's skeletons carry their headings).
            .unredacted()
            action
        }
        // Open wide the head's line is 44 tall (`HUB_HEAD`).
        .frame(minHeight: wide ? 44 : nil)
    }
}

extension HubSectionHead where Action == EmptyView {
    init(section: Discover.Section) {
        self.init(section: section) { EmptyView() }
    }
}

/// The phone's "→ All …" row under a section: 44 to the touch, or a row of its
/// own under a hairline (`ruled`, Where's).
struct HubAllRow: View {
    let label: String
    let route: DiscoverRoute
    var ruled = false

    var body: some View {
        NavigationLink(value: route) {
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: .arrowRight16, size: 14, textStyle: .footnote)
                    .accessibilityHidden(true)
                Text(verbatim: label)
                    .kitFont(.meta, weight: .medium)
                    .lineLimit(1)
            }
            .foregroundStyle(.white.opacity(0.8))
            .frame(maxWidth: ruled ? .infinity : nil, minHeight: ruled ? 48 : 44, alignment: .leading)
            .overlay(alignment: .top) {
                if ruled {
                    Rectangle().fill(.white.opacity(0.07)).frame(height: 1)
                }
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}

/// The small pill with a leading arrow a row's head ends in (the web's
/// `RowLink`): "All", "All countries", "All 86 series".
struct HubRowLink: View {
    let label: String
    let target: LandingTarget

    var body: some View {
        if let route = DiscoverRoute(target) {
            NavigationLink(value: route) {
                CapsuleLabel(verbatim: label, glyph: .arrowRight16, size: .compact)
            }
            .buttonStyle(.borderedCapsule(.compact))
        }
    }
}
