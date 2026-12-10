import SwiftUI

/// One row of the Library's menu (`X-hub-root` `.mrow`), drawn by the
/// shared `MenuRowLabel`: the destination's glyph, its name and its count.
/// The sidebar (open wide, and sliding over the page held tall) marks the
/// shown page; the collapsed root list (closed) adds the line of what's in
/// each and a chevron.
struct LibraryMenuRow: View {
    enum Style {
        case sidebar(selected: Bool)
        case root
    }

    let destination: LibraryDestination
    let style: Style
    var subtitle: String?
    var count: Int?
    let action: () -> Void

    @Environment(\.libraryIsOwner) private var isOwner

    var body: some View {
        Button(action: action) {
            MenuRowLabel(
                glyph: destination.glyph,
                glyphFit: CGSize(width: 17, height: 17),
                title: destination.title(isOwner: isOwner),
                subtitle: isRoot ? subtitle : nil,
                selected: selected,
                accessibilityValue: accessibilityValue
            ) {
                // The sidebar's Overview names the next episode instead of a count.
                if !isRoot, let subtitle, !subtitle.isEmpty {
                    Text(subtitle)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                        .frame(maxWidth: 190, alignment: .trailing)
                }

                if let count {
                    // The web's shelf rows count at `text-[14px] leading-5`.
                    Text(count.formatted())
                        .kitFont(.bodySm, lineHeight: 20)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(count == 0 ? 0.4 : 0.6))
                }

                // The hub's chevron is 13 medium where Settings' is 14: each
                // as its board was signed off; one size is the owner's call.
                if isRoot {
                    GlyphIcon(glyph: .chevronRight13, size: 13, weight: .medium)
                        .foregroundStyle(.white.opacity(0.4))
                        .accessibilityHidden(true)
                }
            }
        }
        // The hub's rows have no press fill, as signed off; Settings' do.
        .buttonStyle(.plain)
    }

    private var isRoot: Bool {
        if case .root = style { true } else { false }
    }

    private var selected: Bool {
        if case let .sidebar(selected) = style { selected } else { false }
    }

    /// The line and the count, as the row shows them.
    private var accessibilityValue: String {
        [subtitle, count.map { $0.formatted() }]
            .compactMap { $0 }
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
    }
}
