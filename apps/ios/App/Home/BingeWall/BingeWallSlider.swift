import Core
import SwiftUI

/// How long: a knob on a line with the lengths under it. It follows the
/// finger, gives at the ends, and lands on a length at the speed it was let
/// go at; a tap goes to the nearest.
struct BingeWallSlider: View {
    let keys: [Home.BingeWall.Key]
    let place: BingeWallPlace
    let motion: BingeWallMotion

    @Environment(\.redactionReasons) private var redaction
    @Environment(\.dynamicTypeSize) private var typeSize
    /// Under this the whole names run into one another.
    @ScaledMetric(relativeTo: .footnote) private var wholeNames: CGFloat = 340
    @ScaledMetric(relativeTo: .footnote) private var labelHeight: CGFloat = 20
    @State private var takenFrom = 0.0

    /// The knob's line from the top, and the first stop in from the side.
    private static let line: CGFloat = 22
    private static let edge: CGFloat = 8

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let way = max(1, width - Self.edge * 2)
            let last = Double(max(1, keys.count - 1))
            ZStack(alignment: .topLeading) {
                Capsule()
                    .fill(.white.opacity(0.2))
                    .frame(width: width, height: 2)
                    .offset(y: Self.line - 1)
                ForEach(Array(keys.enumerated()), id: \.element) { index, _ in
                    Circle()
                        .fill(Color(red: 174 / 255, green: 180 / 255, blue: 181 / 255))
                        .frame(width: 8, height: 8)
                        .offset(x: Self.edge + way * Double(index) / last - 4, y: Self.line - 4)
                }
                if !redaction.isGhost {
                    BingeWallKnob(edge: Self.edge, way: way, last: last, motion: motion)
                        .offset(y: Self.line - BingeWallKnob.diameter / 2)
                }
                labels(way: way, last: last, width: width)
                    .offset(y: Self.line + 16)
            }
            .contentShape(.rect)
            .onTapGesture { point in
                motion.go(to: Int(((point.x - Self.edge) / way * last).rounded()))
            }
            .gesture(BingeWallPan(
                size: proxy.size,
                onTouch: { motion.touched() },
                onBegin: { takenFrom = motion.take() },
                onMove: { motion.hold(at: takenFrom + $0 / way * last) },
                onEnd: { motion.release(speed: $0 / way * last) },
                onLeave: { motion.untouched() }
            ))
        }
        .frame(height: Self.line + 16 + labelHeight + Spacing.s6)
        .accessibilityElement()
        .accessibilityLabel(Text(verbatim: "How long"))
        .accessibilityValue(Text(verbatim: keys.indices.contains(motion.level) ? name(keys[motion.level]) : ""))
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: motion.step(1)
            case .decrement: motion.step(-1)
            @unknown default: break
            }
        }
    }

    private func name(_ key: Home.BingeWall.Key) -> String {
        key.name(country: place.country, day: place.day)
    }

    /// Each under its stop, the first and last on the line's own ends.
    private func labels(way: CGFloat, last: Double, width: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            ForEach(Array(keys.enumerated()), id: \.element) { index, key in
                let isOn = motion.level == index
                // Four names of the largest type don't fit: the one it's at.
                if isOn || typeSize < .xxxLarge {
                    let edge: Alignment = index == 0 ? .leading : index == keys.count - 1 ? .trailing : .center
                    Text(verbatim: width < wholeNames ? key.shortName(country: place.country, day: place.day) : name(key))
                        .kitFont(.meta, weight: isOn ? .semibold : .regular)
                        .foregroundStyle(.white.opacity(isOn ? 1 : 0.6))
                        .fixedSize()
                        .frame(width: 0, alignment: edge)
                        .offset(x: index == 0 ? 0 : index == keys.count - 1 ? width : Self.edge + way * Double(index) / last)
                }
            }
        }
    }
}

/// The knob, where the walls are.
private struct BingeWallKnob: View {
    static let diameter: CGFloat = 28

    let edge: CGFloat
    let way: CGFloat
    let last: Double
    let motion: BingeWallMotion

    var body: some View {
        Circle()
            .fill(.white)
            .frame(width: Self.diameter, height: Self.diameter)
            .shadow(color: .black.opacity(0.4), radius: 4, y: 2)
            // It stays on its line; the wall is what gives past an end.
            .offset(x: edge + way * min(max(motion.zoom, 0), last) / last - Self.diameter / 2)
    }
}
