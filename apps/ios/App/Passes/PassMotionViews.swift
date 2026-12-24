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

/// Opacity and offset off the flight's numbers, read in this leaf's own body
/// so a frame runs it and nothing round it; `alone` where there is no flight
private struct PassMoves: ViewModifier {
    var alone = 1.0
    var opacity: (PassFlightDriver) -> Double = { _ in 1 }
    var offset: (PassFlightDriver) -> CGSize = { _ in .zero }

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content
            .offset(flight.map(offset) ?? .zero)
            .opacity(flight.map(opacity) ?? alone)
    }
}

extension View {
    /// The lower shadow of a covered pass, under it as it comes out, and down
    /// with its foot
    func passShadowGrows(_ id: String, covered: Bool, grows: Bool) -> some View {
        modifier(PassMoves(alone: covered ? 0 : 1) { covered ? $0.progress(id) : 1 } offset: { CGSize(width: 0, height: grows ? $0.growth(id) : 0) })
    }

    /// What gives way to an opened pass: the page's head and the rows under
    /// the stack, gone by 0.42. The rows leave with the stack (`drops`)
    func passGivesWay(drops: Bool = false) -> some View {
        modifier(PassMoves { 1 - min(1, $0.openness * 2.4) } offset: { CGSize(width: 0, height: drops ? $0.drop : 0) })
    }

    /// Gone by `by` of the pass's way: the head's button
    func passLeaves(_ id: String, by: Double) -> some View {
        modifier(PassMoves { 1 - min(1, $0.progress(id) / by) })
    }

    /// What takes its place
    func passComesIn(_ id: String, from: Double) -> some View {
        modifier(PassMoves(alone: 0) { min(1, max(0, $0.progress(id) - from) / from) })
    }

    /// What an opened pass alone has: in once its room is there
    func passFills(_ id: String) -> some View {
        modifier(PassMoves(alone: 0) { $0.filled(id) })
    }

    /// The list under an opened pass: where nothing travels it fades
    func passListFades() -> some View {
        modifier(PassMoves { $0.still ? 1 - $0.fade : 1 })
    }

    /// Open wide, Settings' list slides out to the left, gone by 0.75 and
    /// faded by 0.6
    func passMenuLeaves(width: CGFloat) -> some View {
        modifier(PassMoves { 1 - min(1, $0.openness / 0.6) } offset: { CGSize(width: $0.still ? 0 : -width * min(1, $0.openness / 0.75), height: 0) })
    }

    /// What an opened pass stands on, behind the bar too, in as it opens
    func passGroundFades(_ id: String) -> some View {
        modifier(PassMoves { $0.progress(id) })
    }

    /// The opened page's own copy of its pass, shown once it stands there
    func passStandsIn(_ id: String) -> some View {
        modifier(PassMoves { $0.isOnPage(id) ? 1 : 0 })
    }

    /// An opened page under the stack, following its pass
    func passPageTravels(_ id: String) -> some View {
        modifier(PassMoves { $0.still ? $0.fade : 1 } offset: { $0.pageOffset(id) })
    }
}
