import Core
import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// A member's landing opened from your Circle (the owner's Duo, 11 Dec:
    /// @beth's page jumped three times as it loaded). Their shelf answers
    /// first (the menu's counts), their profile later: the identity's
    /// details (the menu's rows open wide, the bar's pill closed and held
    /// tall) are ghosts from the first frame to the answer, in the boxes the
    /// answer fills, and never a half-real identity with "0 followers".
    @MainActor
    @Suite struct MemberLandingLoadingTests {
        private static let overviewPath = "/api/app/u/mara/overview"
        private static let shelfPath = "/api/app/u/mara/library"
        /// The menu's detail rows (`LibraryIdentityDetails`) and the pill.
        private static let lines = ["identity-since", "identity-circle", "identity-watches-on", "identity-pill"]

        @Test func theIdentitysLinesHoldStillFromTheFirstFrameToTheAnswer() async throws {
            AccessibilityTree.enable()
            var misses: [String] = []
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide] {
                SnapshotFrames.clearMounted()
                SnapshotFrames.frames = [:]
                // Both held, so the first frame is always before either
                // answer: the shelf's racing the first frame made this
                // pass or fail by timing (2 runs in 3 failed, 12 Dec).
                let gate = DemoGate([Self.overviewPath])
                let shelfGate = DemoGate([Self.shelfPath])
                let model = DemoServices.model(.signedIn, gates: [gate, shelfGate])
                await model.refresh()
                let session = ProfileSession(username: "mara", region: "GB")
                let window = try SnapshotWindow.show(
                    MemberLibrary(session: session, navigation: LibraryNavigation(selection: .overview)).environment(model),
                    in: pose
                )
                defer { window.isHidden = true }

                // Open wide the member's menu is beside the page with the
                // details under its rows; closed and held tall it's away and
                // the bar's pill says whose Library it is.
                let wide = pose.name == SnapshotWindow.wide.name
                let ghostDrawn = {
                    wide
                        ? ["identity-circle", "identity-watches-on"].allSatisfy { Self.mounted("placeholder-\($0)") }
                        : Self.mounted("identity-pill-ghost") && Self.mounted("identity-pill")
                }
                guard await SnapshotWindow.frames(until: ghostDrawn) else {
                    misses.append("\(pose.name): the identity's ghost never drew (\(SnapshotFrames.mounted))")
                    await shelfGate.open()
                    await gate.open()
                    continue
                }
                let first = Self.frames(prefix: "placeholder-")
                try Self.save(window, "after-\(pose.name)-1-first")
                #expect(session.library == nil, "\(pose.name): the shelf answered before the first frame was read")
                await shelfGate.open()

                // The shelf has answered, the profile hasn't: the gate's
                // state, or this test proves nothing.
                let halfAnswered = await SnapshotWindow.frames(until: { session.library != nil }, limit: 600)
                guard halfAnswered, session.overview == nil else {
                    misses.append("\(pose.name): never reached a shelf without the profile")
                    await gate.open()
                    continue
                }
                await SnapshotWindow.frames(10)
                if let real = Self.lines.dropLast().first(where: { Self.mounted($0) }) {
                    misses.append("\(pose.name): \(real) drew as real before the profile answered")
                }
                if !ghostDrawn() {
                    misses.append("\(pose.name): the identity's ghost left before the profile answered")
                }
                // The pill names them and says nothing more until the profile
                // answers: no counts from the shelf, never "0 followers".
                // (Open wide the pill is away; the menu's compact identity,
                // which may take a shelf's counts, reads "@mara, …" too.)
                if !wide, let pill = AccessibilityTree.first(in: window, where: { $0.hasPrefix("@mara,") })?.accessibilityLabel {
                    misses.append("\(pose.name): the pill said \(pill) before the profile answered")
                }
                if let follow = BarItems.shown(in: window).first(where: { $0.label.contains("unavailable") }) {
                    misses.append("\(pose.name): \(follow.label) before the profile answered")
                }
                misses += Self.moved(from: first, to: Self.frames(prefix: "placeholder-"), at: "\(pose.name) shelf answered")
                try Self.save(window, "after-\(pose.name)-2-shelf-answered")

                await gate.open()
                guard await SnapshotWindow.frames(until: { session.overview != nil }, limit: 600) else {
                    misses.append("\(pose.name): the profile never answered")
                    continue
                }
                await SnapshotWindow.frames(untilStill: { Self.frames(prefix: "") })
                let loaded = Self.frames(prefix: "")
                try Self.save(window, "after-\(pose.name)-3-loaded")
                let expected = wide ? ["identity-circle", "identity-watches-on"] : ["identity-pill"]
                for key in expected where loaded[key] == nil {
                    misses.append("\(pose.name): \(key) didn't draw once loaded")
                }
                if !wide, AccessibilityTree.first(in: window, where: { $0.hasPrefix("@mara, Follows you") }) == nil {
                    misses.append("\(pose.name): the pill's line didn't land: \(BarItems.shown(in: window).map(\.label))")
                }
                misses += Self.moved(from: first, to: loaded, at: "\(pose.name) loaded")
            }
            #expect(misses.isEmpty, "\(misses.joined(separator: "; "))")
        }

        /// The stages as pictures, for the owner's before and after.
        private static func save(_ window: UIWindow, _ name: String) throws {
            guard let dir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            let folder = URL(filePath: dir)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
        }

        private static func mounted(_ key: String) -> Bool {
            (SnapshotFrames.mounted[key] ?? 0) > 0
        }

        /// The identity's lines drawn now under `prefix`, by their names.
        private static func frames(prefix: String) -> [String: CGRect] {
            var frames: [String: CGRect] = [:]
            for line in lines {
                // The pill is one view, its line inside it: no prefix.
                let key = line == "identity-pill" ? line : prefix + line
                // A hidden bar item (open wide, the pill) keeps a frame off
                // the window's edge: not drawn.
                if mounted(key), let rect = SnapshotFrames.frames[key], rect.minX >= 0 { frames[line] = rect }
            }
            return frames
        }

        /// Each ghost line against the same line now: where it starts, its
        /// top and its height (a ghost bar is as long as its placeholder
        /// words, not the answer's).
        private static func moved(from ghost: [String: CGRect], to now: [String: CGRect], at stage: String) -> [String] {
            var misses: [String] = []
            for (key, was) in ghost.sorted(by: { $0.key < $1.key }) {
                guard let rect = now[key] else {
                    misses.append("\(stage): \(key) gone")
                    continue
                }
                for (edge, a, b) in [("x", was.minX, rect.minX), ("y", was.minY, rect.minY), ("height", was.height, rect.height)]
                where abs(a - b) > FrameParity.tolerance {
                    misses.append("\(stage): \(key) \(edge) \(a) → \(b)")
                }
            }
            return misses
        }
    }
}
