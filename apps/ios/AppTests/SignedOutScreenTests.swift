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
                    #expect(image.cgImage != nil)

                    if let folderPath = Self.snapshotDir, scene.id == severanceScene.id {
                        let folder = URL(filePath: folderPath)
                        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                        SnapshotPNG.write(image, to: folder.appending(path: "signin-severance-\(pose.name).png"))
                    }
                }
            }
        }

        /// An iPhone other than the Duo: phone width, its status bar across
        /// the top with the clock on the left.
        private static let iPhone = SnapshotWindow.Pose(name: "iphone", size: CGSize(width: 402, height: 874), bar: 0)

        /// The top inset the device gives each pose, on top of the
        /// simulator's own (closed: none on top, 84 for its bar, 34 for the
        /// home indicator, in every pose): closed and open wide the Duo's
        /// status bar sits in the vertical bar, so the window's top inset
        /// stays 0; held tall, and on another iPhone, it runs across the top.
        private static func deviceInsets(_ pose: SnapshotWindow.Pose) -> UIEdgeInsets {
            let top: CGFloat = switch pose.name {
            case "tall": 44
            case "iphone": 62
            default: 0
            }
            return UIEdgeInsets(top: top, left: 0, bottom: 0, right: 0)
        }

        /// The wordmark in the same spot on Home and You, centred on the row
        /// a real toolbar item takes in the same pose and insets, inside the
        /// safe area (owner, 12 Dec: by the safe area and the bar rows, never
        /// the status bar's clock), and the words anchored to the foot, a
        /// fixed distance above the bottom safe area, in every pose. Writes
        /// `you-<pose>.png` beside `home-<pose>.png` to `SNAPSHOT_DIR`, and
        /// `*-guide.png` with the bar row's centre line drawn.
        @Test func wordmarkSitsOnTheBarRowAndWordsAtTheFoot() async throws {
            let feet: [String: CGFloat] = ["closed": 30, "tall": 32, "wide": 42, "iphone": 30]
            for pose in SnapshotWindow.all + [Self.iPhone] {
                let home = try await draw(HomeRoot(), in: pose, name: "home")
                let homeMark = try #require(home.frames["wordmark"], "Home drew no wordmark \(pose.name)")
                let you = try await draw(LibraryRoot(navigation: LibraryNavigation(), signInSceneIndex: 0), in: pose, name: "you")
                let youMark = try #require(you.frames["wordmark"], "You drew no wordmark \(pose.name)")
                let words = try #require(you.frames["signed-out-words"])
                let foot = try #require(feet[pose.name])

                #expect(abs(youMark.minX - homeMark.minX) < 0.5, "\(pose.name): x \(youMark.minX) vs Home \(homeMark.minX)")
                #expect(abs(youMark.minY - homeMark.minY) < 0.5, "\(pose.name): y \(youMark.minY) vs Home \(homeMark.minY)")
                #expect(abs(youMark.height - homeMark.height) < 0.5, "\(pose.name): size \(youMark.height) vs Home \(homeMark.height)")
                for (screen, mark, line) in [("Home", homeMark, home.controlLine), ("You", youMark, you.controlLine)] {
                    #expect(abs(mark.midY - line) < 0.5, "\(pose.name) \(screen): wordmark centre \(mark.midY), a toolbar item's \(line)")
                    #expect(mark.minY >= home.top, "\(pose.name) \(screen): wordmark top \(mark.minY) above the safe area \(home.top)")
                }
                #expect(abs(words.maxY - (you.bottom - foot)) < 1, "\(pose.name): words end at \(words.maxY), the safe area at \(you.bottom)")
            }
        }

        private struct Drawn {
            let frames: [String: CGRect]
            /// Where the window's bottom safe area starts.
            let bottom: CGFloat
            /// Where the wordmark's centre belongs: a toolbar item's centre.
            let controlLine: CGFloat
            /// Where the window's top safe area ends.
            let top: CGFloat
        }

        private func draw(_ root: some View, in pose: SnapshotWindow.Pose, name: String) async throws -> Drawn {
            SnapshotFrames.frames = [:]
            let hosted = root.environment(DemoServices.model(.signedOut))
            let window = try SnapshotWindow.show(hosted, in: pose, systemInsets: Self.deviceInsets(pose))
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { SnapshotFrames.frames["wordmark"] != nil }, limit: 300)
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames }, quiet: 10, limit: 300)
            let frames = SnapshotFrames.frames
            let line = try await Self.toolbarItemLine(in: pose)
            if let folderPath = Self.snapshotDir {
                let folder = URL(filePath: folderPath)
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                let image = SnapshotWindow.draw(window)
                SnapshotPNG.write(image, to: folder.appending(path: "\(name)-\(pose.name).png"))
                SnapshotPNG.write(Self.guide(image, at: line), to: folder.appending(path: "\(name)-\(pose.name)-guide.png"))
            }
            let bottomInset = window.rootViewController?.view.safeAreaInsets.bottom ?? 0
            let topInset = window.rootViewController?.view.safeAreaInsets.top ?? 0
            return Drawn(frames: frames, bottom: pose.size.height - bottomInset, controlLine: line, top: topInset)
        }

        /// The centre line of a real toolbar item, leading on a navigation
        /// bar kept horizontal (as the Library's menu button), in `pose`
        /// with the device's insets.
        private static func toolbarItemLine(in pose: SnapshotWindow.Pose) async throws -> CGFloat {
            SnapshotFrames.frames = [:]
            let page = NavigationStack {
                Color.black
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .topBarLeading) {
                            Button("Menu", systemImage: "sidebar.left") {}
                                .recordsSnapshotFrame("toolbar-item")
                        }
                        .axisBehavior(.horizontalOnly)
                    }
            }
            let window = try SnapshotWindow.show(page, in: pose, systemInsets: deviceInsets(pose))
            defer { window.isHidden = true }
            // The bar places its item a pass after the window shows: an
            // empty frame first (in a full run, a zero frame at the top).
            let placed = { (SnapshotFrames.frames["toolbar-item"]?.height ?? 0) > 0 }
            #expect(await SnapshotWindow.frames(until: placed, limit: 300), "\(pose.name): no toolbar item drew")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames }, quiet: 10, limit: 300)
            let item = try #require(SnapshotFrames.frames["toolbar-item"])
            try #require(item.height > 0, "\(pose.name): the toolbar item has no frame")
            return item.midY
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
            let root = LibraryRoot(navigation: LibraryNavigation(), signInSceneIndex: 0)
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

            #expect(SnapshotWindow.draw(window).cgImage != nil)
            #expect(log.all.count == initialCount, "folding LibraryRoot signed out issued unexpected requests: \(log.all.dropFirst(initialCount))")
        }
    }
}
