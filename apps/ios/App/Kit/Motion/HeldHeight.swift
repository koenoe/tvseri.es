import SwiftUI

extension View {
    /// From when `holds` turns true this view never gets shorter, whatever
    /// it draws next: a card that hugs it keeps its size when a shorter
    /// page takes the place of a taller one. A taller one still grows it,
    /// and that height is then kept. What it draws rests on `alignment`,
    /// the foot by default. Another pose, text size or width starts over: a
    /// sheet lays out narrow first, where a grid wraps into many rows (24
    /// Dec: I'm up to… rose to its largest over a gap).
    func heldHeight(_ holds: Bool, alignment: Alignment = .bottomLeading) -> some View {
        modifier(HeldHeight(holds: holds, alignment: alignment))
    }
}

private struct HeldHeight: ViewModifier {
    let holds: Bool
    let alignment: Alignment

    private nonisolated struct Measure: Equatable, Sendable {
        let pose: Pose
        let typeSize: DynamicTypeSize
        var size: CGSize

        func isSameForm(as other: Measure) -> Bool {
            pose == other.pose && typeSize == other.typeSize && !size.width.movedPastAPoint(to: other.size.width)
        }
    }

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var measured: Measure?

    func body(content: Content) -> some View {
        let floor = measured.flatMap { holds && $0.pose == pose && $0.typeSize == typeSize ? $0.size.height : nil }
        content
            // Its own height, inside the frame that holds it.
            .onGeometryChange(for: Measure.self) { [pose, typeSize] proxy in
                Measure(pose: pose, typeSize: typeSize, size: proxy.size)
            } action: { next in
                guard holds, let measured, measured.isSameForm(as: next) else {
                    measured = next
                    return
                }
                self.measured?.size.height = max(measured.size.height, next.size.height)
            }
            .frame(minHeight: floor, alignment: alignment)
    }
}
