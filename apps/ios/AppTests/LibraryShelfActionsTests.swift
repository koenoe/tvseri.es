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
                #expect(Self.barItem("Filter", in: window) == false, "\(pose.name): Filter while loading; bar: \(Self.describe(window))")
                #expect(Self.barItem("Select", in: window) == false, "\(pose.name): Select while loading")
                #expect(Self.barItem("More", in: window) == nil, "\(pose.name): no ⋯")

                #expect(await SnapshotWindow.frames(until: { session.library != nil }, limit: 1200))
                await SnapshotWindow.frames(4)
                #expect(Self.barItem("Filter", in: window) == true, "\(pose.name): Filter loaded; bar: \(Self.describe(window))")
                #expect(Self.barItem("Select", in: window) == true, "\(pose.name): Select loaded")
                #expect(Self.barItem("Done", in: window) == nil, "\(pose.name): Done before select mode")
            }
        }

        // MARK: - The bulk bar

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
                #expect(Self.barItem("Done", in: window) != nil, "\(pose.name): Done in select mode; bar: \(Self.describe(window))")
                #expect(Self.barItem("Select", in: window) == nil, "\(pose.name): Select gives way to Done")

                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"].map({ URL(filePath: $0) }) {
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    try #require(SnapshotWindow.draw(window).pngData())
                        .write(to: folder.appending(path: "library-watching-select-\(pose.name).png"))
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
            try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "\(name).png"))
        }

        /// Whether the shown toolbar item titled `label` is enabled, nil if
        /// there's none: SwiftUI's toolbar becomes the navigation items' bar
        /// button items, read from every view controller in the window.
        private static func barItem(_ label: String, in window: UIWindow) -> Bool? {
            barItems(in: window).first { $0.label == label }?.enabled
        }

        /// The shown bar items as "label(enabled)", for a failure's message.
        private static func describe(_ window: UIWindow) -> String {
            barItems(in: window).map { "\($0.label)(\($0.enabled))" }.joined(separator: " ")
        }

        private static func barItems(in window: UIWindow) -> [(label: String, enabled: Bool)] {
            var controllers: [UIViewController] = window.rootViewController.map { [$0] } ?? []
            var found: [(label: String, enabled: Bool)] = []
            while let controller = controllers.popLast() {
                controllers.append(contentsOf: controller.children)
                if let presented = controller.presentedViewController { controllers.append(presented) }
                let navigation = controller.navigationItem
                let groups = navigation.leadingItemGroups + navigation.trailingItemGroups
                let items = (navigation.leftBarButtonItems ?? []) + (navigation.rightBarButtonItems ?? [])
                    + groups.flatMap(\.barButtonItems)
                for item in items where !item.isHidden {
                    let labels = [item.title, item.accessibilityLabel].compactMap { $0 } + viewLabels(item.customView)
                    if let label = labels.first(where: { !$0.isEmpty }) {
                        found.append((label, item.isEnabled))
                    }
                }
            }
            return found
        }

        /// The accessibility labels in a custom bar item's view.
        private static func viewLabels(_ view: UIView?) -> [String] {
            guard let view else { return [] }
            var labels: [String] = []
            var stack: [NSObject] = [view]
            while let next = stack.popLast() {
                if let label = next.accessibilityLabel, !label.isEmpty { labels.append(label) }
                if let view = next as? UIView { stack.append(contentsOf: view.subviews) }
                if let elements = next.accessibilityElements as? [NSObject] { stack.append(contentsOf: elements) }
            }
            return labels
        }
    }
}
