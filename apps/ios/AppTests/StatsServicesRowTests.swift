import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Stats' services open wide: the status says whose services it isn't
    /// in, so it's as long as the username, up to the 30 letters one can
    /// have. It never runs over the count (seen on the web first, 27 Dec),
    /// and the bars share one start and one end.
    @MainActor
    struct StatsServicesRowTests {
        @Test(arguments: ["lena", "charlottevanderberg", "thirty-letters-is-the-most-one"], [ProfileStatsView.wideColumn, 821])
        func aLongUsernameLeavesTheCountAlone(_ username: String, _ column: CGFloat) async throws {
            let stats = DemoProfileData.statsCurrent.replacingOccurrences(of: "In your services", with: "Not in \(username)’s services")
            let services = try #require(try JSONDecoder().decode(ProfileStats.self, from: Data(stats.utf8)).services)
            #expect(services.used.contains { $0.statusLong.contains(username) }, "no status names the member")
            let root = ProfileStatsServicesSection(services: services)
                .frame(width: column)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "services-\(username.count)-\(Int(column))")

            var bars: Set<Int> = []
            for service in services.used {
                let count = try #require(SnapshotFrames.frames["services-count-\(service.id)"])
                let status = try #require(SnapshotFrames.frames["services-status-\(service.id)"])
                let bar = try #require(SnapshotFrames.frames["chart-services-\(service.id)"])
                #expect(status.minX >= count.maxX, "\(service.name): the status starts \(count.maxX - status.minX) pt inside the count")
                #expect(bar.minX + 100 < count.minX, "\(service.name): \(count.minX - bar.minX) pt left for its bar")
                bars.insert(Int(bar.minX.rounded()))
                bars.insert(Int(count.maxX.rounded()))
            }
            #expect(bars.count == 2, "the bars and counts stand at \(bars.sorted())")
            let ends = Set(services.used.compactMap { SnapshotFrames.frames["services-status-\($0.id)"]?.maxX.rounded() })
            #expect(ends.count == 1, "the statuses end at \(ends.sorted())")
            let card = (window.bounds.width - SnapshotWindow.wide.bar + column) / 2
            #expect(ends.allSatisfy { $0 <= card - 18 }, "the statuses end at \(ends.sorted()), the card at \(card)")
        }
    }
}
