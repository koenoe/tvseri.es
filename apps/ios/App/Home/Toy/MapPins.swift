import Core
import SwiftUI

/// The dotted world and its pins (the web's `DottedMap`, `MapPins`, `Pin`):
/// the 680 × 293 map drawn to its frame, each place a 10 pt white dot in a
/// 44 pt target (the board: "Pins drawn 24, touched at 44"); the place
/// picked grows its dot and gets a 24 pt white ring and its name beside it
/// (caption 500, 14 to the side, above the pin; on its left near the right
/// edge, so it stays on the map).
struct MapPins: View {
    let places: [Home.Toy.WhereSet.Place]
    let current: Int
    /// The server's "Map of where series are set".
    var label: String?
    let pick: (Int) -> Void

    var body: some View {
        GeometryReader { proxy in
            let scale = proxy.size.width / WorldMap.width
            ZStack(alignment: .topLeading) {
                Canvas { context, _ in
                    for dot in WorldMap.dots {
                        let rect = CGRect(x: dot.x * scale - 1.5 * scale, y: dot.y * scale - 1.5 * scale, width: 3 * scale, height: 3 * scale)
                        context.fill(Path(ellipseIn: rect), with: .color(.white.opacity(0.2)))
                    }
                }
                .accessibilityHidden(true)
                let projected: [(index: Int, place: Home.Toy.WhereSet.Place, point: CGPoint)] = places.enumerated().compactMap { index, place in
                    guard let point = WorldMap.project(lat: place.lat, lng: place.lng) else { return nil }
                    return (index, place, CGPoint(x: point.x * scale, y: point.y * scale))
                }
                ForEach(projected, id: \.index) { item in
                    let minNeighborDistance = projected
                        .filter { $0.index != item.index }
                        .map { hypot($0.point.x - item.point.x, $0.point.y - item.point.y) }
                        .min() ?? 44
                    let hitDiameter = max(24, min(44, minNeighborDistance))
                    pin(
                        item.place,
                        on: item.index == current,
                        at: item.point,
                        size: proxy.size,
                        hitDiameter: hitDiameter
                    ) {
                        pick(item.index)
                    }
                }
            }
        }
        .clipped()
        .aspectRatio(WorldMap.width / WorldMap.height, contentMode: .fit)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: label ?? ToyWords.map))
    }

    private func pin(
        _ place: Home.Toy.WhereSet.Place,
        on: Bool,
        at point: CGPoint,
        size: CGSize,
        hitDiameter: CGFloat,
        action: @escaping () -> Void
    ) -> some View {
        let leftward = point.x > size.width * 0.68
        let downward = point.y < size.height * 0.28
        return ZStack {
            Button(action: action) {
                ZStack {
                    Circle().fill(.white).frame(width: 10, height: 10).scaleEffect(on ? 1.3 : 1)
                    Circle().strokeBorder(.white.opacity(on ? 1 : 0), lineWidth: 2).frame(width: 24, height: 24)
                }
                .frame(width: hitDiameter, height: hitDiameter)
                .contentShape(.circle)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(verbatim: "\(place.name): \(place.shows.first?.title ?? "")"))
            .accessibilityAddTraits(on ? .isSelected : [])
            Text(verbatim: place.name)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
                .fixedSize()
                .shadow(color: .black.opacity(0.8), radius: 3, y: 1)
                .opacity(on ? 1 : 0)
                .offset(x: leftward ? -Spacing.s16 : Spacing.s16, y: downward ? Spacing.s16 : -Spacing.s12)
                .frame(width: 0, alignment: leftward ? .trailing : .leading)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
        .animation(.easeOut(duration: 0.2), value: on)
        .position(point)
        .zIndex(on ? 1 : 0)
    }
}
