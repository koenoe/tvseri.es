import Core
import SwiftUI

/// The walls over one another at the length the slider is at, and the
/// picture that was pressed over them.
struct BingeWallStage: View {
    let walls: [Home.BingeWall]
    let place: BingeWallPlace
    let isNear: Bool
    let motion: BingeWallMotion

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @AccessibilityFocusState private var focus: Int?
    /// Where two fingers took the wall.
    @State private var pinchedFrom: Double?
    /// Series whose poster didn't load: every place draws their backdrop.
    @State private var lost: Set<Int> = []
    /// The system took the pinch away (a fold): nothing says it ended.
    @GestureState private var isPinching = false

    var body: some View {
        GeometryReader { proxy in
            let zoom = BingeWallZoom(walls.map { $0.picks.map(\.minutes) }, in: proxy.size)
            ZStack(alignment: .topLeading) {
                ZStack(alignment: .topLeading) {
                    // The shorter ones on top: each lies in the next one's corner.
                    ForEach(Array(walls.enumerated()).reversed(), id: \.element.key) { index, wall in
                        BingeWallLayer(wall: wall, index: index, zoom: zoom, isDrawn: isNear && index <= motion.reach, lost: $lost, motion: motion, focus: $focus)
                            .modifier(BingeWallLayerMotion(index: index, zoom: zoom, motion: motion))
                    }
                    ForEach(Array(walls.enumerated().dropFirst()), id: \.element.key) { index, _ in
                        if let nest = zoom.nest(index) {
                            BingeWallName(length: walls[index - 1].key, place: place, frame: nest, isOn: motion.level == index) {
                                motion.go(to: index - 1)
                            }
                            .frame(width: proxy.size.width, height: proxy.size.height, alignment: .topLeading)
                            .modifier(BingeWallNameMotion(index: index, zoom: zoom, motion: motion))
                        }
                    }
                }
                .modifier(BingeWallFade(motion: motion))
                .accessibilityHidden(motion.isOpen)

                if let opened = motion.opened {
                    BingeCard(
                        // The answer's own as it is now, of the same wall: a
                        // series can be on two, for a season and for all of it.
                        pick: walls.first { $0.key == opened.key }?.picks.first { $0.id == opened.pick.id } ?? opened.pick,
                        length: opened.key,
                        day: place.day,
                        flight: flight(of: opened, in: zoom),
                        isColumn: isColumn,
                        motion: motion,
                        losePoster: { lost.insert(opened.pick.id) }
                    )
                    .id(opened.pick.id)
                }
            }
            .contentShape(.rect)
            .simultaneousGesture(pinch(zoom))
        }
        .clipped()
        .onChange(of: motion.isOpen) { _, isOpen in
            // VoiceOver goes back to the picture it opened.
            if !isOpen { focus = motion.opened?.pick.id }
        }
        .onChange(of: isPinching) { _, isPinching in
            if !isPinching { endPinch(speed: 0) }
        }
    }

    /// One column (closed, and the largest text): the title art, its facts
    /// and the panel share one middle.
    private var isColumn: Bool { pose == .closed || typeSize.isAccessibilitySize }

    /// From its tile, or, with an answer that no longer has it, from the
    /// middle of the wall.
    private func flight(of opened: BingeWallMotion.Opened, in zoom: BingeWallZoom) -> BingeCardFlight {
        let card = CGRect(origin: .zero, size: zoom.size).insetBy(dx: BingeWallZoom.inset, dy: BingeWallZoom.inset)
        let wall = walls.firstIndex { $0.key == opened.key }
        let tile = wall.flatMap { wall in
            walls[wall].picks.firstIndex { $0.id == opened.pick.id }.flatMap { pick in
                zoom.layouts[wall].tiles.first { $0.index == pick }.map(zoom.frame)
            }
        }
        return BingeCardFlight(tile: tile ?? card.insetBy(dx: card.width / 8, dy: card.height / 8), card: card, hasPoster: opened.pick.show.hasPoster(lost))
    }

    private func pinch(_ zoom: BingeWallZoom) -> some Gesture {
        MagnifyGesture()
            .updating($isPinching) { _, isPinching, _ in isPinching = true }
            .onChanged { value in
                let from = pinchedFrom ?? motion.take()
                pinchedFrom = from
                motion.hold(at: zoom.pinched(from: from, by: value.magnification))
            }
            .onEnded { value in
                // How far the fingers would go in a second, as walls.
                let held = value.magnification
                let next = max(held + value.velocity / 60, 0.01)
                let from = pinchedFrom ?? 0
                endPinch(speed: (zoom.pinched(from: from, by: next) - zoom.pinched(from: from, by: held)) * 60)
            }
    }

    private func endPinch(speed: Double) {
        guard pinchedFrom != nil else { return }
        pinchedFrom = nil
        motion.release(speed: speed)
    }
}

/// A shorter wall's name over it in its corner; pressed, it grows.
private struct BingeWallName: View {
    let length: Home.BingeWall.Key
    let place: BingeWallPlace
    let frame: CGRect
    /// The wall it lies in is the one on show.
    let isOn: Bool
    let action: () -> Void

    var body: some View {
        let whole = length.name(country: place.country, day: place.day)
        Button(action: action) {
            LinearGradient(
                stops: [
                    .init(color: Color(.groundDeep).opacity(0.88), location: 0),
                    .init(color: Color(.groundDeep).opacity(0.5), location: 0.4),
                    .init(color: Color(.groundDeep).opacity(0.19), location: 1),
                ],
                startPoint: .bottom,
                endPoint: .top
            )
            .overlay(alignment: .bottomLeading) {
                // "Weekend" in a phone's corner, as under its slider.
                ViewThatFits(in: .horizontal) {
                    Text(verbatim: whole)
                    Text(verbatim: length.shortName(country: place.country, day: place.day))
                        .minimumScaleFactor(0.6)
                }
                .kitFont(.tileTitle)
                .foregroundStyle(.white)
                .lineLimit(1)
                .padding(Spacing.s12)
            }
            .clipShape(.rect(cornerRadius: BingeWallZoom.corner))
            .overlay(RoundedRectangle(cornerRadius: BingeWallZoom.corner).strokeBorder(.white.opacity(0.1), lineWidth: 1))
        }
        .buttonStyle(TileButton())
        .accessibilityLabel(Text(verbatim: whole))
        .frame(width: frame.width, height: frame.height)
        .offset(x: frame.minX, y: frame.minY)
        .allowsHitTesting(isOn)
        .accessibilityHidden(!isOn)
    }
}
