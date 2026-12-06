import Core
import SwiftUI

/// Where are they set? (Home · every other section, "10 · Toy · Where are
/// they set?"; the web's `WhereSet`, `WhereSetExplorer`): a dotted world
/// with a pin per place and the picked place's series beside it. Open wide
/// the board: the 399 × 172 map and, 40 beside it, the 334 × 172 tile.
/// Closed and held tall the web's phone card: the map across the card, 16
/// under it the tile at 16:9. A pin picks its place (its first series); the
/// tile's arrows step through that place's series. Its heading is for
/// VoiceOver only, as the web's.
struct WhereSetCard: View {
    let whereSet: Home.Toy.WhereSet
    let label: String

    @Environment(\.pose) private var pose
    @State private var place: Int?
    @State private var step = 0

    var body: some View {
        if !whereSet.places.isEmpty {
            let current = min(max(place ?? whereSet.start, 0), whereSet.places.count - 1)
            ToyPanel {
                Group {
                    if pose == .wide {
                        HStack(alignment: .center, spacing: Spacing.s40) {
                            map(current)
                                .frame(width: 399, height: 172)
                            PlaceDetail(place: whereSet.places[current], step: $step)
                                .frame(height: 172)
                        }
                    } else {
                        VStack(spacing: Spacing.s16) {
                            map(current)
                            PlaceDetail(place: whereSet.places[current], step: $step)
                                .aspectRatio(16 / 9, contentMode: .fit)
                        }
                    }
                }
                .accessibilityElement(children: .contain)
                .accessibilityLabel(label)
                .accessibilityHeading(.h2)
            }
        }
    }

    private func map(_ current: Int) -> some View {
        MapPins(places: whereSet.places, current: current, label: whereSet.map) { index in
            withAnimation(.easeOut(duration: 0.3)) {
                place = index
                step = 0
            }
        }
    }
}
