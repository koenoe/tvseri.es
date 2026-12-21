import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The welcome's series card swaps to its "I'm up to…" picker one page at a
/// time (`PageSwap`): the owner's recording (16 Dec, closed) showed the
/// series page and the picker crossfading, both legible at once, the logo
/// cut under the header and the card holding the taller page's height.
@MainActor
struct PageSwapTests {
    /// The progress points the owner's frames were read at.
    static let checkpoints: [Double] = [0, 0.25, 0.5, 0.75, 1]

    /// At no moment are both pages drawn: the page that leaves is gone
    /// before the one that arrives shows, with and without Reduce Motion.
    @Test(arguments: [false, true])
    func neverTwoPagesAtOnce(reduceMotion: Bool) {
        let samples = Self.checkpoints + Array(stride(from: 0.0, through: 1.0, by: 0.01))
        for progress in samples {
            let frame = PageSwap.frame(at: progress, reduceMotion: reduceMotion)
            let both = min(frame.leaving, frame.arriving)
            #expect(both <= 0.05, "at \(progress): the leaving page at \(frame.leaving), the arriving one at \(frame.arriving)")
        }
    }

    /// It starts on the page it leaves, fully drawn, and ends on the new
    /// one, fully drawn and in place.
    @Test(arguments: [false, true])
    func startsAndEndsOnOnePage(reduceMotion: Bool) {
        let start = PageSwap.frame(at: 0, reduceMotion: reduceMotion)
        #expect(!start.showsTarget && abs(start.opacity - 1) < 0.001 && start.rise == 0)
        let end = PageSwap.frame(at: 1, reduceMotion: reduceMotion)
        #expect(end.showsTarget && abs(end.opacity - 1) < 0.001 && abs(end.rise) < 0.001)
    }

    /// The leave fades out, then the arrival fades in: never back up mid-way.
    @Test(arguments: [false, true])
    func eachSideFadesOneWay(reduceMotion: Bool) {
        var leaving = 1.0
        var arriving = 0.0
        for progress in stride(from: 0.0, through: 1.0, by: 0.01) {
            let frame = PageSwap.frame(at: progress, reduceMotion: reduceMotion)
            #expect(frame.leaving <= leaving + 0.000_1, "at \(progress): the leaving page came back")
            #expect(frame.arriving + 0.000_1 >= arriving, "at \(progress): the arriving page faded back")
            leaving = frame.leaving
            arriving = frame.arriving
        }
    }

    /// With motion the page rises from `Swap.rise` below; Reduce Motion: nothing travels.
    @Test func onlyMotionRises() {
        for progress in stride(from: 0.0, through: 1.0, by: 0.01) {
            let moving = PageSwap.frame(at: progress, reduceMotion: false)
            #expect(moving.rise >= 0 && moving.rise <= Swap.rise)
            #expect(PageSwap.frame(at: progress, reduceMotion: true).rise == 0)
        }
    }
}

extension WindowSuites {
    /// The series card's swap, through the welcome's own host in every pose
    /// (held tall the sheet, closed the fitted card, open wide the modal).
    @MainActor
    struct WelcomeCardSwapWindowTests {
        static let tile = WelcomeTile(
            backdropColor: "#1c2223",
            poster: nil,
            premiere: nil,
            seriesId: 153312,
            slug: "tulsa-king",
            state: nil,
            subline: "Paramount+",
            title: "Tulsa King"
        )

        static let pages = ["welcome-card-series", "welcome-card-picker"]

        /// Pressing "I'm up to…" and Back: at no frame are the series page
        /// and the picker both mounted (the crossfade mounted both for its
        /// 0.28 s), and each press lands on the other page.
        @Test(arguments: ["closed", "tall", "wide", "promax"])
        func thePagesTakeTurns(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let (window, run) = try await Self.show(in: pose, still: nil)
            defer { Self.hide(window) }
            let welcome = try #require(run.session.welcome)

            #expect(await SnapshotWindow.frames(until: { Self.mounted("welcome-card-series") }, limit: 600), "\(poseName): the series page never showed")
            try await Task.sleep(for: .milliseconds(700))

            let upTo = welcome.watching.answers.upTo
            let open = try #require(await Self.control(in: window, on: "welcome-card-series") { $0 == upTo || $0.hasPrefix(upTo) }, "\(poseName): no \(upTo)")
            #expect(open.accessibilityActivate(), "\(poseName): \(upTo) didn't take the press")
            try await Self.watchTurns(to: "welcome-card-picker", label: "\(poseName) open")

            let back = welcome.actions.back
            let close = try #require(await Self.control(in: window, on: "welcome-card-picker") { $0 == back }, "\(poseName): no \(back) on the picker")
            #expect(close.accessibilityActivate(), "\(poseName): \(back) didn't take the press")
            try await Self.watchTurns(to: "welcome-card-series", label: "\(poseName) back")
        }

