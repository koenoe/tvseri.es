import Core
import Foundation
import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// Continue watching as the web lays it out (`continueLayout.ts`): beside
    /// each other (open wide) the Up next card and the In progress lane are
    /// one height, the taller of the two (`lg:items-stretch`), the lane's
    /// rows sharing it (`LANE_BODY`, `LANE_ROW`: `flex-1`); and the title
    /// row's sync note, from `md` only (`SYNC_NOTE_BOX`: `hidden md:…`), so
    /// open wide only, alone in the slot when nothing is in progress.
    @MainActor
    @Suite struct ContinueWatchingLayoutTests {
        // MARK: - One height

        /// 1 row (two series), 2 rows, and 4 in progress (the lane's cap of
        /// three rows), each with a long title too.
        @Test(arguments: [2, 3, 5])
        func theCardAndTheLaneAreOneHeightOpenWide(_ series: Int) async throws {
            for (longTitle, synced) in [(false, false), (true, false), (false, true)] {
                let plain = try Self.data(series: series, longTitle: longTitle)
                let data = synced ? Self.synced(plain) : plain
                let frames = try await FrameParity.frames(of: Self.section(data), in: SnapshotWindow.wide)
                let card = try #require(frames["continue-card"], "\(series) series: no card")
                let lane = try #require(frames["continue-lane"], "\(series) series: no lane")

                #expect(abs(card.height - lane.height) <= 0.5, "\(series) series, long title \(longTitle): card \(card.height) vs lane \(lane.height)")
                #expect(abs(card.minY - lane.minY) <= 0.5, "\(series) series: the lane starts \(lane.minY - card.minY) below the card")
                #expect(card.height >= 420 - 0.5, "the card's own 420 floor: \(card.height)")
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

        /// Its ghost too: the panel the loaded lane lands in is the card's
        /// height, not its rows'.
        @Test(arguments: [2, 5])
        func theGhostsCardAndLaneAreOneHeightOpenWide(_ series: Int) async throws {
            let data = try Self.data(series: series, longTitle: false)
            let frames = try await FrameParity.frames(of: Self.section(ContinueWatchingGhost(data: data)), in: SnapshotWindow.wide)
            let card = try #require(frames["continue-card"])
            let lane = try #require(frames["continue-lane"])
            #expect(abs(card.height - lane.height) <= 0.5, "\(series) series: card \(card.height) vs lane \(lane.height)")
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
                .init(kind: .text, text: "Last night"),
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

        /// Nothing in progress: the note alone in the slot, open wide only.
        @Test(arguments: ["closed", "wide"])
        func withNothingInProgressTheNoteStandsAlone(_ poseName: String) async throws {
            let pose = try #require([SnapshotWindow.closed, SnapshotWindow.wide].first { $0.name == poseName })
            let frames = try await FrameParity.frames(
                of: Self.page(ContinueWatchingSection(getStarted: nil, continueWatching: nil, syncNote: Self.note)),
                in: pose
            )
            if pose.name == "wide" {
                #expect(frames["continue-sync"] != nil)
                #expect(frames["continue-card"] == nil)
            } else {
                #expect(frames["continue-sync"] == nil)
            }
        }

        // MARK: - Helpers

        /// The note the server sends for last night's one BBC iPlayer episode.
        static let note = HomeMe.SyncNote(
            tone: .calm,
            parts: [
                .init(kind: .text, text: "Last night"),
                .init(kind: .sep, text: " · "),
                .init(kind: .strong, text: "1 episode"),
                .init(kind: .text, text: " from BBC iPlayer"),
            ],
            destination: .history(from: .bbcSync)
        )

        /// The server's last watched words: the card's pill and one row's
        /// sync line (row 3 of the lane shows it in place of the episode).
        static func synced(_ data: HomeMe.ContinueWatching) -> HomeMe.ContinueWatching {
            var data = data
            data.items[0].lastWatchedLabel = "S01E03 · BBC iPlayer, last night"
            if data.items.count > 1 {
                data.items[1].recentSyncLabel = "S02E05 · BBC iPlayer, Mon"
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
            page(ContinueWatchingSection(getStarted: nil, continueWatching: data, syncNote: note))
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
        }
    }
}
