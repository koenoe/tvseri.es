import Core
import SwiftUI

/// What moves with a pass on its way (`PassFlightDriver`), each a leaf that
/// reads the numbers itself: offset, opacity and a straight clip, never a
/// layout.

/// A pass in the stack: its own way to the top, or down with the others. A
/// whole pass, its lower part under the next ones; one taller than what
/// covers it ends where the last one does.
struct PassTravel: ViewModifier {
    let id: String
    let index: Int
    /// To the last pass's foot, for a pass others cover: it ends there
    let cover: CGFloat?
    let last: (index: Int, id: String)

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        let offset = flight?.offset(index, id: id) ?? 0
        content
            .clipShape(PassCover(height: cover.map { $0 + parted(offset) }, growth: flight?.growth(id) ?? 0))
            .offset(x: flight?.offsetAcross(id) ?? 0, y: offset)
            .opacity(flight?.isHidden(index, id: id) ?? false ? 0 : 1)
    }

    /// How far this pass and the last one are from where they cover
    private func parted(_ offset: Double) -> Double {
        guard let flight else { return 0 }
        return max(abs(offset - flight.drop), abs(flight.offset(last.index, id: last.id) - flight.drop))
    }
}

/// The lower shadow of a covered pass, under it as it comes out, and down
/// with its foot
struct PassShadowGrows: ViewModifier {
    let id: String
    let covered: Bool
    let grows: Bool

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content
            .opacity(covered ? flight?.progress(id) ?? 0 : 1)
            .offset(y: grows ? flight?.growth(id) ?? 0 : 0)
    }
}

/// All above `height`, the shadows around a pass included
private struct PassCover: Shape {
    let height: CGFloat?
    /// How much further down its foot has come (`PassOpenedOnly`)
    let growth: CGFloat

    nonisolated func path(in rect: CGRect) -> Path {
        let room: CGFloat = 60
        let whole = rect.height + growth + room
        let foot = height.map { min($0, whole) } ?? whole
        return Path(CGRect(x: -room, y: -room, width: rect.width + 2 * room, height: max(0, foot) + room))
    }
}

/// What gives way to an opened pass: the page's head and the rows under the
/// stack, gone by 0.42. The rows leave with the stack (`drops`)
struct PassGivesWay: ViewModifier {
    var drops = false

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content
            .opacity(1 - min(1, (flight?.openness ?? 0) * 2.4))
            .offset(y: drops ? flight?.drop ?? 0 : 0)
    }
}

/// Gone by `by` of the pass's way: the head's button
struct PassLeaves: ViewModifier {
    let id: String
    let by: Double

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content.opacity(1 - min(1, (flight?.progress(id) ?? 0) / by))
    }
}

/// The list under an opened pass: cut at the card's edges, which give way
/// to the whole screen as the stack leaves; the header's line last, once
/// the head's words are gone. Under Reduce Motion it fades.
struct PassListEdge: ViewModifier {
    let room: PassRoom
    let radius: CGFloat

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        let openness = flight?.still ?? true ? 0 : flight?.openness ?? 0
        let open = min(1, openness * 3)
        let top = min(1, max(0, openness - 0.42) * 4)
        // A sheet's list runs to its foot and sides from the start
        let isSheet = radius == 0
        content
            .clipShape(PassListShape(
                top: (room.header + room.bleed.top) * top,
                foot: room.bleed.bottom * (isSheet ? 1 : open),
                sides: isSheet ? max(room.bleed.leading, room.bleed.trailing) : 0,
                radius: radius * (1 - open)
            ))
            .opacity(flight.map { $0.still ? 1 - $0.fade : 1 } ?? 1)
    }
}

private struct PassListShape: Shape {
    let top: CGFloat
    let foot: CGFloat
    let sides: CGFloat
    let radius: CGFloat

    nonisolated func path(in rect: CGRect) -> Path {
        let room = CGRect(x: rect.minX - sides, y: rect.minY - top, width: rect.width + 2 * sides, height: rect.height + top + foot)
        return Path(roundedRect: room, cornerRadii: RectangleCornerRadii(bottomLeading: max(0, radius), bottomTrailing: max(0, radius)), style: .continuous)
    }
}

/// Open wide, Settings' list slides out to the left, gone by 0.75 and faded
/// by 0.6
struct PassMenuLeaves: ViewModifier {
    let width: CGFloat

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        let open = flight?.openness ?? 0
        content
            .offset(x: flight?.still ?? true ? 0 : -width * min(1, open / 0.75))
            .opacity(1 - min(1, open / 0.6))
    }
}

/// What an opened pass stands on, behind the bar too, in as it opens
struct PassGroundFades: ViewModifier {
    let id: String

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content.opacity(flight?.progress(id) ?? 1)
    }
}
