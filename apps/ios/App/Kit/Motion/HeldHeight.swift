import SwiftUI

extension View {
    /// Keep the tallest grid at this width and text size.
    func heldHeight() -> some View {
        modifier(HeldHeight())
    }
}

private struct HeldHeight: ViewModifier {
    private nonisolated struct Measure: Equatable, Sendable {
        let pose: Pose
        let typeSize: DynamicTypeSize
        let size: CGSize

        func isSameForm(as other: Measure) -> Bool {
            pose == other.pose && typeSize == other.typeSize && !size.width.movedPastAPoint(to: other.size.width)
        }
    }

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var measured: Measure?

    func body(content: Content) -> some View {
        let floor = measured.flatMap { $0.pose == pose && $0.typeSize == typeSize ? $0.size.height : nil }
        content
            // Its own height, inside the frame that holds it.
            .onGeometryChange(for: Measure.self) { [pose, typeSize] proxy in
                Measure(pose: pose, typeSize: typeSize, size: proxy.size)
            } action: { next in
                guard let measured, measured.isSameForm(as: next) else {
                    measured = next
                    return
                }
                guard next.size.height > measured.size.height else { return }
                self.measured = next
            }
            .frame(minHeight: floor, alignment: .topLeading)
    }
}
