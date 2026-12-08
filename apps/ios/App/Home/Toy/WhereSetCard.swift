import Core
import SwiftUI

/// Where are they set? (Home · every other section, "10 · Toy · Where are
/// they set?"; the web's `WhereSet`, `WhereSetExplorer`): a dotted world
/// with a pin per place and the picked place's series beside it open wide
/// (`kitWide`, ≥ 768 pt), stacked below. One view tree via `AnyLayout` so
/// folding keeps the selected pin and art intact.
struct WhereSetCard: View {
    let whereSet: Home.Toy.WhereSet
    let label: String

    @Environment(\.kitWide) private var wide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var place: Int?
    @State private var step = 0

    var body: some View {
        if !whereSet.places.isEmpty {
            let current = min(max(place ?? whereSet.start, 0), whereSet.places.count - 1)
            let wideLeading = leadingPane.map { max(0, $0 - Spacing.cardPadLarge) } ?? 399
            let layout = wide
                ? AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s40))
                : AnyLayout(VStackLayout(spacing: Spacing.s16))
            ToyPanel {
                layout {
                    map(current)
                        .frame(width: wide ? wideLeading : nil)
                        .frame(maxWidth: wide ? nil : .infinity)
                        .frame(minHeight: wide ? 172 : nil, maxHeight: (wide && !typeSize.isAccessibilitySize) ? 172 : nil)
                    PlaceDetail(place: whereSet.places[current], step: $step)
                        .aspectRatio(wide ? nil : 16 / 9, contentMode: .fit)
                        .frame(minHeight: wide ? 172 : nil, maxHeight: (wide && !typeSize.isAccessibilitySize) ? 172 : nil)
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
