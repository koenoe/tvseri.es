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
            case "tall": 84
            case "iphone": 62
            default: 0
            }
            return UIEdgeInsets(top: top, left: 0, bottom: 0, right: 0)
        }

        /// The wordmark in the same spot on Home and You, centred on the
        /// line DESIGN.md gives each pose (owner, 12 Dec), written out here as
        /// measured numbers, never the view's own constants: closed on the
        /// outer camera, 48 pt (a snapshot window reports no camera, so the
        /// measured fallback; the camera path is in `WindowLayoutTests`),
        /// level with the Library top bar's menu button; open wide 46 pt;
        /// held tall 47.04 pt (0.56 of the Duo's 84 pt top inset); on another
        /// iPhone 12 pt under its 62 pt top inset, so a 20 pt mark centres at
        /// 84 pt. The words stay anchored to the foot, a fixed distance above
        /// the bottom safe area, in every pose. Writes `you-<pose>.png` beside
        /// `home-<pose>.png` to `SNAPSHOT_DIR`, and `*-guide.png` with the
        /// line drawn.
        @Test func wordmarkSitsOnEachPosesMeasuredLineAndWordsAtTheFoot() async throws {
            let feet: [String: CGFloat] = ["closed": 30, "tall": 32, "wide": 42, "iphone": 30]
            // The window's top inset, so a miss says whether the line or the
            // inset moved.
            let insets: [String: CGFloat] = ["closed": 0, "wide": 0, "tall": 84, "iphone": 62]
            for pose in SnapshotWindow.all + [Self.iPhone] {
                let home = try await draw(HomeRoot(), in: pose, name: "home")
                let homeMark = try #require(home.frames["wordmark"], "Home drew no wordmark \(pose.name)")
                let you = try await draw(LibraryRoot(navigation: LibraryNavigation(), signInSceneIndex: 0), in: pose, name: "you")
                let youMark = try #require(you.frames["wordmark"], "You drew no wordmark \(pose.name)")
                let words = try #require(you.frames["signed-out-words"])
                let foot = try #require(feet[pose.name])
                let inset = try #require(insets[pose.name])
                #expect(abs(home.top - inset) < 0.5, "\(pose.name): top inset \(home.top), expected \(inset)")

                #expect(abs(youMark.minX - homeMark.minX) < 0.5, "\(pose.name): x \(youMark.minX) vs Home \(homeMark.minX)")
                #expect(abs(youMark.minY - homeMark.minY) < 0.5, "\(pose.name): y \(youMark.minY) vs Home \(homeMark.minY)")
                #expect(abs(youMark.height - homeMark.height) < 0.5, "\(pose.name): size \(youMark.height) vs Home \(homeMark.height)")
                for (screen, mark, line) in [("Home", homeMark, home.controlLine), ("You", youMark, you.controlLine)] {
                    #expect(abs(mark.midY - line) < 0.5, "\(pose.name) \(screen): wordmark centre \(mark.midY), status line \(line)")
                    #expect(abs(mark.minX - Spacing.page) < 0.5, "\(pose.name) \(screen): wordmark x \(mark.minX), expected \(Spacing.page)")
                    if pose.name == "iphone" {
                        #expect(mark.minY >= home.top, "\(pose.name) \(screen): wordmark top \(mark.minY) above the safe area \(home.top)")
                    }
                }
                #expect(abs(words.maxY - (you.bottom - foot)) < 1, "\(pose.name): words end at \(words.maxY), the safe area at \(you.bottom)")
            }
        }

        /// Every way in, in every pose and on another iPhone: Apple first,
        /// then Google, then email, one column of equal capsules (HIG: Apple's
        /// no smaller than the others, at least 140 × 30, and never below the
        /// fold), all on screen without scrolling, inside the safe area.
        @Test func everyWayInShowsAppleFirstWithoutScrolling() async throws {
            for pose in SnapshotWindow.all + [Self.iPhone] {
                let you = try await draw(LibraryRoot(navigation: LibraryNavigation(), signInSceneIndex: 0), in: pose, name: "ways-in")
                let apple = try #require(you.frames["sign-in-apple"], "\(pose.name): no Apple button")
                let google = try #require(you.frames["sign-in-google"], "\(pose.name): no Google button")
                let email = try #require(you.frames["sign-in-email"], "\(pose.name): no email button")

                #expect(apple.maxY <= google.minY, "\(pose.name): Apple \(apple) not above Google \(google)")
                #expect(google.maxY <= email.minY, "\(pose.name): Google \(google) not above email \(email)")
                for (name, frame) in [("Google", google), ("email", email)] {
                    #expect(abs(apple.height - frame.height) < 0.5, "\(pose.name): Apple \(apple.height) tall, \(name) \(frame.height)")
                    #expect(abs(apple.width - frame.width) < 0.5, "\(pose.name): Apple \(apple.width) wide, \(name) \(frame.width)")
                    #expect(abs(apple.minX - frame.minX) < 0.5, "\(pose.name): Apple starts at \(apple.minX), \(name) at \(frame.minX)")
                }
                #expect(apple.width >= 140 && apple.height >= 44, "\(pose.name): Apple is \(apple.size)")
                #expect(apple.minY >= you.top && email.maxY <= you.bottom, "\(pose.name): the ways in run past the safe area")
                #expect(apple.minX >= 0 && apple.maxX <= pose.size.width, "\(pose.name): Apple runs off the window")
            }
        }

        /// Where the wordmark's centre belongs in each pose, from the screen's
        /// top (DESIGN.md, Spotlight stage).
        private static let lines: [String: CGFloat] = ["closed": 48, "wide": 46, "tall": 47.04, "iphone": 84]

        /// Closed, the wordmark and the Library top bar's menu button share
        /// one line (DESIGN.md): the bar's real item, not a number.
        @Test func closedTheWordmarkIsLevelWithTheLibraryMenuButton() async throws {
            let pose = SnapshotWindow.closed
            let home = try await draw(HomeRoot(), in: pose, name: "home")
            let mark = try #require(home.frames["wordmark"], "Home drew no wordmark")

            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: LibraryNavigation(selection: .overview)).environment(model), in: pose, systemInsets: Self.deviceInsets(pose))
            defer { window.isHidden = true }
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600)
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
            let button = try #require(
                ["Show menu", "Hide menu"].compactMap { AccessibilityTree.element(labelled: $0, in: window) }.first,
                "the Library drew no menu button"
            )
            let buttonLine = AccessibilityTree.frame(of: button, in: window).midY
            #expect(abs(mark.midY - buttonLine) < 0.5, "wordmark centre \(mark.midY), the menu button's \(buttonLine)")
        }

        private struct Drawn {
            let frames: [String: CGRect]
            /// Where the window's bottom safe area starts.
            let bottom: CGFloat
            /// Where the wordmark's centre belongs: the clock/signal line.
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
            let topInset = window.rootViewController?.view.safeAreaInsets.top ?? 0
            let line = try #require(Self.lines[pose.name], "no line for \(pose.name)")
            if let folderPath = Self.snapshotDir {
                let folder = URL(filePath: folderPath)
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                let image = SnapshotWindow.draw(window)
                SnapshotPNG.write(image, to: folder.appending(path: "\(name)-\(pose.name).png"))
                SnapshotPNG.write(Self.guide(image, at: line), to: folder.appending(path: "\(name)-\(pose.name)-guide.png"))
            }
            let bottomInset = window.rootViewController?.view.safeAreaInsets.bottom ?? 0
            return Drawn(frames: frames, bottom: pose.size.height - bottomInset, controlLine: line, top: topInset)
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
