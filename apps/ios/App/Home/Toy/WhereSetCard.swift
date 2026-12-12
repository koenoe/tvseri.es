import Core
import SwiftUI

/// Where are they set? (Home · every other section, "10 · Toy · Where are
/// they set?"; the web's `WhereSet`, `WhereSetExplorer`): a dotted world
/// with a pin per place and the picked place's series. Open wide the map
/// takes the leading pane (the card's pad to the fold) and the tile the
/// trailing one, to the card's trailing pad, at the map's height: the
/// board's 399 × 172 map and 334 × 172 tile, the web's two equal panels
/// split at the fold instead of stacked (the web stacks below 1024). Closed
/// and held tall the tile sits under the map at 16:9 (the web's phone
/// `aspect-video`). One view tree via `FoldPanesLayout`, so folding keeps
/// the selected pin and art intact.
struct WhereSetCard: View {
    let whereSet: Home.Toy.WhereSet
    let label: String

    @Environment(\.kitWide) private var wide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var place: Int?
    @State private var step = 0

    var body: some View {
        if !whereSet.places.isEmpty {
            let current = min(max(place ?? whereSet.start, 0), whereSet.places.count - 1)
            // The leading pane less the card's own pad (`ToyPanel`), so the
            // map ends at the fold and the tile starts after it.
            let split = wide ? leadingPane.map { max(0, $0 - Spacing.cardPadLarge) } : nil
            let tileHeight = split.map { $0 * WorldMap.height / WorldMap.width }
            ToyPanel {
                FoldPanesLayout(split: split, stackSpacing: Spacing.s16) {
                    map(current)
                    PlaceDetail(place: whereSet.places[current], step: $step)
                        .modifier(PlaceTileFrame(height: tileHeight))
                }
                .accessibilityElement(children: .contain)
                .accessibilityLabel(label)
                .accessibilityHeading(.h2)
                .sensoryFeedback(.selection, trigger: place)
                .sensoryFeedback(.selection, trigger: step)
            }
        }
    }

    private func map(_ current: Int) -> some View {
        MapPins(places: whereSet.places, current: current, label: whereSet.map) { index in
            withAnimation(reduceMotion ? nil : .easeOut(duration: 0.3)) {
                place = index
                step = 0
            }
        }
    }
}
