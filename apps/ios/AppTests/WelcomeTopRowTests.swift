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
        @Test func oneLaterStaysPutThroughStartAndBackOpenWide() async throws {
            let pose = SnapshotWindow.wide
            SnapshotFrames.clearMounted()
            let stage = try await WelcomeWindow(at: nil, in: pose)
            defer { stage.hide() }
            let window = stage.window
            window.rootViewController?.traitOverrides.horizontalSizeClass = .regular
            let welcome = try #require(stage.run.session.welcome)
            await SnapshotWindow.frames(60)
            func save(_ name: String) {
                guard SnapshotPNG.folder != nil else { return }
                let format = UIGraphicsImageRendererFormat()
                format.scale = 1
                let image = UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
                    window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
                }
                SnapshotPNG.save(image, as: name)
            }
            save("welcome-wide-opening")
            let name = "welcome-top-later"
            let later = try #require(AccessibilityTree.element(labelled: welcome.actions.later, in: window))
            let opening = AccessibilityTree.frame(of: later, in: window)
            #expect(abs(pose.size.width - opening.maxX - 96) <= 0.5)
            for (button, back) in [(welcome.intro.start, false), (welcome.actions.back, true)] {
                let control = try #require(AccessibilityTree.element(labelled: button, in: window))
                try #require(ToolbarItems.press(control, in: window))
                var frames: [CGRect] = []
                var counts: [Int] = []
                for frame in 1...45 {
                    await SnapshotWindow.frames(1)
                    if frame == 5 || frame == 45 {
                        save("welcome-wide-\(back ? "back" : "start")-\(frame)")
                    }
                    counts.append(SnapshotFrames.mounted[name] ?? 0)
                    frames.append(try #require(SnapshotFrames.frames[name]))
                }
                #expect(stage.run.onOpening == back)
                #expect(Set(counts) == [1])
                #expect(frames.allSatisfy { abs($0.maxX - opening.maxX) <= 0.5 && abs($0.minY - opening.minY) <= 0.5 })
            }
            #expect(SnapshotFrames.peak[name] == 1)
        }

        @Test(arguments: [false, true], [DynamicTypeSize.large, .accessibility3])
        func laterClearsTheRecordingIndicator(captured: Bool, typeSize: DynamicTypeSize) async throws {
            let pose = SnapshotWindow.tall
            let window = try SnapshotWindow.show(
                WelcomeTopChrome(
                    step: .init(index: 1, total: 5, label: "Step 2 of 5", canGoBack: true, backLabel: "Back"),
                    laterLabel: "Set up later", showsLater: true, placement: .bar, onBack: {}, onLater: {}
                )
                .environment(\.isSceneCaptured, captured)
                .environment(\.dynamicTypeSize, typeSize),
                in: pose, systemInsets: pose.systemInsets
            )
            defer { window.isHidden = true }
            window.rootViewController?.additionalSafeAreaInsets.right = -window.safeAreaInsets.right
            AccessibilityTree.enable()
            await SnapshotWindow.frames(1)
            let first = try #require(AccessibilityTree.first(in: window) { $0 == "Step 2 of 5" })
            let initial = AccessibilityTree.frame(of: first, in: window)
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
            #expect(abs(initial.midX - frame.midX) <= 0.5)
            if !captured, typeSize == .large {
                #expect(abs(frame.midX - pose.size.width / 2) <= 0.5)
            }
        }

        @Test(arguments: SnapshotWindow.welcomePoses + [SnapshotWindow.iPhone], [DynamicTypeSize.large, .accessibility3])
        func theRowIsInItsBarAndClearOfTheClock(_ pose: SnapshotWindow.Pose, _ typeSize: DynamicTypeSize) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let run = WelcomeRun(at: .services, model: model)
            var closed = false
            let window = try SnapshotWindow.show(
                WelcomeCover(run: run, onClose: { closed = true }).environment(model).environment(\.dynamicTypeSize, typeSize),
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
            // The dots give up their extra width before Later wraps.
            #expect(row[2].1.height <= WelcomeTopChrome.rowHeight(typeSize) + 1)
            let foot = row.map(\.1.maxY).max() ?? 0
            for (label, frame) in row where label != dots {
                let hit = try #require(window.hitTest(CGPoint(x: frame.midX, y: frame.midY), with: nil), "\(pose.name): nothing under \(label)")
                let bar = hit.convert(hit.bounds, to: window)
                if pose.name == SnapshotWindow.wide.name, label == actions.later {
                    // Open wide the same button floats over the opening and the bar.
                    let later = try #require(AccessibilityTree.first(in: window) { $0 == label })
                    #expect(bar.contains(frame))
                    #expect(ToolbarItems.press(later, in: window))
                    #expect(closed)
                    continue
                }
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