        /// The swap held at 0, 25, 50, 75 and 100%: one page drawn, its top
        /// (and the logo's) under the card's header, never cut by it, and
        /// its foot inside the card, so nothing runs under the welcome's
        /// floating foot (the card covers it closed) or off the sheet.
        @Test(arguments: ["closed", "tall", "wide", "promax"])
        func everyStillHasOnePageClearOfTheEdges(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            for progress in PageSwapTests.checkpoints {
                let percent = Int(progress * 100)
                let label = "\(poseName) \(percent)%"
                let expected = PageSwap.frame(at: progress, reduceMotion: false).showsTarget ? Self.pages[1] : Self.pages[0]
                let (window, _) = try await Self.show(in: pose, still: progress)
                defer { Self.hide(window) }

                let isSeries = expected == Self.pages[0]
                #expect(
                    await SnapshotWindow.frames(until: {
                        Self.mounted(expected) && SnapshotFrames.frames[expected] != nil
                            && (!isSeries || SnapshotFrames.frames["welcome-card-logo"] != nil)
                    }, limit: 600),
                    "\(label): \(expected) (and its logo) never showed"
                )
                await SnapshotWindow.settle()
                try await Task.sleep(for: .milliseconds(400))

                // Written first, so a still that fails is still there to see.
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    SnapshotPNG.write(
                        SnapshotWindow.draw(window),
                        to: URL(filePath: folder).appending(path: "welcome-card-swap-\(poseName)-\(percent).png")
                    )
                }

                let drawn = Self.pages.filter { Self.mounted($0) }
                #expect(drawn == [expected], "\(label): drew \(drawn)")

