import SwiftUI

extension View {
    /// Keep the tallest page. A fitted card animates its own edge. A grid
    /// inside a sheet leaves the animation to the presentation controller.
    func heldHeight(_ holds: Bool, animatesGrowth: Bool = false) -> some View {
        modifier(HeldHeight(holds: holds, animatesGrowth: holds && animatesGrowth))
    }
}

private struct HeldHeight: ViewModifier {
    let holds: Bool
    let animatesGrowth: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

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
        let floor = measured.flatMap { holds && $0.pose == pose && $0.typeSize == typeSize ? $0.size.height : nil }
        content
            .fixedSize(horizontal: false, vertical: animatesGrowth)
            // Its own height, inside the frame that holds it.
            .onGeometryChange(for: Measure.self) { [pose, typeSize] proxy in
                Measure(pose: pose, typeSize: typeSize, size: proxy.size)
            } action: { next in
                guard holds else { return }
                guard let measured, measured.isSameForm(as: next) else {
                    measured = next
                    return
                }
                guard next.size.height > measured.size.height else { return }
                if animatesGrowth, !reduceMotion {
                    withAnimation(DuoOverlayMotion.layout) { self.measured = next }
                } else {
                    self.measured = next
                }
            }
            // Keep the old edge until the new height can animate to it.
            .frame(minHeight: floor, maxHeight: animatesGrowth ? floor : nil, alignment: .topLeading)
    }
}
