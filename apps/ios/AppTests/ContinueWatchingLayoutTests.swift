import Core
import Foundation
import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// Continue watching: beside each other (open wide) the Up next card and
    /// the In progress lane start on one line, the lane only as tall as its
    /// rows (owner, 12 Dec: never stretched to the card); its badge counts
    /// the series after the Up next one, whatever rows the pose draws; and
    /// the title
    /// row's sync note, from `md` only (`SYNC_NOTE_BOX`: `hidden md:…`), so
    /// open wide only, alone in the slot when nothing is in progress.
    @MainActor
    @Suite struct ContinueWatchingLayoutTests {
        // MARK: - The lane

        /// 1 row (two series), 2 rows, and 4 in progress (the lane's cap of
        /// three rows), each with a long title too: the lane starts with the
        /// card and is its rows' height, loaded and as a ghost.
        @Test(arguments: [2, 3, 5])
        func theLaneBesideTheCardIsItsRowsHeight(_ series: Int) async throws {
            for (longTitle, synced) in [(false, false), (true, false), (false, true)] {
                let plain = try Self.data(series: series, longTitle: longTitle)
                let data = synced ? Self.synced(plain) : plain
                for (kind, view) in [("loaded", AnyView(Self.section(data))), ("ghost", AnyView(Self.section(ContinueWatchingGhost(data: data))))] {
                    let label = "\(series) series, long title \(longTitle), synced \(synced), \(kind)"
                    let frames = try await FrameParity.frames(of: view, in: SnapshotWindow.wide)
                    let card = try #require(frames["continue-card"], "\(label): no card")
                    let lane = try #require(frames["continue-lane"], "\(label): no lane")
                    let rows = data.laneRows(wide: true).count
                    #expect(abs(card.minY - lane.minY) <= 0.5, "\(label): the lane starts \(lane.minY - card.minY) below the card")
                    if rows >= 3 {
                        #expect(abs(lane.height - card.height) <= 1.0, "\(label): 3-row lane \(lane.height) should equal card height \(card.height)")
                    } else {
                        // A row is 101 tall open wide; the head and the padding under 100.
                        #expect(lane.height <= CGFloat(rows) * 101 + 100, "\(label): the lane is \(lane.height) tall for \(rows) rows")
                        #expect(lane.height < card.height - 40, "\(label): the lane \(lane.height) stretched to the card's \(card.height)")
                    }
                }
            }
        }

        /// The badge counts every series after the Up next one (the App
        /// API's `laneCount`, `ContinueLaneCountTests`), however few rows the
        /// pose has room for (owner, 12 Dec: "In progress 3" over one row,
        /// three in progress): never fewer than the rows drawn.
        @Test func theLanesBadgeCountsTheSeriesAfterUpNext() throws {
            let full = try #require(HomeMe.placeholderFull.continueWatching)
            #expect(full.laneCount == full.count - 1, "the placeholder's badge \(full.laneCount) for \(full.count)")
            for series in 1...full.items.count {
                for total in [series, series + 4] {
                    var data = full
                    data.items = Array(full.items.prefix(series))
                    data.count = total
                    // as the server sends it (`laneCount` on the web)
                    data.laneCount = total - 1
                    #expect(data.laneRows(wide: false).count == min(series - 1, 1), "\(series) sent: \(data.laneRows(wide: false).count) rows held tall or closed")
                    #expect(data.laneRows(wide: true).count == min(series - 1, 3), "\(series) sent: \(data.laneRows(wide: true).count) rows open wide")
                    #expect(data.laneRows(wide: true).count <= data.laneCount)
                }
            }
        }

        /// A row's sync line takes the episode line's place, so a lane with
        /// one is as tall as one without where it isn't stretched.
        @Test func aSyncedRowKeepsTheLanesHeight() async throws {
            let plain = try Self.data(series: 5, longTitle: false)
            let without = try await FrameParity.frames(of: Self.section(plain), in: SnapshotWindow.closed)
            let with = try await FrameParity.frames(of: Self.section(Self.synced(plain)), in: SnapshotWindow.closed)
            let a = try #require(without["continue-lane"])
            let b = try #require(with["continue-lane"])
            #expect(abs(a.height - b.height) <= 0.5, "lane \(a.height) without the line, \(b.height) with it")
        }

        // MARK: - Your profile

        /// Your profile sits on the title's line or isn't drawn, in every
        /// pose and text size, loaded and as a ghost: never on a row of its
        /// own, never under the section (owner, 12 Dec: a pill at the foot,
        /// held tall).
        @Test(arguments: [DynamicTypeSize.medium, .xxLarge, .accessibility2, .accessibility5])
        func yourProfileIsOnTheTitlesLineOrAbsent(_ typeSize: DynamicTypeSize) async throws {
            let data = try Self.data(series: 3, longTitle: false)
            for pose in SnapshotWindow.all {
                for (kind, view) in [("loaded", AnyView(Self.section(data))), ("ghost", AnyView(Self.section(ContinueWatchingGhost(data: data))))] {
                    let label = "\(pose.name) \(typeSize) \(kind)"
                    let (frames, mounted) = try await Self.drawn(view.dynamicTypeSize(typeSize), in: pose)
                    let head = try #require(frames["continue-head"], "\(label): no title row")
                    let card = try #require(frames["continue-card"], "\(label): no card")
                    // A frame outlives its view: the line `ViewThatFits`
                    // dropped left one behind.
                    guard (mounted["continue-profile"] ?? 0) > 0, let profile = frames["continue-profile"] else { continue }
                    #expect(profile.minY >= head.minY - 0.5 && profile.maxY <= head.maxY + 0.5, "\(label): Your profile at \(profile), the title's row \(head)")
                    #expect(profile.maxY <= card.minY, "\(label): Your profile below the card's top")
                    #expect(profile.maxX <= head.maxX + 0.5, "\(label): Your profile runs past the row")
                }
            }
            if typeSize == .medium {
                let (frames, mounted) = try await Self.drawn(Self.section(data), in: SnapshotWindow.tall)
                #expect(frames["continue-profile"] != nil && (mounted["continue-profile"] ?? 0) > 0, "held tall at the default size the line has room for Your profile")
            }
        }

        /// The frames once still, and which recorders are on screen then.
        private static func drawn(_ view: some View, in pose: SnapshotWindow.Pose) async throws -> ([String: CGRect], [String: Int]) {
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(view, in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { !SnapshotFrames.frames.isEmpty }, limit: 300)
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames }, quiet: 30, limit: 600)
            return (SnapshotFrames.frames, SnapshotFrames.mounted)
        }

        /// Open wide, a row's synced line that won't fit beside the badge
        /// draws the service alone, never a cut-off day ("Prime Video, M…",
        /// 16 Dec); one that fits keeps its day.
        @Test(arguments: [("Prime Video", 3, "lane-sync-full"), ("BBC iPlayer", 1, "lane-sync-short")])
        func aRowsSyncedLineDropsItsDayRatherThanCutOff(_ service: String, _ daysAgo: Double, _ drawn: String) async throws {
            var data = try Self.data(series: 3, longTitle: false)
            for index in data.items.indices.dropFirst() {
                data.items[index].lastWatchedAt = Self.daysAgo(daysAgo)
                data.items[index].lastWatchedService = service
            }
            let line = try #require(data.items[1].recentSyncLine(now: Self.today))
            #expect(line == (daysAgo == 1 ? "\(service), last night" : "\(service), Sun"))
            let (_, mounted) = try await Self.drawn(Self.section(data), in: SnapshotWindow.wide)
            let other = drawn == "lane-sync-short" ? "lane-sync-full" : "lane-sync-short"
            #expect((mounted[drawn] ?? 0) > 0, "\(line): \(drawn) isn't drawn")
            #expect((mounted[other] ?? 0) == 0, "\(line): \(other) is drawn too")
        }

        // MARK: - The sync note

        /// Open wide in the title row, on its line: the row keeps its height.
        /// Closed and held tall (the web's phone, below `md`) there is none.
        @Test(arguments: ["closed", "tall", "wide"])
        func theSyncNoteIsInTheTitleRowOpenWideOnly(_ poseName: String) async throws {
            let pose = try #require([SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide].first { $0.name == poseName })
            let data = try Self.data(series: 3, longTitle: false)
            let with = try await FrameParity.frames(of: Self.section(data, note: Self.note), in: pose)
            let without = try await FrameParity.frames(of: Self.section(data), in: pose)
            let head = try #require(with["continue-head"])
            let bare = try #require(without["continue-head"])

            #expect(abs(head.height - bare.height) <= 0.5, "\(poseName): the note made the row \(head.height - bare.height) taller")
            #expect(abs((with["continue-card"]?.minY ?? 0) - (without["continue-card"]?.minY ?? 0)) <= 0.5)
            if pose.name == "wide" {
                let note = try #require(with["continue-sync"], "wide: no note")
                #expect(note.midY >= head.minY && note.midY <= head.maxY, "the note sits on the title's line")
                #expect(note.maxX <= (with["continue-profile"]?.minX ?? .infinity), "the note sits before Your profile")
            } else {
                #expect(with["continue-sync"] == nil, "\(poseName): the phone has no note")
            }
        }

        /// A note long enough to overrun the row ends in an ellipsis: it
        /// never pushes Your profile off or drops under the title.
        @Test func aLongNoteTruncatesInsteadOfWrapping() async throws {
            var long = Self.note
            long.parts = [
                .init(kind: .night, text: "", at: Self.daysAgo(0.5)),
                .init(kind: .sep, text: " · "),
                .init(kind: .strong, text: "12 episodes"),
                .init(kind: .text, text: " from Netflix, Prime Video, BBC iPlayer, Disney+, HBO Max and Apple TV+"),
                .init(kind: .sep, text: " · "),
                .init(kind: .strong, text: "1,234 to review"),
            ]
            let data = try Self.data(series: 3, longTitle: false)
            let with = try await FrameParity.frames(of: Self.section(data, note: long), in: SnapshotWindow.wide)
            let without = try await FrameParity.frames(of: Self.section(data), in: SnapshotWindow.wide)
            let note = try #require(with["continue-sync"])
            let profile = try #require(with["continue-profile"])

            #expect(abs((with["continue-head"]?.height ?? 0) - (without["continue-head"]?.height ?? 0)) <= 0.5)
            #expect(note.maxX <= profile.minX)
            // Your profile ends the row, note or none.
            let head = try #require(without["continue-head"])
            #expect(abs(profile.maxX - head.maxX) <= 0.5, "Your profile ends at \(profile.maxX), the row at \(head.maxX)")
            #expect(profile == without["continue-profile"], "Your profile moved: \(profile) vs \(String(describing: without["continue-profile"]))")
        }

        /// Nothing in progress: nothing at all, the note with it (its place
        /// is the row's head, never alone).
        @Test(arguments: ["closed", "wide"])
        func withNothingInProgressTheNoteGoesToo(_ poseName: String) async throws {
            let pose = try #require([SnapshotWindow.closed, SnapshotWindow.wide].first { $0.name == poseName })
            let frames = try await FrameParity.frames(
                of: Self.page(ContinueWatchingSection(continueWatching: nil, syncNote: Self.note)),
                in: pose
            )
            #expect(frames["continue-sync"] == nil)
            #expect(frames["continue-card"] == nil)
        }

        // MARK: - Helpers

        /// The note the server sends for last night's one BBC iPlayer episode.
        static let note = HomeMe.SyncNote(
            tone: .calm,
            parts: [
                .init(kind: .night, text: "", at: daysAgo(0.5)),
                .init(kind: .sep, text: " · "),
                .init(kind: .strong, text: "1 episode"),
                .init(kind: .text, text: " from BBC iPlayer"),
            ],
            destination: .history(from: .bbcSync)
        )

        /// Synced watches: the card's pill and one row's line (row 3 of the
        /// lane shows it in place of the episode).
        static func synced(_ data: HomeMe.ContinueWatching) -> HomeMe.ContinueWatching {
            var data = data
            for (index, days) in [(0, 1.0), (1, 3.0)] where index < data.items.count {
                data.items[index].lastWatchedAt = daysAgo(days)
                data.items[index].lastWatchedCode = "S01E03"
                data.items[index].lastWatchedService = "BBC iPlayer"
            }
            return data
        }

        private static func data(series: Int, longTitle: Bool) throws -> HomeMe.ContinueWatching {
            var data = try #require(HomeMe.placeholderFull.continueWatching)
            data.items = Array(data.items.prefix(series))
            data.count = series
            if longTitle {
                data.items[0].title = "The Extraordinarily Long-Running Adventures of a Series With a Name This Long"
                data.items[0].logo = ""
                data.items[0].episodeTitle = "An Episode Whose Title Also Runs On Well Past the Bar's Width"
                data.items[1].title = "A Lane Row Whose Series Has a Title Long Enough to Truncate"
            }
            return data
        }

        private static func section(_ data: HomeMe.ContinueWatching, note: HomeMe.SyncNote? = nil) -> some View {
            page(ContinueWatchingSection(continueWatching: data, syncNote: note))
        }

        private static func section(_ ghost: ContinueWatchingGhost) -> some View {
            page(ghost)
        }

        private static func page(_ view: some View) -> some View {
            NavigationStack {
                VStack(spacing: 0) {
                    view
                    Spacer(minLength: 0)
                }
            }
            .environment(DemoServices.model(.signedIn))
            .environment(\.today, today)
        }

        /// The day the rows' synced lines are worded on: Wed, Nov 11, 2026,
        /// noon UTC, so three days back is "Sun" and one is "last night".
        static let today = Date(timeIntervalSince1970: 1_794_398_400)

        /// A synced watch `days` before `today`, as the answer's epoch ms.
        private static func daysAgo(_ days: Double) -> Double {
            (today.timeIntervalSince1970 - days * 86_400) * 1000
        }
    }
}