                let page = try #require(SnapshotFrames.frames[expected])
                let header = try #require(Self.headerBottom(in: window), "\(label): no header")
                let surface = try #require(Self.surface(in: window), "\(label): no card surface")
                #expect(page.minY >= header - 0.5, "\(label): the page's top \(page.minY) is under the header (\(header))")
                if isSeries {
                    let logo = try #require(SnapshotFrames.frames["welcome-card-logo"], "\(label): no logo")
                    #expect(logo.minY >= header - 0.5, "\(label): the logo's top \(logo.minY) is cut by the header (\(header))")
                }
                #expect(page.maxY <= surface.maxY + 0.5, "\(label): the page's foot \(page.maxY) runs past the card's (\(surface.maxY))")
            }
        }

        /// The card never gets smaller while it's open (owner, 16 and 21
        /// Dec): not on "I'm up to…", nor to another season, nor on Back.
        @Test(arguments: ["closed", "tall", "promax"])
        func theCardNeverShrinks(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let (window, run) = try await Self.show(in: pose, still: nil, answers: ["/api/app/series/\(Self.tile.seriesId)/history": Self.longSecondSeason()])
            defer { Self.hide(window) }
            let welcome = try #require(run.session.welcome)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["welcome-card-logo"] != nil }, limit: 600), "\(poseName): the series never landed")
            try await Task.sleep(for: .milliseconds(1500))
            var tallest = try #require(Self.surface(in: window)).height

            func press(_ page: String, _ what: String, _ matches: @escaping (String) -> Bool) async throws {
                let control = try #require(await Self.control(in: window, on: page, where: matches), "\(poseName): no \(what)")
                #expect(control.accessibilityActivate())
                for _ in 0..<60 {
                    await SnapshotWindow.frames(1)
                    let height = try #require(Self.surface(in: window)).height
                    #expect(height >= tallest - 0.5, "\(poseName), \(what): the card shrank from \(tallest) to \(height)")
                    tallest = max(tallest, height)
                }
                Measures.record("welcome card \(poseName) \(what): \(tallest)")
            }
            let upTo = welcome.watching.answers.upTo
            try await press("welcome-card-series", "up to") { $0.hasPrefix(upTo) }
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "welcome-card-held-\(poseName).png"))
            }
            // The long season grows the card; the short one after it keeps that height
            for number in ["2", "1"] {
                let season = Welcome.fill(welcome.watched.season, ["n": number])
                try await press("welcome-card-picker", "season \(number)") { $0.hasPrefix(season) }
            }
            let back = welcome.actions.back
            try await press("welcome-card-picker", "back") { $0 == back }
        }

        /// Held tall the fitted sheet's height never steps: it rises at its
        /// height, springs to the series as it lands, and across "I'm up
        /// to…" and Back never gets shorter. Its height on
        /// screen (the presentation layer, so a detent changed mid-rise
        /// shows as the eye sees it) every frame. A detent changed outside
        /// an animation jumped the sheet 18.5 pt in one frame on each swap,
        /// and it opened at `.medium` before its measure (16 Dec).
        ///
        /// Read by whether the sheet's layer is mid-animation, not by how
        /// many frames land in the move: a step lands at rest with nothing
        /// in flight, a glide shows its animation in any frame it's sampled
        /// in. Counting frames failed under machine load (16 Dec: 100 to
        /// 240 ms between the test's frames, the same curve). `stall`
        /// blocks the main thread after each frame of a swap: a loaded
        /// phone.
        @Test(arguments: [0.0, 0.045])
        func theHeldTallSheetNeverSteps(stall: Double) async throws {
            let pose = SnapshotWindow.tall
            let (window, run) = try await Self.show(in: pose, still: nil)
            defer { Self.hide(window) }
            let welcome = try #require(run.session.welcome)

            let shown = await SnapshotWindow.frames(until: { Self.sheetSample(in: window) != nil }, limit: 600)
            try #require(shown, "the sheet never showed")
            var rising: [SheetSample] = []
            await SnapshotWindow.frames(untilStill: {
                let sample = Self.sheetSample(in: window)
                if let sample { rising.append(sample) }
                Self.note("rise \(rising.count): \(sample.map { "\($0)" } ?? "-") \(Self.scrollNote(in: window))")
                return sample?.height ?? 0
            }, quiet: 60)
            Self.expectNoSteps(rising, label: "opening")
            #expect(await SnapshotWindow.frames(until: { Self.mounted("welcome-card-series") }, limit: 600), "the series page never showed")
            // The history the picker draws, so its height doesn't change mid-swap.
            try await Task.sleep(for: .milliseconds(1500))

            let upTo = welcome.watching.answers.upTo
            let open = try #require(await Self.control(in: window, on: "welcome-card-series") { $0 == upTo || $0.hasPrefix(upTo) })
            let opening = try await Self.sheetSamples(in: window, label: "open", stall: stall) { _ = open.accessibilityActivate() }
            Self.expectKeepsHeight(opening, label: "open")

            try await Task.sleep(for: .milliseconds(500))
            let back = welcome.actions.back
            let close = try #require(await Self.control(in: window, on: "welcome-card-picker") { $0 == back })
            let closing = try await Self.sheetSamples(in: window, label: "back", stall: stall) { _ = close.accessibilityActivate() }
            Self.expectKeepsHeight(closing, label: "back")
        }

        /// The series landing late in the sheet's rise, when the slide no
        /// longer hides a change of height, still never steps it: the card's
        /// facts are 10 pt shorter than their ghosts, and SwiftUI applied
        /// that detent unanimated (16 Dec, in 2 runs of 8 under load).
        /// Held until the rise is 70% in.
        @Test func theSeriesLandingLateInTheRiseNeverSteps() async throws {
            let gate = DemoGate(["/api/app/series/\(Self.tile.seriesId)"])
            let (window, _) = try await Self.show(in: SnapshotWindow.tall, still: nil, gates: [gate])
            defer { Self.hide(window) }

            var samples: [SheetSample] = []
            let shown = await SnapshotWindow.frames(until: { Self.sheetSample(in: window) != nil }, limit: 600)
            try #require(shown, "the sheet never showed")
            let presented = try #require(window.rootViewController?.presentedViewController)
            let rise = try #require(presented.transitionCoordinator, "the sheet showed after its rise").transitionDuration
            let release = CACurrentMediaTime() + rise * 0.7
            await SnapshotWindow.frames(until: {
                if let sample = Self.sheetSample(in: window) { samples.append(sample) }
                return CACurrentMediaTime() >= release
            }, limit: 600)
            Self.note("late rise: \(rise) s, released with the rise \(presented.transitionCoordinator == nil ? "over" : "running")")
            await gate.open()
            await SnapshotWindow.frames(untilStill: {
                let sample = Self.sheetSample(in: window)
                if let sample { samples.append(sample) }
                return sample?.height ?? 0
            }, quiet: 60)
            #expect(await SnapshotWindow.frames(until: { Self.mounted("welcome-card-logo") || SnapshotFrames.frames["welcome-card-logo"] != nil }, limit: 300), "the series never landed")
            Self.note("late rise: \(samples.map { "\($0.height)/\($0.target)" }.joined(separator: " "))")
            Self.expectNoSteps(samples, label: "late rise")
        }

        /// The series landing early in the rise, a frame or a few after the
        /// sheet shows (a busy process: the full suite's order, 17 Dec,
        /// 500 to 531 in one frame then a glide to 480), never steps it
        /// either: released at `at` of the rise
        @Test(arguments: [0.0, 0.1, 0.25])
        func theSeriesLandingEarlyInTheRiseNeverSteps(at fraction: Double) async throws {
            let gate = DemoGate(["/api/app/series/\(Self.tile.seriesId)"])
            let (window, _) = try await Self.show(in: SnapshotWindow.tall, still: nil, gates: [gate])
            defer { Self.hide(window) }

            var samples: [SheetSample] = []
            let shown = await SnapshotWindow.frames(until: { Self.sheetSample(in: window) != nil }, limit: 600)
            try #require(shown, "the sheet never showed")
            let presented = try #require(window.rootViewController?.presentedViewController)
            let rise = try #require(presented.transitionCoordinator, "the sheet showed after its rise").transitionDuration
            let release = CACurrentMediaTime() + rise * fraction
            await SnapshotWindow.frames(until: {
                if let sample = Self.sheetSample(in: window) { samples.append(sample) }
                return CACurrentMediaTime() >= release
            }, limit: 600)
            await gate.open()
            await SnapshotWindow.frames(untilStill: {
                let sample = Self.sheetSample(in: window)
                if let sample { samples.append(sample) }
                return sample?.height ?? 0
            }, quiet: 60)
            #expect(await SnapshotWindow.frames(until: { Self.mounted("welcome-card-logo") || SnapshotFrames.frames["welcome-card-logo"] != nil }, limit: 300), "the series never landed")
            Self.note("early rise \(fraction): \(samples.map { "\($0.height)/\($0.target)" }.joined(separator: " "))")
            Self.expectNoSteps(samples, label: "early rise \(fraction)")
        }

        /// The sheet each display frame for 1.5 s from `press`, the main
        /// thread blocked `stall` seconds after each.
        private static func sheetSamples(in window: UIWindow, label: String, stall: Double, press: () -> Void) async throws -> [SheetSample] {
            let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
            var samples: [SheetSample] = []
            press()
            for frame in 0..<90 {
                await SnapshotWindow.frames(1)
                if stall > 0 { usleep(useconds_t(stall * 1_000_000)) }
                let sample = try #require(sheetSample(in: window), "\(label): no sheet")
                samples.append(sample)
                note("\(label) \(frame): \(sample) \(scrollNote(in: window)) series \(SnapshotFrames.frames["welcome-card-series"].map { "\($0.height)" } ?? "-")/\(mounted("welcome-card-series")) picker \(SnapshotFrames.frames["welcome-card-picker"].map { "\($0.height)" } ?? "-")/\(mounted("welcome-card-picker"))")
                if let folder, frame % 3 == 0 {
                    SnapshotPNG.write(
                        SnapshotWindow.draw(window),
                        to: URL(filePath: folder).appending(path: "welcome-sheet-\(label)-\(String(format: "%02d", frame)).png")
                    )
                }
            }
            return samples
        }

        /// A line in `SNAPSHOT_DIR/welcome-sheet.txt`: a failing run's frames.
        private static func note(_ line: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            let url = URL(filePath: folder).appending(path: "welcome-sheet.txt")
            let data = Data((line + "\n").utf8)
            if let handle = try? FileHandle(forWritingTo: url) {
                handle.seekToEndOfFile()
                handle.write(data)
                try? handle.close()
            } else {
                try? data.write(to: url)
            }
        }

        /// The sheet's vertical scroll view as laid out: what the measure reads.
        private static func scrollNote(in window: UIWindow) -> String {
            guard let root = window.rootViewController?.presentedViewController?.viewIfLoaded else { return "no sheet" }
            var queue: [UIView] = [root]
            while !queue.isEmpty {
                let view = queue.removeFirst()
                if let scroll = view as? UIScrollView, scroll.contentSize.height > 0, scroll.contentSize.width >= scroll.bounds.width - 1 {
                    return "content \(scroll.contentSize.height) inset \(scroll.adjustedContentInset.top)/\(scroll.adjustedContentInset.bottom) bounds \(scroll.bounds.height)"
                }
                queue.append(contentsOf: view.subviews)
            }
            return "no scroll"
        }

        /// The sheet at one frame: its height on screen (the presentation
        /// layer), the height it's headed for (the model layer) and when.
        struct SheetSample: CustomStringConvertible {
            let time: CFTimeInterval
            let height: CGFloat
            let target: CGFloat

            /// An animation is carrying the sheet: a layer with none draws
            /// its model height.
            var inFlight: Bool { abs(height - target) > 0.25 }

            var description: String {
                "t \(String(format: "%.3f", time)) sheet \(height) target \(target)"
            }
        }

        private static func sheetSample(in window: UIWindow) -> SheetSample? {
            guard let view = window.rootViewController?.presentedViewController?.viewIfLoaded, view.window != nil else { return nil }
            let layer = view.layer
            return SheetSample(time: CACurrentMediaTime(), height: (layer.presentation() ?? layer).bounds.height, target: layer.bounds.height)
        }

        /// A move between two frames this close is one the eye sees as one
        /// frame: a glide moves far less in it.
        private static let oneFrame: CFTimeInterval = 0.025

        /// The sheet never got shorter, and what it grew (a longer season)
        /// was animated.
        private static func expectKeepsHeight(_ samples: [SheetSample], label: String) {
            for (earlier, later) in zip(samples, samples.dropFirst()) {
                #expect(later.height >= earlier.height - 0.5, "\(label): the sheet shrank from \(earlier.height) to \(later.height)")
            }
            expectNoSteps(samples, label: label)
        }

        /// Every move of more than 4 pt (frames in a row that each change the
        /// height by more than half a point) is animated: one of its frames
        /// is in flight, and none of its one-frame gaps covers half of it. A
        /// step lands at rest in one frame. A height that holds still passes.
        private static func expectNoSteps(_ samples: [SheetSample], label: String) {
            var moves: [[SheetSample]] = []
            var move: [SheetSample] = []
            for (earlier, later) in zip(samples, samples.dropFirst()) {
                if abs(later.height - earlier.height) > 0.5 {
                    if move.isEmpty { move = [earlier] }
                    move.append(later)
                } else if !move.isEmpty {
                    moves.append(move)
                    move = []
                }
            }
            if !move.isEmpty { moves.append(move) }
            for move in moves {
                guard let first = move.first, let last = move.last, abs(last.height - first.height) > 4 else { continue }
                let path = move.map { "\($0.height) (\(Int(($0.time - first.time) * 1000)) ms)" }.joined(separator: " → ")
                let size = abs(last.height - first.height)
                for (earlier, later) in zip(move, move.dropFirst()) where later.time - earlier.time <= oneFrame {
                    #expect(abs(later.height - earlier.height) < size / 2, "\(label): the sheet stepped in one frame: \(path)")
                }
                // The first frame may already be under way (the rise's
                // first sample), so it counts.
                if !move.contains(where: \.inFlight) {
                    let gap = zip(move, move.dropFirst()).map { $1.time - $0.time }.max() ?? 0
                    #expect(gap > 0.2, "\(label): the sheet landed at rest with no frame in flight: \(path)")
                    if gap > 0.2 { note("\(label): frames \(Int(gap * 1000)) ms apart, too far to tell: \(path)") }
                }
            }
        }

        // MARK: Helpers

        /// The contract's history with 24 episodes in its second season.
        private static func longSecondSeason() throws -> String {
            let file = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../../contract/app/series-history/new.json")
            var history = try #require(try JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
            var seasons = try #require(history["seasons"] as? [[String: Any]])
            let episodes = try #require(seasons[1]["episodes"] as? [[String: Any]])
            seasons[1]["episodes"] = (1...24).map { number in
                episodes[0].merging(["episodeNumber": number]) { $1 }
            }
            history["seasons"] = seasons
            return try String(decoding: JSONSerialization.data(withJSONObject: history), as: UTF8.self)
        }

        private static func show(in pose: SnapshotWindow.Pose, still: Double?, gates: [DemoGate] = [], answers: [String: String] = [:]) async throws -> (UIWindow, WelcomeRun) {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn, gates: gates, answers: answers)
            await model.refresh()
            let run = WelcomeRun(at: .watching, model: model)
            let window = try SnapshotWindow.show(
                WelcomeCover(run: run, onClose: {})
                    .environment(\.welcomeCardSwapStill, still)
                    .environment(model),
                in: pose
            )
            #expect(await SnapshotWindow.frames(until: { run.session.welcome != nil }, limit: 600), "\(pose.name): the welcome never loaded")
            await SnapshotWindow.settle()
            SnapshotFrames.clearMounted()
            for name in pages + ["welcome-card-logo", "welcome-card-header", "overlay-surface"] {
                SnapshotFrames.frames[name] = nil
            }
            run.cardPresenter.open(WelcomeCardOverlay(part: .watching, tile: tile))
            return (window, run)
        }

        private static func hide(_ window: UIWindow) {
            window.rootViewController?.dismiss(animated: false)
            window.isHidden = true
        }

        private static func mounted(_ name: String) -> Bool {
            (SnapshotFrames.mounted[name] ?? 0) > 0
        }

        /// The control labelled so inside the page `page`: the cover's own
        /// Back, under the card, has the same label.
        private static func control(in window: UIWindow, on page: String, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                guard let area = SnapshotFrames.frames[page] else { return false }
                found = AccessibilityTree.elements(in: window, where: matches).first {
                    AccessibilityTree.frame(of: $0, in: window).intersects(area)
                }
                return found != nil
            }, limit: 300)
            return found
        }

        /// Frame by frame through the swap: never both pages, and it ends on `target` alone.
        private static func watchTurns(to target: String, label: String) async throws {
            var landed = false
            for _ in 0..<120 {
                await SnapshotWindow.frames(1)
                let drawn = pages.filter { mounted($0) }
                #expect(drawn.count <= 1, "\(label): \(drawn) drawn at once")
                if drawn == [target] {
                    landed = true
                }
            }
            #expect(landed, "\(label): never reached \(target)")
            #expect(pages.filter { mounted($0) } == [target], "\(label): didn't settle on \(target)")
        }

        /// The foot of the card's header: closed and open wide its Close row,
        /// held tall the sheet's bar.
        private static func headerBottom(in window: UIWindow) -> CGFloat? {
            if mounted("welcome-card-header"), let row = SnapshotFrames.frames["welcome-card-header"] {
                return row.maxY
            }
            guard let sheet = sheetFrame(in: window) else { return nil }
            return NavigationBars.shown(in: window)
                .map { $0.convert($0.bounds, to: window) }
                .filter { $0.intersects(sheet) }
                .map(\.maxY)
                .max()
        }

        /// The card's surface: the closed card or the wide modal, or held tall the sheet.
        private static func surface(in window: UIWindow) -> CGRect? {
            if mounted("overlay-surface"), let card = SnapshotFrames.frames["overlay-surface"] {
                return card
            }
            return sheetFrame(in: window)
        }

        private static func sheetFrame(in window: UIWindow) -> CGRect? {
            guard let sheet = window.rootViewController?.presentedViewController?.view else { return nil }
            return sheet.convert(sheet.bounds, to: window)
        }
    }
}
