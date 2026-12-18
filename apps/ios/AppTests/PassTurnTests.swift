import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Duo folded, unfolded and turned with a pass open: its page goes on
    /// where it was, what it read still there (1.0 (76), 18 Dec: each form
    /// read everything again, its ghosts first), and Sync now clear of the
    /// side bar, where the clock is.
    @MainActor
    struct PassTurnTests {
        @Test(arguments: [0.0, 200], [0, 900])
        func anOpenPassComesThroughEveryTurn(_ scrolled: Double, _ latency: Int) async throws {
            let watchdog = LayoutWatchdog("a turn scrolled \(scrolled), \(latency) ms", limit: 25)
            defer { watchdog.stop() }
            let (page, detail) = try Self.likeAMembers()
            var answers = ["/api/app/me/connections": page]
            let order = try JSONDecoder().decode(ConnectedApps.self, from: Data(page.utf8)).wallet.order
            for id in order where id != "plex" { answers["/api/app/me/connections/\(id)"] = detail }
            let id = order[1]
            let model = DemoServices.model(.signedIn, latency: .milliseconds(latency), answers: answers)
            await model.refresh()
            let overlays = OverlayPresenter<ShellSheet>()
            let place = SettingsPlace()
            place.navigation.open(.connectedApps)
            let window = try SnapshotWindow.show(
                ShellView(initialTab: .library, overlays: overlays, settings: place).environment(model),
                in: SnapshotWindow.Pose(name: "closed", size: SnapshotWindow.closed.size, bar: 0),
                systemInsets: .zero
            )
            defer { window.isHidden = true }
            overlays.open(.settings)
            await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-\(id)"] != nil }, limit: 400)
            _ = await SnapshotWindow.settle()
            try #require(PassFlightDriver.latest).turn(to: id)
            await SnapshotWindow.frames(latency == 0 ? 120 : 200)
            let data = place.data
            #expect(data.connectionDetails[id] != nil, "its detail never came")
            var from = SnapshotWindow.closed
            for (turn, to) in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.wide, SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.closed, SnapshotWindow.wide].enumerated() {
                let name = "\(turn) \(from.name) to \(to.name)"
                if scrolled > 0, let scroll = SnapshotWindow.primaryScroll(in: window) {
                    scroll.setContentOffset(CGPoint(x: 0, y: min(scrolled, scroll.contentSize.height - scroll.bounds.height)), animated: false)
                    await SnapshotWindow.frames(4)
                }
                window.frame.size = to.size
                await SnapshotWindow.frames(2)
                #expect(place.data === data && data.connectionDetails[id] != nil, "\(name): read again")
                #expect(AccessibilityTree.first(in: window) { $0.contains("Teenage Kix") } != nil, "\(name): its ghosts first")
                #expect(await SnapshotWindow.settle(), "\(name) never came to rest")
                await SnapshotWindow.frames(90)
                let flight = try #require(PassFlightDriver.latest)
                #expect(flight.settled == id, "\(name): \(flight.settled ?? "none") is open")
                if to.name == "wide" {
                    let sync = try #require(SnapshotFrames.frames["pass-bar-sync"])
                    #expect(sync.maxX <= to.size.width - 84, "\(name): Sync now at \(sync), under the clock")
                }
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "t2-\(Int(scrolled))-\(latency)-\(turn)-\(to.name).png"))
                }
                from = to
            }
        }

        /// Six passes, each with a Sync block and four episodes on four
        /// days: one the pass shows, three under it and no Show more, where
        /// the ghosts have one
        private static func likeAMembers() throws -> (page: String, detail: String) {
            let day = 86_400_000.0
            let now = (Date.now.timeIntervalSince1970 - 3600) * 1000
            let times = [now - 3 * day, now - 4 * day, now - 5 * day, now - 12 * day]
            func at(_ time: Double) -> [String: Any] { ["at": Int64(time), "prefix": "", "style": "day-first"] }
            var page = try PassFramesTests.json("connections/syncing.json")
            var whole = try #require(JSONSerialization.jsonObject(with: Data(PassOpenTests.ten(6).utf8)) as? [String: Any])
            let run = try #require((page["cards"] as? [[String: Any]])?.compactMap { $0["sync"] as? [String: Any] }.first)
            whole["plex"] = try PassFramesTests.json("connections/plex-receiving.json")["plex"]
            let linked = (whole["cards"] as? [[String: Any]] ?? []).compactMap { $0["id"] as? String }
            whole["wallet"] = ["front": NSNull(), "order": linked + ["plex"]]
            page = [:]
            whole["cards"] = (whole["cards"] as? [[String: Any]])?.map { card in
                var card = card
                var sync = run
                sync["running"] = NSNull()
                sync["since"] = NSNull()
                sync["lead"] = NSNull()
                card["sync"] = sync
                if var last = card["lastWatched"] as? [String: Any] {
                    last["at"] = at(times[0])
                    card["lastWatched"] = last
                }
                if var week = card["week"] as? [String: Any] {
                    week["marks"] = times.prefix(3).map { Int64($0) }
                    card["week"] = week
                }
                return card
            }
            var detail = try PassFramesTests.json("connection-detail/live.json")
            var activity = try #require(detail["activity"] as? [String: Any])
            let mark = try #require((activity["marks"] as? [[String: Any]])?.first)
            activity["marks"] = times.enumerated().map { index, time in
                var mark = mark
                mark["at"] = at(time)
                mark["key"] = "mark-\(index)"
                mark["episodeTitle"] = ["Every One of You", "Teenage Kix", "Fifteen Inches of Sheer Dynamite", "INTO THE LABYRINTH"][index]
                return mark
            }
            detail["activity"] = activity
            return (try PassFramesTests.text(whole), try PassFramesTests.text(detail))
        }
    }
}
