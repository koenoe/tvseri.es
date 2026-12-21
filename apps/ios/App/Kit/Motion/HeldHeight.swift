import SwiftUI

extension View {
    /// From when `holds` turns true this view never gets shorter, whatever
    /// it draws next: a card that hugs it keeps its size when a shorter
    /// page takes the place of a taller one. A taller one still grows it,
    /// and that height is then kept. What it draws rests on `alignment`,
    /// the foot by default. Another pose or text size starts over.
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
        var height: CGFloat

        func isSameForm(as other: Measure) -> Bool {
            pose == other.pose && typeSize == other.typeSize
        }
    }

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var measured: Measure?

    func body(content: Content) -> some View {
        let form = Measure(pose: pose, typeSize: typeSize, height: 0)
        let floor = measured.flatMap { holds && $0.isSameForm(as: form) ? $0.height : nil }
        content
            .frame(minHeight: floor, alignment: alignment)
            .onGeometryChange(for: Measure.self) { proxy in
                Measure(pose: form.pose, typeSize: form.typeSize, height: proxy.size.height)
            } action: { next in
                guard holds, let measured, measured.isSameForm(as: next) else {
                    measured = next
                    return
                }
                self.measured?.height = max(measured.height, next.height)
            }
    }
}
