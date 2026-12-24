import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A shelf's actions (audit 10 Dec, items 4, 5 and 7): Filter, Select and
    /// Done as plain toolbar items, each a glyph and a title so the Duo can
    /// take them into its vertical bar, mounted from the first frame and the
    /// same in every pose; the bulk bar pinned at the page's foot, without
    /// a Cancel that repeats Done.
    @MainActor
    struct LibraryShelfActionsTests {
        // MARK: - The toolbar, one item per role

        @Test func whileLoadingFilterAndSelectAreThereButDisabled() {
            let bar = LibraryShelfToolbar(isLoading: true, isSelecting: false, isOwner: true, canSelect: false)
            #expect(bar.entries == [
                .init(item: .filter, role: .trailing, priority: .high, isEnabled: false, isHidden: false),
                .init(item: .select, role: .trailing, priority: .high, isEnabled: false, isHidden: false),
                .init(item: .done, role: .confirmation, priority: .high, isEnabled: true, isHidden: true),
            ])
        }

        @Test func loadedSelectIsAPlainItemAndDoneWaitsHidden() {
            let bar = LibraryShelfToolbar(isLoading: false, isSelecting: false, isOwner: true, canSelect: true)
            #expect(bar.entries.map(\.item) == [.filter, .select, .done])
            #expect(bar.entries.map(\.isEnabled) == [true, true, true])
            #expect(bar.entries.map(\.isHidden) == [false, false, true])
        }

        @Test func selectModeSwapsSelectForItsOwnDone() {
            let bar = LibraryShelfToolbar(isLoading: false, isSelecting: true, isOwner: true, canSelect: true)
            #expect(bar.entries.map(\.isHidden) == [false, true, false])
            #expect(bar.entries.first { $0.item == .done }?.role == .confirmation)
        }

        /// An owner's empty shelf keeps Select in its place, disabled; only a
        /// shelf that is never the viewer's to change has none.
        @Test func anEmptyShelfDisablesSelectAndAVisitorHasNone() {
            let empty = LibraryShelfToolbar(isLoading: false, isSelecting: false, isOwner: true, canSelect: false)
            let select = empty.entries.first { $0.item == .select }
            #expect(select?.isEnabled == false)
            #expect(select?.isHidden == false)
            let visitor = LibraryShelfToolbar(isLoading: false, isSelecting: false, isOwner: false, canSelect: false)
            #expect(visitor.entries.first { $0.item == .select }?.isHidden == true)
        }

        /// A member's shelf has no Select from its first frame: the Library
        /// knows whose it is before the answer, so it never shows and goes.
        @Test func aMembersShelfHasNoSelectWhileLoading() {
            let loading = LibraryShelfToolbar(isLoading: true, isSelecting: false, isOwner: false, canSelect: false)
            #expect(loading.entries.first { $0.item == .select }?.isHidden == true)
            #expect(loading.entries.first { $0.item == .filter }?.isHidden == false)
        }

        /// The shelf's bar drawn in each pose, on a slow answer: Filter and
        /// Select are in the toolbar from the first frames, disabled, and
        /// turn on in place when the shelf lands; there's no ⋯ any more.
        @Test func theShelfsItemsAreThereFromTheFirstFrameInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                // Long enough that a loaded simulator still draws the first
                // frames before the answer (700 ms flaked open wide under load).
                let model = DemoServices.model(.signedIn, latency: .seconds(3))
                await model.refresh()
                let session = ProfileSession(username: "alex", region: "GB")
                let window = try SnapshotWindow.show(page(session: session, model: model, pose: pose), in: pose)
                defer { window.isHidden = true }

                await SnapshotWindow.frames(6)
                #expect(session.library == nil, "\(pose.name): the answer came too soon to see the first frames")
                #expect(ToolbarItems.enabled("Filter", in: window) == false, "\(pose.name): Filter while loading; bar: \(ToolbarItems.describe(window))")
                #expect(ToolbarItems.enabled("Select", in: window) == false, "\(pose.name): Select while loading")
                #expect(ToolbarItems.enabled("More", in: window) == nil, "\(pose.name): no ⋯")

                #expect(await SnapshotWindow.frames(until: { session.library != nil }, limit: 1200))
                await SnapshotWindow.frames(4)
                #expect(ToolbarItems.enabled("Filter", in: window) == true, "\(pose.name): Filter loaded; bar: \(ToolbarItems.describe(window))")
                #expect(ToolbarItems.enabled("Select", in: window) == true, "\(pose.name): Select loaded")
                #expect(ToolbarItems.enabled("Done", in: window) == nil, "\(pose.name): Done before select mode")
            }
        }

        // MARK: - The bulk bar

        /// A removal asks first (LB28); a stop asks through Kit's Stop
        /// watching confirm ("Stop 3 series?", KT2); an add or a resume goes
        /// straight through.
        @Test func onlyDestructiveBulkWritesAskFirst() {
            #expect(StopWatchingRequest.several([1, 2, 3]).question == "Stop 3 series?")
            #expect(ProfileLibraryBulkBar.removeConfirmTitle(.watchlistRemove, count: 2) == "Remove 2 from your watchlist?")
            #expect(ProfileLibraryBulkBar.removeConfirmTitle(.favouritesRemove, count: 1) == "Remove 1 from your favourites?")
            for kind: ProfileLibrary.BulkActionKind in [.stop, .favouritesAdd, .resume, .unstop, .watchlistAdd, .unknown] {
                #expect(ProfileLibraryBulkBar.removeConfirmTitle(kind, count: 2) == nil)
            }
        }

        /// In select mode the bar sits at the page's foot whatever the grid's
        /// length, as the web's sticky `ActionBar`; Done is the one way out.
        @Test func theBulkBarIsPinnedToThePagesFoot() async throws {
            for pose in SnapshotWindow.all {
                SnapshotFrames.frames = [:]
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let session = ProfileSession(username: "alex", region: "GB")
                let controls = ProfileLibraryControls()
                let window = try SnapshotWindow.show(
                    page(session: session, model: model, pose: pose, controls: controls),
                    in: pose
                )
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { session.library != nil }, limit: 400))
                let first = try #require(session.library?.items.first?.id)
                controls.isSelecting = true
                _ = controls.selection.toggle(first)

                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-bulk-bar"] != nil }))
                await SnapshotWindow.frames(4)
                let bar = try #require(SnapshotFrames.frames["library-bulk-bar"])
                let height = pose.size.height
                #expect(bar.maxY <= height, "\(pose.name): the bar runs off the page (\(bar))")
                #expect(bar.maxY >= height - 96, "\(pose.name): the bar isn't at the page's foot (\(bar))")
                #expect(ToolbarItems.enabled("Done", in: window) != nil, "\(pose.name): Done in select mode; bar: \(ToolbarItems.describe(window))")
                #expect(ToolbarItems.enabled("Select", in: window) == nil, "\(pose.name): Select gives way to Done")

                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"].map({ URL(filePath: $0) }) {
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "library-watching-select-\(pose.name).png"))
                }
            }
        }

        /// A toast while selecting (an error keeps select mode) rises above
        /// the pinned bar, never over it: the toast is hosted above the page.
        @Test func aToastWhileSelectingSitsAboveThePinnedBar() async throws {
            for pose in SnapshotWindow.all {
                SnapshotFrames.frames = [:]
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let session = ProfileSession(username: "alex", region: "GB")
                let controls = ProfileLibraryControls()
                let presenter = ProfilePresenter(session: session)
                let window = try SnapshotWindow.show(
                    page(session: session, model: model, pose: pose, controls: controls, presenter: presenter),
                    in: pose
                )
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { session.library != nil }, limit: 400))
                let first = try #require(session.library?.items.first?.id)
                controls.isSelecting = true
                _ = controls.selection.toggle(first)
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-bulk-bar"] != nil }))
                presenter.toast.show(MarkingCopy.errorMessage, isError: true)
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["toast"] != nil }))
                await SnapshotWindow.frames(20)

                let bar = try #require(SnapshotFrames.frames["library-bulk-bar"])
                let toast = try #require(SnapshotFrames.frames["toast"])
                #expect(toast.maxY <= bar.minY + 0.5, "\(pose.name): the toast (\(toast)) covers the bar (\(bar))")
                try Self.keep(window, as: "library-watching-select-toast-\(pose.name)")
            }
        }

        /// Held tall the tab bar floats at the foot and reserves its room as
        /// the bottom safe area: the pinned bar, and a toast over it, stay
        /// above that room. (A test window can't draw the held-tall pill: the
        /// simulator draws tabs in its vertical bar, so the inset stands in
        /// for it; the pill itself is checked on the device.)
        @Test func heldTallTheBulkBarAndToastClearTheTabBarsRoom() async throws {
            SnapshotFrames.frames = [:]
            let pose = SnapshotWindow.tall
            let tabBarRoom: CGFloat = 83
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            let controls = ProfileLibraryControls()
            let presenter = ProfilePresenter(session: session)
            let window = try SnapshotWindow.show(
                page(session: session, model: model, pose: pose, controls: controls, presenter: presenter),
                in: pose,
                systemInsets: UIEdgeInsets(top: 0, left: 0, bottom: tabBarRoom, right: 0)
            )
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { session.library != nil }, limit: 400))
            let first = try #require(session.library?.items.first?.id)
            controls.isSelecting = true
            _ = controls.selection.toggle(first)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-bulk-bar"] != nil }))
            presenter.toast.show(MarkingCopy.errorMessage, isError: true)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["toast"] != nil }))
            await SnapshotWindow.frames(20)

            let bar = try #require(SnapshotFrames.frames["library-bulk-bar"])
            let toast = try #require(SnapshotFrames.frames["toast"])
            let room = pose.size.height - tabBarRoom
            #expect(bar.maxY <= room + 0.5, "the bar (\(bar)) runs into the tab bar's room (from \(room))")
            #expect(toast.maxY <= bar.minY + 0.5, "the toast (\(toast)) covers the bar (\(bar))")
            try Self.keep(window, as: "library-watching-select-tabroom-tall")
        }

        /// A bulk stop takes its series off the shelf and off its count, and
        /// the toast's Undo brings them back (a shelf used to keep them, with
        /// the old count, until it was pulled to refresh).
        @Test func whatABulkWriteMovedLeavesTheShelfAndUndoBringsItBack() async throws {
            AccessibilityTree.enable()
            let whole = DemoProfileData.libraryOwner
            let stopped = [95396, 87108]
            let book = DemoBook()
            book[Self.shelfPath] = whole
            book["/api/app/me/library/bulk"] = DemoProfileData.bulkResult.replacing(#""updatedCount": 1"#, with: #""updatedCount": 2"#)
            let model = DemoServices.model(.signedIn, book: book)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            let controls = ProfileLibraryControls()
            let presenter = ProfilePresenter(session: session)
            let window = try SnapshotWindow.show(
                page(session: session, model: model, pose: SnapshotWindow.closed, controls: controls, presenter: presenter),
                in: SnapshotWindow.closed
            )
            defer { window.isHidden = true }
            let says = { (words: String) in AccessibilityTree.element(labelled: words, in: window) != nil }
            #expect(await SnapshotWindow.frames(until: { says("8 series") && says("Severance") }, limit: 400), "the shelf never drew")
            controls.isSelecting = true
            for id in stopped { _ = controls.selection.toggle(id) }

            // The bar's own write and toast; its confirm is StopWatchingConfirmationTests'.
            book[Self.shelfPath] = try Self.shelf(whole, without: stopped)
            let outcome = try #require(await session.runBulk(.stop, seriesIds: stopped, model: model))
            #expect(!outcome.isError)
            controls.isSelecting = false
            presenter.toast.showBulk(outcome, session: session, model: model) { _ in }

            #expect(await SnapshotWindow.frames(until: { says("6 series") }, limit: 400), "the count is still the old one")
            #expect(!says("Severance") && !says("Chernobyl"), "the shelf still shows what was stopped")
            #expect(says("The Bear"))

            book[Self.shelfPath] = whole
            let undo = try #require(AccessibilityTree.element(labelled: "Undo", in: window), "no Undo in the toast")
            #expect(undo.accessibilityActivate())
            #expect(await SnapshotWindow.frames(until: { says("8 series") && says("Severance") }, limit: 400), "Undo didn’t bring them back")
        }

        private static let shelfPath = "/api/app/u/alex/library"

        /// The shelf's answer once `ids` have left it.
        private static func shelf(_ json: String, without ids: [Int]) throws -> String {
            var answer = try #require(JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])
            let items = try #require(answer["items"] as? [[String: Any]])
            answer["items"] = items.filter { !ids.contains($0["id"] as? Int ?? 0) }
            answer["total"] = items.count - ids.count
            return String(decoding: try JSONSerialization.data(withJSONObject: answer), as: UTF8.self)
        }

        // MARK: - Hosting

        /// Watching as the Library hosts it: pushed on a stack, open wide the
        /// split view's detail.
        @ViewBuilder
        private func page(
            session: ProfileSession,
            model: AppModel,
            pose: SnapshotWindow.Pose,
            controls: ProfileLibraryControls = ProfileLibraryControls(),
            presenter: ProfilePresenter? = nil
        ) -> some View {
            let detail = NavigationStack {
                LibraryListPage(destination: .watching, session: session, controls: controls)
            }
            Group {
                if pose.name == SnapshotWindow.wide.name {
                    NavigationSplitView {
                        // No column width: open wide the system's 320, as the hub's.
                        List { Text("Library") }
                    } detail: {
                        detail
                    }
                    .navigationSplitViewStyle(.balanced)
                    .environment(\.horizontalSizeClass, .regular)
                } else {
                    detail
                }
            }
            .profilePresenter(presenter ?? ProfilePresenter(session: session))
            .environment(model)
        }

        /// With `SNAPSHOT_DIR` set, the window as `<name>.png`.
        private static func keep(_ window: UIWindow, as name: String) throws {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"].map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
        }
    }
}
