import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The welcome's top row can be tapped, and seen, in every pose. Held
    /// tall it sits in the status bar: drawn above its own bar there, a tap
    /// on Back reached the app but not Back until the Duo was turned, and Set
    /// up later lay under the clock (owner, 27 Dec).
    @MainActor
    struct WelcomeTopRowTests {
        @Test(arguments: [false, true])
        func laterClearsTheRecordingIndicator(captured: Bool) async throws {
            let pose = SnapshotWindow.tall
            let window = try SnapshotWindow.show(
                WelcomeTopChrome(
                    step: .init(index: 1, total: 5, label: "Step 2 of 5", canGoBack: true, backLabel: "Back"),
                    laterLabel: "Set up later", showsLater: true, placement: .bar, onBack: {}, onLater: {}
                )
                .environment(\.isSceneCaptured, captured),
                in: pose, systemInsets: pose.systemInsets
            )
            defer { window.isHidden = true }
            window.rootViewController?.additionalSafeAreaInsets.right = -window.safeAreaInsets.right
            AccessibilityTree.enable()
            await SnapshotWindow.settle()
            let pill = try #require(AccessibilityTree.first(in: window) { $0 == "Set up later" })
            let later = AccessibilityTree.frame(of: pill, in: window)
            // The recording indicator moves the clock's blur 179 pt in from the edge.
            let margin = pose.size.width - later.maxX
            if captured {
                #expect(margin >= 179 + 8 - 0.5)
            } else {
                #expect(abs(margin - 143) <= 0.5)
            }
            let dots = try #require(AccessibilityTree.first(in: window) { $0 == "Step 2 of 5" })
            let frame = AccessibilityTree.frame(of: dots, in: window)
            #expect(frame.maxX + Spacing.s12 <= later.minX + 0.5)
            if !captured {
                #expect(abs(frame.midX - pose.size.width / 2) <= 0.5)
            }
        }

        @Test(arguments: SnapshotWindow.welcomePoses + [SnapshotWindow.iPhone], [DynamicTypeSize.large, .accessibility3])
        func theRowIsInItsBarAndClearOfTheClock(_ pose: SnapshotWindow.Pose, _ typeSize: DynamicTypeSize) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let run = WelcomeRun(at: .services, model: model)
            let window = try SnapshotWindow.show(
                WelcomeCover(run: run, onClose: {}).environment(model).environment(\.dynamicTypeSize, typeSize),
                in: pose,
                systemInsets: pose.systemInsets
            )
            defer { window.isHidden = true }
            // Without the simulator's own trailing inset, the row has the
            // pose's whole width, as on the device
            window.rootViewController?.additionalSafeAreaInsets.right = -window.safeAreaInsets.right
            AccessibilityTree.enable()
            try #require(await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == "Back" } != nil }, limit: 300))
            await SnapshotWindow.settle()

            let actions = try #require(run.session.welcome?.actions)
            let dots = try #require(run.session.flow.stepLabel(actions))
            let row = try ["Back", dots, actions.later].map { label in
                let element = try #require(AccessibilityTree.first(in: window) { $0 == label }, "\(pose.name): no \(label)")
                return (label, AccessibilityTree.frame(of: element, in: window))
            }
            let foot = row.map(\.1.maxY).max() ?? 0
            for (label, frame) in row where label != dots {
                let hit = try #require(window.hitTest(CGPoint(x: frame.midX, y: frame.midY), with: nil), "\(pose.name): nothing under \(label)")
                let bar = hit.convert(hit.bounds, to: window)
                #expect(bar.contains(frame) && bar.maxY < foot + 100, "\(pose.name): a tap on \(label) (\(frame)) lands on \(type(of: hit)) \(bar), not in the row's bar")
            }
            for (left, right) in zip(row, row.dropFirst()) {
                #expect(left.1.maxX < right.1.minX, "\(pose.name) \(typeSize): \(left.0) \(left.1) runs into \(right.0) \(right.1)")
            }
            if Pose(pose.size) == .tall {
                #expect(row[2].1.maxX <= pose.size.width - 143 + 0.5, "\(actions.later) is under the clock: \(row[2].1)")
            }
            SnapshotPNG.save(window, as: "welcome-top-row-\(pose.name)-\(typeSize)")
        }
    }
}
