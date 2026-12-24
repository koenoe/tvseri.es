import SwiftUI

/// A shelf's poster grid: its own tiles and its empty state's suggestions,
/// in the same columns.
struct ShelfGrid<Tiles: View>: View {
    @ViewBuilder let tiles: Tiles

    @Environment(\.pose) private var pose
    @Environment(\.librarySidebarBeside) private var sidebarBeside
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let columns = Array(
            repeating: GridItem(.flexible(), spacing: kitWide ? Spacing.s16 : Spacing.s12, alignment: .top),
            count: ProfileLibraryView.columnCount(for: pose, sidebarBeside: sidebarBeside)
        )
        LazyVGrid(columns: columns, spacing: kitWide ? 28 : Spacing.s20) {
            tiles
        }
    }
}
