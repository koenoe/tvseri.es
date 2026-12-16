import Core
import SwiftUI

/// Posters in a grid at the page's width (the web's `ShowGridList`, a
/// length's "All series"): two across closed, three held tall, five open
/// wide; 12 across and 20 down apart (16 and 28 open wide). Each the shared
/// poster tile over its caption.
struct PosterGrid: View {
    struct Item: Identifiable {
        let id: Int
        let poster: String
        let title: String
        /// The caption's fact ("7h 39m").
        var fact = ""
    }

    let items: [Item]
    let source: String
    var factGlyph: Glyph = .clock13

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?
    @State private var width: CGFloat = 0

    var body: some View {
        let watched = model?.homeViewer.watchedIds ?? []
        let columns = Self.columns(pose)
        let across = Self.across(pose)
        let tileWidth = max(0, (width - CGFloat(columns - 1) * across) / CGFloat(columns))
        // Drawn once the width is known: at 0 every tile laid out, and
        // baked its shadow, at no size first.
        ZStack(alignment: .topLeading) {
            if width > 0 {
                // Flexible columns: the grid is always its proposal's width.
                // Fixed ones at the measured width kept a turn's old width
                // (open wide's five columns in a closed page), which widened
                // the page past the screen and pushed every block off the
                // margin, and measured itself back at that width.
                LazyVGrid(
                    columns: Array(repeating: GridItem(.flexible(minimum: 0), spacing: across, alignment: .top), count: columns),
                    alignment: .leading,
                    spacing: Self.down(pose)
                ) {
                    ForEach(items) { item in
                        // The library tile's 10 between the poster and its words.
                        VStack(alignment: .leading, spacing: 10) {
                            PosterTile(
                                id: item.id,
                                poster: item.poster,
                                title: item.title,
                                source: source,
                                isWatched: watched.contains(item.id),
                                width: tileWidth
                            )
                            PosterCaption(title: item.title, fact: item.fact, glyph: factGlyph)
                                .frame(width: tileWidth, alignment: .leading)
                                .accessibilityHidden(true)
                        }
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
    }

    /// Closed two across and held tall three, as the Library's shelves
    /// (owner, 10 Dec); open wide the page has the full width.
    static func columns(_ pose: Pose) -> Int {
        switch pose {
        case .closed: 2
        case .tall: 3
        case .wide: 5
        }
    }

    static func across(_ pose: Pose) -> CGFloat { pose == .wide ? 16 : 12 }
    static func down(_ pose: Pose) -> CGFloat { pose == .wide ? 28 : 20 }
}
