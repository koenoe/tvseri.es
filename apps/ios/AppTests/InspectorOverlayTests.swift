import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The overlays drawn in the page open wide hold VoiceOver as a system
    /// sheet does: only their own content is in reach, and the two-finger
    /// scrub closes them. The full-width modal beside the inspector shows the
    /// probe finds both.
    @MainActor
    struct InspectorOverlayTests {
        enum Overlay: CaseIterable {
            case inspector, modal
        }

        @Test(arguments: Overlay.allCases)
        func anOpenOverlayHoldsVoiceOverAndTheScrubClosesIt(_ overlay: Overlay) async throws {
            var closed = 0
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(Self.page(overlay) { closed += 1 }, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            let shown = await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Inside", in: window) != nil }, limit: 120)
            #expect(shown, "the overlay never came")

            #expect(Self.nodes(in: window).contains { $0.accessibilityViewIsModal }, "the page behind it is still read")
            #expect(Self.nodes(in: window).contains { $0.accessibilityPerformEscape() }, "nothing answers the scrub")
            #expect(closed == 1)
        }

        @ViewBuilder
        private static func page(_ overlay: Overlay, onClose: @escaping () -> Void) -> some View {
            Text("Behind").overlay {
                switch overlay {
                case .inspector:
                    InspectorOverlay(item: "cast", title: { _ in "Cast" }, onClose: onClose) { _ in Text("Inside") }
                case .modal:
                    WideModalOverlay(item: "episode", onClose: onClose) { _ in Text("Inside") } background: { _ in Color.gray }
                }
            }
        }

        /// Every node of the window's accessibility tree, containers too.
        private static func nodes(in window: UIWindow) -> [NSObject] {
            var seen: Set<ObjectIdentifier> = []
            var nodes: [NSObject] = []
            var stack: [NSObject] = [window]
            while let node = stack.popLast() {
                guard seen.insert(ObjectIdentifier(node)).inserted else { continue }
                nodes.append(node)
                stack += (node as? UIView)?.subviews ?? []
                stack += node.accessibilityElements as? [NSObject] ?? {
                    let count = node.accessibilityElementCount()
                    return count == NSNotFound ? [] : (0..<count).compactMap { node.accessibilityElement(at: $0) as? NSObject }
                }()
            }
            return nodes
        }
    }
}
