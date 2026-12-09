import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct SignedOutScreenTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test func signedOutScreenRendersAcrossAllPoses() async throws {
            let signIn = AppScenes.bundledFallback.signIn
            let severanceScene = try #require(signIn.scenes.first { $0.id == "severance" } ?? signIn.scenes.first)
            let remoteScene = signIn.scenes.first { $0.id != "severance" } ?? severanceScene

            for scene in [severanceScene, remoteScene] {
                for pose in SnapshotWindow.all {
                    let model = DemoServices.model(.signedOut)
                    let root = SignedOutScreen(signIn: signIn, scene: scene)
                        .environment(model)
                    let window = try SnapshotWindow.show(root, in: pose, systemInsets: Self.deviceInsets(pose))
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(300))

                    let image = SnapshotWindow.draw(window)
                    #expect(image.size == pose.size)
                    let png = try #require(image.pngData())
                    #expect(!png.isEmpty)

                    if let folderPath = Self.snapshotDir, scene.id == severanceScene.id {
                        let folder = URL(filePath: folderPath)
                        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                        try png.write(to: folder.appending(path: "signin-severance-\(pose.name).png"))
                    }
                }
            }
        }

        /// The top inset the device gives each pose, on top of the
        /// simulator's own (closed: none on top, 84 for its bar, 34 for the
        /// home indicator, in every pose): closed and open wide the status
        /// bar sits in the vertical bar, so the window's top inset stays 0;
        /// held tall it runs across the top.
        private static func deviceInsets(_ pose: SnapshotWindow.Pose) -> UIEdgeInsets {
            UIEdgeInsets(top: pose.name == "tall" ? 44 : 0, left: 0, bottom: 0, right: 0)
        }

        /// The wordmark in the same spot on Home and You, centred on the
        /// line of the system's top-right controls (closed and open wide the
        /// status pill's clock in the vertical bar; held tall the status
        /// bar's row, the window's top inset), and the words
        /// anchored to the foot, a fixed distance above the bottom safe area,
        /// in every pose. Writes `you-<pose>.png` beside `home-<pose>.png` to
        /// `SNAPSHOT_DIR`, and `*-guide.png` with the controls' line drawn.
        @Test func wordmarkSitsOnTheControlsLineAndWordsAtTheFoot() async throws {
            let feet: [String: CGFloat] = ["closed": 30, "tall": 32, "wide": 42]
            for pose in SnapshotWindow.all {
                let home = try await draw(HomeRoot(), in: pose, name: "home")
                let homeMark = try #require(home.frames["wordmark"], "Home drew no wordmark \(pose.name)")
                let you = try await draw(YouRoot(signInSceneIndex: 0), in: pose, name: "you")
                let youMark = try #require(you.frames["wordmark"], "You drew no wordmark \(pose.name)")
                let words = try #require(you.frames["signed-out-words"])
                let foot = try #require(feet[pose.name])

                #expect(abs(youMark.minX - homeMark.minX) < 0.5, "\(pose.name): x \(youMark.minX) vs Home \(homeMark.minX)")
                #expect(abs(youMark.minY - homeMark.minY) < 0.5, "\(pose.name): y \(youMark.minY) vs Home \(homeMark.minY)")
                #expect(abs(youMark.height - homeMark.height) < 0.5, "\(pose.name): size \(youMark.height) vs Home \(homeMark.height)")
                for (screen, mark, line) in [("Home", homeMark, home.controlLine), ("You", youMark, you.controlLine)] {
                    #expect(abs(mark.midY - line) < 0.5, "\(pose.name) \(screen): wordmark centre \(mark.midY), controls' line \(line)")
                }
                #expect(abs(words.maxY - (you.bottom - foot)) < 1, "\(pose.name): words end at \(words.maxY), the safe area at \(you.bottom)")
            }
        }

        private struct Drawn {
            let frames: [String: CGRect]
            /// Where the window's bottom safe area starts.
            let bottom: CGFloat
            /// The centre line of the system's top-right controls.
            let controlLine: CGFloat
        }

        private func draw(_ root: some View, in pose: SnapshotWindow.Pose, name: String) async throws -> Drawn {
            SnapshotFrames.frames = [:]
            let hosted = root.environment(DemoServices.model(.signedOut))
            let window = try SnapshotWindow.show(hosted, in: pose, systemInsets: Self.deviceInsets(pose))
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))
            // The status bar's row from the window's own top inset (what
            // the device gave it), or the pill's clock in the vertical bar.
            let windowTop = window.rootViewController?.view.safeAreaInsets.top ?? 0
            let line = windowTop > 0 ? windowTop / 2 : FloatingWordmark.verticalBarClockLine
            if let folderPath = Self.snapshotDir {
                let folder = URL(filePath: folderPath)
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                let image = SnapshotWindow.draw(window)
                try #require(image.pngData()).write(to: folder.appending(path: "\(name)-\(pose.name).png"))
                try #require(Self.guide(image, at: line).pngData()).write(to: folder.appending(path: "\(name)-\(pose.name)-guide.png"))
            }
            let bottomInset = window.rootViewController?.view.safeAreaInsets.bottom ?? 0
            return Drawn(frames: SnapshotFrames.frames, bottom: pose.size.height - bottomInset, controlLine: line)
        }

        /// The shot with the controls' line across it, to check by eye.
        private static func guide(_ image: UIImage, at line: CGFloat) -> UIImage {
            let format = UIGraphicsImageRendererFormat()
            format.scale = image.scale
            return UIGraphicsImageRenderer(size: image.size, format: format).image { context in
                image.draw(at: .zero)
                UIColor.cyan.setFill()
                context.fill(CGRect(x: 0, y: line - 0.5, width: image.size.width, height: 1))
            }
        }

        @Test func youRootSignedOutPreservesStateAcrossPoseChanges() async throws {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedOut, log: log))
            let root = YouRoot(signInSceneIndex: 0)
                .environment(model)

            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            let initialCount = log.all.count

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed] {
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Task.sleep(for: .milliseconds(250))
            }

            let image = SnapshotWindow.draw(window)
            #expect(image.pngData()?.isEmpty == false)
            #expect(log.all.count == initialCount, "folding YouRoot signed out issued unexpected requests: \(log.all.dropFirst(initialCount))")
        }
    }
}
