import SwiftUI

/// One row of the Library's menu (`X-hub-root` `.mrow`), drawn by the
/// shared `MenuRowLabel`: the destination's glyph, its name and its count.
/// The menu (beside the page open wide, sliding over it held tall and
/// closed) marks the shown page.
struct LibraryMenuRow: View {
    let destination: LibraryDestination
    let selected: Bool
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
                subtitle: nil,
                selected: selected,
                accessibilityValue: accessibilityValue
            ) {
                // Overview names the next episode instead of a count.
                if let subtitle, !subtitle.isEmpty {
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
            }
        }
        // The hub's rows have no press fill, as signed off; Settings' do.
        .buttonStyle(.plain)
    }

    /// The line and the count, as the row shows them.
    private var accessibilityValue: String {
        [subtitle, count.map { $0.formatted() }]
            .compactMap { $0 }
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
    }
}
