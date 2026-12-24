import Core
import SwiftUI

/// One row of the Library's menu (`X-hub-root` `.mrow`), drawn by the
/// shared `MenuRowLabel`: the destination's glyph, its name and its count.
/// The menu (beside the page open wide, sliding over it held tall and
/// closed) marks the shown page.
struct LibraryMenuRow: View {
    let destination: LibraryDestination
    let selected: Bool
    var count: Int?
    let action: () -> Void

    @Environment(\.libraryIsOwner) private var isOwner
    @Environment(\.pose) private var pose

    /// Above and below a row: held tall the whole menu shows, its last line
    /// above the tab bar (owner, 19 Dec)
    static func verticalInset(_ pose: Pose) -> CGFloat {
        pose == .tall ? MenuRow.snugInset : MenuRow.inset
    }

    var body: some View {
        Button(action: action) {
            MenuRowLabel(
                glyph: destination.glyph,
                glyphFit: CGSize(width: 17, height: 17),
                title: destination.title(isOwner: isOwner),
                subtitle: nil,
                selected: selected,
                verticalInset: Self.verticalInset(pose),
                accessibilityValue: count.map { $0.grouped } ?? ""
            ) {
                if let count {
                    // The web's shelf rows count at `text-[14px] leading-5`.
                    Text(count.grouped)
                        .kitFont(.bodySm, lineHeight: 20)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(count == 0 ? 0.4 : 0.6))
                }
            }
        }
        // The hub's rows have no press fill, as signed off; Settings' do.
        .buttonStyle(.plain)
        .recordsSnapshotFrame("library-menu-row-\(destination)")
    }
}
