import Core
import Foundation
import Observation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The series hero as its answers land, in one live host flipped from
    /// stage to stage, per Duo pose, signed in and out, opened from a tile
    /// (its colour and backdrop) and cold: the title, meta line, progress
    /// line and its bar, description and actions keep their y and height;
    /// only content fills in. The hero hangs from its foot, so a block that
    /// grows pushes every block above it up.
    ///
    /// Pinned so only the progress line's and the synopsis's paths are
    /// measured: no Seen-before prompt (`promptHint: .hide`, no prompt
    /// asked) and no circle row (both have their own reservations:
    /// `PromptGhost`, `CircleRowHint`).
    @MainActor
    @Suite struct SeriesHeroStagesTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]
        private static let blocks = ["hero-title", "hero-meta", "hero-progress", "progress-track", "hero-description", "hero-actions"]
        /// Nothing moves: half a point, under a pixel on the Duo.
        private static let tolerance: CGFloat = 0.5

        @Test(arguments: ["closed", "tall", "wide"], ["signed-in-tile", "signed-in-cold", "signed-out-tile", "signed-out-cold"])
        func nothingMovesAsTheAnswersLand(_ poseName: String, _ path: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let signedIn = path.hasPrefix("signed-in")
            let fromTile = path.hasSuffix("tile")
            await SnapshotArtwork.tulsaKing()
            let model = DemoServices.model(signedIn ? .signedIn : .signedOut)
            #expect(model.phase == (signedIn ? .signedIn : .signedOut))

            let series = try Self.series()
            let placeholder = fromTile
                ? Series.placeholder(ground: series.art.backdropColor, backdrop: series.art.backdrop, id: series.id)
                : Series.placeholder(ground: "", id: series.id)
            let start = Stage(name: "placeholder", series: placeholder, me: nil, loading: true)
            guard signedIn else {
                let stages = [start, Stage(name: "series", series: series, me: nil, loading: false)]
                try await Self.expectStill(stages, path: path, pose: pose, model: model)
                return
            }
            for fixture in ["partway", "new", "airing", "stopped"] {
                let me = try Self.me(fixture)
                // The series answers first, then `/me`.
                let seriesFirst = [
                    start,
                    Stage(name: "series", series: series, me: nil, loading: false),
                    Stage(name: "me", series: series, me: me, loading: false),
                ]
                // Filmed frame by frame for one fixture: the stages' first
                // frames look alike for the others, and each film costs
                // eight window draws (12 Dec, the suite's time).
                let filmed = fixture == "partway"
                try await Self.expectStill(seriesFirst, path: "\(path) \(fixture)", pose: pose, model: model, filmed: filmed)
                // `/me` (or the device's copy) before the series.
                let meFirst = [
                    start,
                    Stage(name: "me", series: placeholder, me: me, loading: true),
                    Stage(name: "series", series: series, me: me, loading: false),
                ]
                try await Self.expectStill(meFirst, path: "\(path) \(fixture) me-first", pose: pose, model: model, filmed: filmed)
            }
        }

        /// A synopsis that fits its clamp, one of a single line and one
        /// that runs over it hold the placeholder's room: the clamp's lines
        /// which the placeholder can't know about.
        @Test(arguments: ["closed", "tall", "wide"], ["fits", "one-line", "runs-over"])
        func theSynopsisHoldsItsRoomWhateverItsLength(_ poseName: String, _ synopsis: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            await SnapshotArtwork.tulsaKing()
            let model = DemoServices.model(.signedOut)
            var series = try Self.series()
            let plain = try JSONDecoder().decode(Series.self, from: Data(DemoTulsaKingData.series.utf8)).description
            series.description = switch synopsis {
            case "fits": plain
            case "one-line": "A mobster starts again in Tulsa."
            default: "\(plain) \(plain)"
            }
            for fromTile in [true, false] {
                let placeholder = fromTile
                    ? Series.placeholder(ground: series.art.backdropColor, backdrop: series.art.backdrop, id: series.id)
                    : Series.placeholder(ground: "", id: series.id)
                let stages = [
                    Stage(name: "placeholder", series: placeholder, me: nil, loading: true),
                    Stage(name: "series", series: series, me: nil, loading: false),
                ]
                try await Self.expectStill(stages, path: "\(synopsis) \(fromTile ? "tile" : "cold")", pose: pose, model: model)
            }
        }

        /// One step between the hero's blocks (owner, 11 Dec: the circle
        /// row's margins and the band above the rating were too loose): the
        /// circle row, the synopsis and the rating row sit 20 apart, box to
        /// box, in every pose; the circle row's box is its text line (its
        /// "+N" pill reaches into the gaps). A synopsis that runs over ends
        /// in "… more" on its last line, with no row under it.
        @Test(arguments: ["closed", "tall", "wide"], ["fits", "runs-over"])
        func theHeroKeepsOneStep(_ poseName: String, _ synopsis: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            await SnapshotArtwork.tulsaKing()
            let model = DemoServices.model(.signedIn)
            var series = try Self.series()
            if synopsis == "fits" {
                series.description = try JSONDecoder().decode(Series.self, from: Data(DemoTulsaKingData.series.utf8)).description
            }
            // `partway` with its circle: the "+N in your circle" pill shows.
            var me = try Self.me("partway")
            me.circle = try Self.circle("partway")
            let live = Live(Stage(name: "gaps", series: series, me: me, loading: false))
            SnapshotFrames.frames = [:]
            let host = Host(live: live, firstScreen: pose.size.height, onOpenCircle: {}).environment(model)
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            live.pass += 1
            let frames = await Self.settled(prefix: live.prefix)
            if let folder = Self.folder {
                let directory = URL(filePath: folder)
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
                SnapshotPNG.write(SnapshotWindow.draw(window), to: directory.appending(path: "hero-gaps-\(pose.name)-\(synopsis).png"))
            }
            let meta = try #require(frames["hero-meta"])
            let progress = try #require(frames["hero-progress"])
            let circle = try #require(frames["hero-circle"], "\(poseName): no circle row")
            let description = try #require(frames["hero-description"])
            let text = try #require(frames["hero-synopsis"])
            let actions = try #require(frames["hero-actions"])
            // Held tall and open wide the meta line → progress line step;
            // closed the web phone's 20 after the progress line (16 above it).
            let step = Spacing.s20
            if pose.name != "closed" {
                #expect(abs(progress.minY - meta.maxY - step) <= Self.tolerance, "\(poseName): meta → progress \(progress.minY - meta.maxY)")
            }
            let gaps = [
                ("progress → circle", circle.minY - progress.maxY),
                ("circle → synopsis", description.minY - circle.maxY),
                ("synopsis → rating", actions.minY - description.maxY),
            ]
            for (name, gap) in gaps {
                #expect(abs(gap - step) <= Self.tolerance, "\(poseName) \(synopsis): \(name) \(gap) vs step \(step)")
            }
            // No row under the clamp: a synopsis that runs over fills the
            // block and "… more" sits on its last line, at the column's end.
            if synopsis == "runs-over" {
                #expect(abs(description.maxY - text.maxY) <= Self.tolerance, "\(poseName): room under the clamp \(description.maxY - text.maxY)")
                let more = try #require(frames["hero-more"], "\(poseName): no more")
                #expect(abs(more.maxY - text.maxY) <= Self.tolerance, "\(poseName): more's foot \(more.maxY) vs the text's \(text.maxY)")
                #expect(abs(more.maxX - description.maxX) <= Self.tolerance, "\(poseName): more's end \(more.maxX) vs the column's \(description.maxX)")
            }
        }

        /// A member whose `/me` failed sees "Your progress didn’t load" in
        /// the progress line's own box, before and after the series lands,
        /// and the line takes it back when the retry answers.
        @Test(arguments: ["closed", "tall", "wide"])
        func aFailedProgressHoldsTheLinesRoom(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            await SnapshotArtwork.tulsaKing()
            let model = DemoServices.model(.signedIn)
            let series = try Self.series()
            let me = try Self.me("partway")
            let placeholder = Series.placeholder(ground: series.art.backdropColor, backdrop: series.art.backdrop, id: series.id)
            let start = Stage(name: "placeholder", series: placeholder, me: nil, loading: true)
            let seriesFirst = [
                start,
                Stage(name: "series", series: series, me: nil, loading: false),
                Stage(name: "failed", series: series, me: nil, loading: false, meFailed: true),
                Stage(name: "me", series: series, me: me, loading: false),
            ]
            try await Self.expectStill(seriesFirst, path: "failed", pose: pose, model: model)
            let failedFirst = [
                start,
                Stage(name: "failed", series: placeholder, me: nil, loading: true, meFailed: true),
                Stage(name: "series", series: series, me: nil, loading: false, meFailed: true),
                Stage(name: "me", series: series, me: me, loading: false),
            ]
            try await Self.expectStill(failedFirst, path: "failed first", pose: pose, model: model)
        }

        /// The ghost is the member's line's height at the hero's widths
        /// (closed, held tall, open wide's 730) and the history sheet's,
        /// whatever the facts: the hero and the sheet draw the one ghost.
        @Test(arguments: [(Pose.closed, 336.0), (Pose.tall, 605.0), (Pose.wide, 730.0), (Pose.closed, 402.0)])
        func theLinesGhostIsTheLinesHeight(_ pose: Pose, _ width: Double) throws {
            let model = DemoServices.model(.signedIn)
            let ghost = Self.height(of: ProgressLineGhost(), width: width, pose: pose, model: model)
            for fixture in ["partway", "new", "airing", "stopped"] {
                let progress = try Self.me(fixture).progress
                let line = Self.height(of: ProgressLine(signedOut: nil, signedIn: progress) {}, width: width, pose: pose, model: model)
                #expect(abs(line - ghost) <= Self.tolerance, "\(pose) \(width) \(fixture): ghost \(ghost) vs line \(line)")
            }
        }

        private static func height(of view: some View, width: Double, pose: Pose, model: AppModel) -> CGFloat {
            let sized = view
                .frame(width: width)
                .fixedSize(horizontal: false, vertical: true)
                .environment(\.pose, pose)
                .environment(model)
            return UIHostingController(rootView: sized).sizeThatFits(in: CGSize(width: width, height: 400)).height
        }

        // MARK: Staging

        struct Stage {
            let name: String
            let series: Series
            let me: SeriesMe?
            let loading: Bool
            var meFailed = false
        }

        @Observable final class Live {
            var stage: Stage
            /// Bumped once a stage has landed: a view removed with the last
            /// stage can still record under its new prefix, so the frames
            /// are read under a second one only the drawn views take.
            var pass = 0
            init(_ stage: Stage) { self.stage = stage }
            var prefix: String { "\(stage.name)#\(pass)-" }
        }

        /// Every block of every stage where the first stage drew it, each
        /// stage drawn in place in the same host (recorded under its own
        /// prefix, so a block that didn't move records again).
        private static func expectStill(_ stages: [Stage], path: String, pose: SnapshotWindow.Pose, model: AppModel, filmed: Bool = true) async throws {
            let live = Live(stages[0])
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(Host(live: live, firstScreen: pose.size.height).environment(model), in: pose)
            defer { window.isHidden = true }
            var drawn: [(String, [String: CGRect])] = []
            let directory = folder.map { URL(filePath: $0) }
            if let directory {
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            }
            let shot = "\(pose.name)-\(path.replacing(" ", with: "-"))"
            for (index, stage) in stages.enumerated() {
                live.stage = stage
                // With a folder: the screen frame by frame as the stage lands
                // (the first frames, where an implicit animation would show).
                if let directory, filmed, index > 0 {
                    for frame in 1...4 {
                        await SnapshotWindow.frames(1)
                        let name = "\(shot)-\(index)-\(stage.name)-frame\(frame).png"
                        SnapshotPNG.write(SnapshotWindow.draw(window), to: directory.appending(path: name))
                    }
                }
                // A view the stage removed fades out for 300 ms and records
                // until it's gone, so the stage's own frames start after it.
                try await Task.sleep(for: .milliseconds(300))
                live.pass += 1
                let frames = await settled(prefix: live.prefix)
                drawn.append((stage.name, frames))
                if let directory {
                    let name = "\(shot)-\(index)-\(stage.name).png"
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: directory.appending(path: name))
                }
            }
            let (firstName, first) = drawn[0]
            #expect(first["progress-track"] != nil, "\(pose.name) \(path): \(firstName) has no progress bar")
            for ((name, frames), stage) in zip(drawn, stages).dropFirst() {
                // The failed row has no bar: its box is the line's.
                for key in blocks where !(stage.meFailed && key == "progress-track") {
                    guard let was = first[key], let now = frames[key] else {
                        if first[key] != nil || frames[key] != nil {
                            Issue.record("\(pose.name) \(path): \(key) drawn in \(first[key] == nil ? name : firstName) only")
                        }
                        continue
                    }
                    for (edge, a, b) in [("y", was.minY, now.minY), ("height", was.height, now.height), ("x", was.minX, now.minX)]
                    where abs(a - b) > tolerance {
                        Issue.record("\(pose.name) \(path): \(key).\(edge) \(firstName) \(a) → \(name) \(b)")
                    }
                }
            }
        }

        /// The frames recorded under `prefix`, once they're drawn and hold
        /// still for 6 screen frames.
        private static func settled(prefix: String) async -> [String: CGRect] {
            func read() -> [String: CGRect] {
                Dictionary(uniqueKeysWithValues: SnapshotFrames.frames.compactMap { key, rect in
                    key.hasPrefix(prefix) ? (String(key.dropFirst(prefix.count)), rect) : nil
                })
            }
            await SnapshotWindow.frames(until: { !read().isEmpty }, limit: 120)
            await SnapshotWindow.frames(untilStill: read, quiet: 6, limit: 120)
            return read()
        }

        private struct Host: View {
            let live: Live
            let firstScreen: CGFloat
            var onOpenCircle: (() -> Void)? = nil
            @State private var synopsis: SynopsisColumn?

            var body: some View {
                let stage = live.stage
                ScrollView {
                    SeriesHero(
                        series: stage.series,
                        me: stage.me,
                        meFailed: stage.meFailed,
                        firstScreen: firstScreen,
                        synopsisColumn: $synopsis,
                        loading: stage.loading,
                        promptHint: .hide,
                        onReadMore: {},
                        onOpenCircle: onOpenCircle
                    )
                    .snapshotFramePrefix(live.prefix)
                }
                .scrollDisabled(true)
            }
        }

        // MARK: Answers

        /// Tulsa King as production answers it, without its Seen-before
        /// prompt, its synopsis long enough to be cut in every pose
        /// (the other lengths: `theSynopsisHoldsItsRoomWhateverItsLength`).
        private static func series() throws -> Series {
            var series = try JSONDecoder().decode(Series.self, from: Data(DemoTulsaKingData.series.utf8))
            series.prompt = nil
            series.description = "\(series.description) \(series.description)"
            return series
        }

        /// A member's `/me` from the contract, with no circle and nothing asked.
        private static func me(_ fixture: String) throws -> SeriesMe {
            var me = try contractMe(fixture)
            me.circle = []
            me.askFirstTracking = false
            return me
        }

        /// The fixture's circle, kept.
        private static func circle(_ fixture: String) throws -> [SeriesMe.CirclePerson] {
            try contractMe(fixture).circle
        }

        private static func contractMe(_ fixture: String) throws -> SeriesMe {
            let url = URL(filePath: #filePath)
                .deletingLastPathComponent() // AppTests
                .deletingLastPathComponent() // ios
                .deletingLastPathComponent() // apps
                .deletingLastPathComponent() // repo root
                .appending(path: "contract/app/series-me/\(fixture).json")
            return try JSONDecoder().decode(SeriesMe.self, from: Data(contentsOf: url))
        }
    }
}
