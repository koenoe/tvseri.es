import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// What a shelf asks the server for: one read for each thing the reader
    /// does, and always the one they asked for last.
    @MainActor
    struct LibraryShelfReadTests {
        // MARK: - Opening on a shelf

        /// A Library opened straight on a shelf reads that shelf and no
        /// other: a second read (Watching's, for the menu's counts) could
        /// win and leave the page on its ghosts.
        @Test(arguments: ["alex", "mara"])
        func openingOnAShelfReadsThatShelfAlone(_ username: String) async throws {
            for destination in LibraryDestination.menu {
                guard let shelf = destination.shelf else { continue }
                let log = RequestLog()
                let model = AppModel(services: DemoServices.services(.signedIn, log: log))
                await model.refresh()
                let session = ProfileSession(username: username, region: "GB")
                let view = MemberLibrary(session: session, navigation: LibraryNavigation(selection: destination))
                    .environment(model)
                    // The app's one clock: without it `today` moves on every
                    // pass, and a page reads again on a new day.
                    .environment(\.today, .now)
                let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { session.library?.shelf == shelf }, limit: 300), "\(username): \(shelf) never came")
                try await Task.sleep(for: .milliseconds(200))
                let reads = log.all.filter { $0 == "/api/app/u/\(username)/library" }.count
                #expect(reads == 1, "\(username) \(shelf): \(reads) reads")
                #expect(session.library?.shelf == shelf, "\(username): \(shelf) gave way to \(String(describing: session.library?.shelf))")
            }
        }

        // MARK: - After a bulk write

        /// A bulk write reads Overview again, once, whichever page shows.
        @Test func aBulkWriteReadsOverviewOnce() async throws {
            for destination in [LibraryDestination.overview, .watching] {
                let log = RequestLog()
                let model = AppModel(services: DemoServices.services(.signedIn, log: log))
                await model.refresh()
                let session = ProfileSession(username: "alex", region: "GB")
                let view = MemberLibrary(session: session, navigation: LibraryNavigation(selection: destination)).environment(model)
                let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { session.overview != nil && session.library != nil }, limit: 400))
                await SnapshotWindow.frames(20)
                let overview = "/api/app/u/alex/overview"
                let before = log.all.filter { $0 == overview }.count

                _ = await session.runBulk(.stop, seriesIds: [95396], model: model)
                try await Task.sleep(for: .milliseconds(300))
                let after = log.all.filter { $0 == overview }.count
                #expect(after == before + 1, "\(destination): \(after - before) reads")
            }
        }
    }
}
