import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct ProfileLanesTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        /// Open wide the two lanes end near each other, whatever there is to
        /// show; closed and held tall the blocks stack in the page's order.
        @Test(arguments: LanesCase.all)
        func theLanesEndNearEachOther(_ page: LanesCase) async throws {
            for pose in SnapshotWindow.all {
                let shown = try await show(page, in: pose)
                defer { shown.window.isHidden = true }
                let lanes = Lanes(page)
                try await saveSlices(shown, from: lanes, name: "\(page.name)-\(pose.name)")
                if pose.name == "wide" {
                    #expect(lanes.hole <= page.most, "\(page.name): \(lanes.hole) pt, \(lanes)")
                } else {
                    #expect(lanes.first == page.blocks && lanes.second.isEmpty, "\(page.name) \(pose.name): \(lanes)")
                }
            }
        }

        /// VoiceOver reads a block whole before the next one: two wrapped
        /// columns read a line of each in turn.
        @Test func voiceOverReadsEachBlockWhole() async throws {
            AccessibilityTree.enable()
            let shown = try await show(LanesCase.little, in: SnapshotWindow.wide)
            defer { shown.window.isHidden = true }
            let read = AccessibilityTree.swipeOrder(in: shown.window)
            for (title, line) in [("Season ledger", "No gaps"), ("Paused", "Nothing paused")] {
                let at = try #require(read.firstIndex(of: title), "\(read)")
                #expect(read[at + 1].hasPrefix(line), "\(title) is followed by \(read[at + 1])")
            }
        }

        /// Whatever a block does after the lanes are chosen (empties, fills,
        /// unfolds), no block changes lane or order; folded and opened again
        /// with nothing changed, they stand where they stood.
        @Test func noBlockSendsAnotherToTheOtherLane() async throws {
            var random = SeededGenerator(seed: 20_261_223)
            for _ in 0..<12 {
                let blocks = ProbeBlocks((0..<6).map { _ in .any(using: &random) })
                let window = try SnapshotWindow.show(ProbeLanes(blocks: blocks), in: SnapshotWindow.wide)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(4)
                #expect(ProbeLanes.lanes() == [[0, 1, 2], [3, 4, 5]], "the placeholder's lanes")

                blocks.isGhost = false
                await SnapshotWindow.frames(4)
                let chosen = ProbeLanes.lanes()
                for _ in 0..<4 {
                    blocks.all[Int.random(in: 0..<6, using: &random)] = .any(using: &random)
                    await SnapshotWindow.frames(4)
                    #expect(ProbeLanes.lanes() == chosen)
                }

                window.frame.size = SnapshotWindow.tall.size
                await SnapshotWindow.frames(4)
                #expect(ProbeLanes.lanes() == [Array(0..<6)], "held tall they stack in order")
                window.frame.size = SnapshotWindow.wide.size
                await SnapshotWindow.frames(4)
                let reopened = ProbeLanes.lanes()
                window.frame.size = SnapshotWindow.tall.size
                await SnapshotWindow.frames(4)
                window.frame.size = SnapshotWindow.wide.size
                await SnapshotWindow.frames(4)
                #expect(ProbeLanes.lanes() == reopened)
            }
        }

        private struct Shown {
            let window: UIWindow
            let session: ProfileSession
            let model: AppModel
        }

        private func show(_ page: LanesCase, in pose: SnapshotWindow.Pose) async throws -> Shown {
            let model = DemoServices.model(.signedIn, answers: ["/api/app/u/\(page.username)/overview": try page.answer()])
            await model.refresh()
            let presenter = ProfilePresenter(session: ProfileSession(username: page.username))
            let root = NavigationStack { LibraryOverviewPage(session: presenter.session) }
                .profilePresenter(presenter)
                .environment(LibraryNavigation(selection: .overview))
                .environment(model)
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(root, in: pose)
            #expect(await SnapshotWindow.frames(until: { presenter.session.overview != nil && Lanes(page).isDrawn }), "the lanes never drew")
            await SnapshotWindow.frames(60)
            return Shown(window: window, session: presenter.session, model: model)
        }

        private func saveSlices(_ shown: Shown, from lanes: Lanes, name: String) async throws {
            guard Self.snapshotDir != nil else { return }
            let scroll = try #require(SnapshotWindow.primaryScroll(in: shown.window))
            let height = shown.window.bounds.height
            let slices = Int((lanes.frames.values.map(\.maxY).max() ?? 0) - lanes.top + 80) / Int(height) + 1
            for slice in 0..<slices {
                scroll.setContentOffset(CGPoint(x: 0, y: lanes.top - 40 + CGFloat(slice) * height), animated: false)
                await SnapshotWindow.frames(20)
                try save(shown.window, name: "\(name)-s\(slice)")
            }
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
        }
    }
}

/// Six plain blocks in the owner's lanes, their heights the test's.
@MainActor
@Observable
private final class ProbeBlocks {
    struct Block {
        var isEmpty: Bool
        var height: CGFloat

        static func any(using random: inout SeededGenerator) -> Block {
            Bool.random(using: &random) ? Block(isEmpty: true, height: 194) : Block(isEmpty: false, height: .random(in: 210...620, using: &random))
        }
    }

    var all: [Block]
    var isGhost = true

    init(_ all: [Block]) { self.all = all }
}

private struct ProbeLanes: View {
    let blocks: ProbeBlocks

