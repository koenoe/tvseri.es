import SwiftUI

/// One row of the Library's menu (`X-hub-root` `.mrow`): the destination's
/// glyph in a soft square, its name, a line of what's in it and its count.
/// The sidebar (open wide, and sliding over the page held tall) marks the
/// shown page; the collapsed root list (closed) adds the line of what's in
/// each and a chevron.
struct LibraryMenuRow: View {
    /// The gap between rows, so their icon tiles never touch (owner, 9 Dec:
    /// airy rows). Every stack of these rows uses it.
    static let spacing: CGFloat = 6

    enum Style {
        case sidebar(selected: Bool)
        case root
    }

    let destination: LibraryDestination
    let style: Style
    var subtitle: String?
    var count: Int?
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                GlyphIcon(glyph: destination.glyph, fitting: CGSize(width: 17, height: 17))
                    .foregroundStyle(.white)
                    .frame(width: iconBox, height: iconBox)
                    .background(.white.opacity(0.08), in: .rect(cornerRadius: 9))
                    .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: 3) {
                    Text(destination.title)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    if isRoot, let subtitle, !subtitle.isEmpty {
                        Text(subtitle)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                // The sidebar's Up next names the series it holds instead of a count.
                if !isRoot, let subtitle, !subtitle.isEmpty {
                    Text(subtitle)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                        .frame(maxWidth: 190, alignment: .trailing)
                }

                if let count {
                    Text(count.formatted())
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(count == 0 ? 0.4 : 0.6))
                }

                if isRoot {
                    GlyphIcon(glyph: .chevronRight13, size: 13, weight: .medium)
                        .foregroundStyle(.white.opacity(0.4))
                        .accessibilityHidden(true)
                }
            }
            .librarySidebarRow(selected: selected, minHeight: minHeight)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityValue(count.map { "\($0)" } ?? "")
    }

    private var isRoot: Bool {
        if case .root = style { true } else { false }
    }

    private var selected: Bool {
        if case let .sidebar(selected) = style { selected } else { false }
    }

    private var iconBox: CGFloat { 32 }

    /// 64 with a line under the name, 52 without (owner, 9 Dec).
    private var minHeight: CGFloat {
        hasSubtitleLine ? 64 : Self.minHeight
    }

    /// A one-line row's height: the menu's and every side panel's.
    static let minHeight: CGFloat = 52

    private var hasSubtitleLine: Bool {
        isRoot && !(subtitle ?? "").isEmpty
    }
}

extension View {
    /// The hub sidebar's row: 12 in on every side, at least `minHeight`
    /// tall, the shown row on a white/10 rounded-14 fill. The menu and every
    /// side panel (History's months) draw their rows with it, so they read
    /// as one list (owner, 9 Dec: airy rows, one style).
    func librarySidebarRow(selected: Bool, minHeight: CGFloat = LibraryMenuRow.minHeight) -> some View {
        padding(Spacing.s12)
            .frame(minHeight: minHeight)
            .background(Color.white.opacity(selected ? 0.1 : 0), in: .rect(cornerRadius: 14))
            .contentShape(.rect(cornerRadius: 14))
    }
}
