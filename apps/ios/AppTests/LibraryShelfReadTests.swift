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
        private static let shelfPath = "/api/app/u/alex/library"

        // MARK: - Find

        /// Whatever is typed, spaces included, is read once: the server's
        /// trimmed words coming back start no read of their own.
        @Test(arguments: ["Severance", "the ", " sev", "the  bear "])
        func whatIsTypedIsReadOnce(_ text: String) async throws {
            let find = try await FindPage()
            defer { find.window.isHidden = true }
            let trimmed = text.trimmingCharacters(in: .whitespaces)
            find.answers(finding: trimmed)
            for letter in text { find.field.insertText(String(letter)) }

            #expect(await SnapshotWindow.frames(until: { find.session.library?.q == trimmed }, limit: 300), "“\(text)” was never read")
            try await Task.sleep(for: .milliseconds(600))
            #expect(find.reads == 1, "“\(text)” was read \(find.reads) times")
        }

        /// A letter typed while an older read is out is still read, once.
        @Test func aLetterTypedBeforeAnAnswerIsStillRead() async throws {
            let gate = DemoGate([Self.shelfPath])
            let find = try await FindPage(gate: gate)
            defer { find.window.isHidden = true }
            await gate.close()
            find.answers(finding: "se")
            find.field.insertText("s")
            find.field.insertText("e")
            #expect(await SnapshotWindow.frames(until: { find.reads == 1 }, limit: 300))
            find.field.insertText("v")
            find.answers(finding: "sev")

            await gate.open()
            #expect(await SnapshotWindow.frames(until: { find.session.library?.q == "sev" }, limit: 300), "the last letter was never read")
            try await Task.sleep(for: .milliseconds(600))
            #expect(find.reads == 2, "read \(find.reads) times")
            #expect(find.field.text == "sev")
        }

        /// Clearing the field reads the whole shelf at once, not after the
        /// pause typing gets, and once.
        @Test func clearingReadsAtOnceAndOnce() async throws {
            let find = try await FindPage()
            defer { find.window.isHidden = true }
            find.answers(finding: "sev")
            find.field.insertText("sev")
            #expect(await SnapshotWindow.frames(until: { find.session.library?.q == "sev" }, limit: 300))
            find.answers(finding: "")
            let before = find.reads

            let clear = try #require(AccessibilityTree.element(labelled: "Clear search", in: find.window))
            #expect(clear.accessibilityActivate())
            await SnapshotWindow.frames(6)
            #expect(find.reads == before + 1, "the clear waited")
            try await Task.sleep(for: .milliseconds(600))
            #expect(find.reads == before + 1, "the clear read \(find.reads - before) times")
        }

        /// Reset, with something found, is one read too.
        @Test func resetReadsOnce() async throws {
            let find = try await FindPage()
            defer { find.window.isHidden = true }
            find.answers(finding: "sev")
            find.field.insertText("sev")
            #expect(await SnapshotWindow.frames(until: { find.session.library?.q == "sev" }, limit: 300))
            find.answers(finding: "")
            let before = find.reads

            await find.session.resetLibraryFilters(model: find.model)
            try await Task.sleep(for: .milliseconds(600))
            #expect(find.reads == before + 1, "Reset read \(find.reads - before) times")
            #expect((find.field.text ?? "").isEmpty)
        }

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

        // MARK: - Hosting

        /// Watching with its Filter's body under it, on one session, so a
        /// test types into the real field.
        @MainActor
        private struct FindPage {
            let window: UIWindow
            let session: ProfileSession
            let model: AppModel
            let field: UITextField
            private let log = RequestLog()
            private let book = DemoBook()
            private let opened: Int

            /// The shelf's reads since the page was drawn.
            var reads: Int { log.all.filter { $0 == LibraryShelfReadTests.shelfPath }.count - opened }

            init(gate: DemoGate? = nil) async throws {
                AccessibilityTree.enable()
                await gate?.open()
                book[LibraryShelfReadTests.shelfPath] = DemoProfileData.libraryOwner
                let model = AppModel(services: DemoServices.services(.signedIn, log: log, gates: gate.map { [$0] } ?? [], book: book))
                await model.refresh()
                let session = ProfileSession(username: "alex", region: "GB")
                let view = VStack(spacing: 0) {
                    NavigationStack { LibraryListPage(destination: .watching, session: session) }
                    LibraryListFilterSheet(session: session, asSheet: false) {}
                        .frame(height: 300)
                }
                .profilePresenter(ProfilePresenter(session: session))
                .environment(model)
                let shown = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
                window = shown
                var found: UITextField?
                await SnapshotWindow.frames(until: {
                    found = Self.field(in: shown)
                    return found != nil && session.library != nil
                }, limit: 400)
                field = try #require(found, "no Find field")
                await SnapshotWindow.frames(10)
                self.session = session
                self.model = model
                opened = log.all.filter { $0 == LibraryShelfReadTests.shelfPath }.count
            }

            /// From here the shelf answers as found by `q`.
            func answers(finding q: String) {
                book[LibraryShelfReadTests.shelfPath] = DemoProfileData.libraryOwner.replacing(#""q": """#, with: #""q": "\#(q)""#)
            }

            private static func field(in view: UIView) -> UITextField? {
                if let field = view as? UITextField { return field }
                return view.subviews.lazy.compactMap(field).first
            }
        }
    }
}