    var body: some View {
        ScrollView {
            ProfileLaneColumns(rule: .owner) {
                ForEach(0..<6, id: \.self) { index in
                    Color.white
                        .frame(height: blocks.all[index].height)
                        .profileLane("probe-lane-\(index)", isEmpty: blocks.all[index].isEmpty)
                }
            }
            .placeholderPage(blocks.isGhost)
            .padding(.horizontal, Spacing.page)
        }
    }

    /// The blocks of each lane on screen, left to right and top to bottom.
    static func lanes() -> [[Int]] {
        let frames = (0..<6).compactMap { index in SnapshotFrames.frames["probe-lane-\(index)"].map { (index, $0) } }
        return Dictionary(grouping: frames) { $0.1.minX.rounded() }
            .sorted { $0.key < $1.key }
            .map { $0.value.sorted { $0.1.minY < $1.1.minY }.map(\.0) }
    }
}

/// Where a page's blocks stand: which lane, top to bottom, and how far apart
/// the two end.
@MainActor
private struct Lanes: @MainActor CustomStringConvertible {
    let blocks: [String]
    let frames: [String: CGRect]

    init(_ page: LanesCase) {
        let prefix = page.fixture == "visitor" ? "visitor-lane-" : "owner-lane-"
        blocks = page.blocks
        frames = Dictionary(uniqueKeysWithValues: page.blocks.compactMap { name in
            SnapshotFrames.frames[prefix + name].map { (name, $0) }
        })
    }

    var isDrawn: Bool { frames.count == blocks.count }
    var top: CGFloat { frames.values.map(\.minY).min() ?? 0 }
    private var edge: CGFloat { frames.values.map(\.minX).min() ?? 0 }
    var first: [String] { lane { abs($0.minX - edge) < 1 } }
    var second: [String] { lane { abs($0.minX - edge) >= 1 } }

    var hole: CGFloat {
        let ends = [first, second].map { $0.compactMap { frames[$0]?.maxY }.max() ?? top }
        return abs(ends[0] - ends[1])
    }

    var description: String { "\(first) | \(second)" }

    private func lane(_ holds: (CGRect) -> Bool) -> [String] {
        frames.filter { holds($0.value) }.sorted { $0.value.minY < $1.value.minY }.map(\.key)
    }
}

/// An overview answer with some of its blocks emptied or cut short.
struct LanesCase: CustomTestStringConvertible, Sendable {
    let name: String
    let username: String
    let fixture: String
    /// How many rows a block has: the fixture's cut short, or its own again;
    /// the rest as the fixture has them.
    let rows: [String: Int]

    var testDescription: String { name }

    /// The most the two lanes may end apart: an empty block and its gap, or
    /// what the fixture's blocks leave where no placing does better.
    let most: CGFloat

    var blocks: [String] {
        fixture == "visitor"
            ? ["bothWatch", "alsoWatching", "tasteSplit"]
            : ["almostDone", "seasonLedger", "paused", "outNow", "catchingUp", "comingUp"]
    }

    /// The owner's own profile, 23 Dec: three empty blocks beside everything
    /// with something in it (517 pt).
    static let little = LanesCase(name: "little", username: "alex", fixture: "owner", rows: ["almostDone": 0, "seasonLedger": 0, "paused": 0], most: 214)

    /// The same page with more to catch up on than the lane shows.
    static let littleWithMore = LanesCase(name: "little-with-more", username: "alex", fixture: "owner", rows: ["almostDone": 0, "seasonLedger": 0, "paused": 0, "catchingUp": 3], most: 214)

    static let all = [
        LanesCase(name: "everything", username: "alex", fixture: "owner", rows: [:], most: 234),
        little,
        LanesCase(name: "one", username: "alex", fixture: "owner", rows: ["almostDone": 0, "seasonLedger": 0, "paused": 0, "outNow": 0, "comingUp": 0], most: 214),
        LanesCase(name: "nothing", username: "alex", fixture: "day-zero", rows: [:], most: 1),
        LanesCase(name: "visitor", username: "mara", fixture: "visitor", rows: [:], most: 110),
        LanesCase(name: "visitor-little", username: "mara", fixture: "visitor", rows: ["bothWatch": 1], most: 214),
        LanesCase(name: "visitor-nothing", username: "mara", fixture: "visitor", rows: ["bothWatch": 0, "alsoWatching": 0, "tasteSplit": 0], most: 215),
    ]

    @MainActor
    func answer() throws -> String {
        let json = Data(TestPictures.answer("profile-overview/\(fixture)").utf8)
        var answer = try #require(JSONSerialization.jsonObject(with: json) as? [String: Any])
        for side in ["owner", "visitor"] {
            guard var blocks = answer[side] as? [String: Any] else { continue }
            for (block, count) in rows {
                guard var content = blocks[block] as? [String: Any] else { continue }
                for (key, value) in content {
                    if let list = value as? [Any] {
                        content[key] = (0..<count).compactMap { index -> Any? in
                            guard index >= list.count else { return list[index] }
                            var again = list[index % list.count] as? [String: Any]
                            again?["seriesId"] = 900_000 + index
                            return again
                        }
                    }
                    if key == "active", count == 0 { content[key] = NSNull() }
                }
                blocks[block] = content
            }
            answer[side] = blocks
        }
        return String(decoding: try JSONSerialization.data(withJSONObject: answer), as: UTF8.self)
    }
}
