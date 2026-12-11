import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library's sidebar is navigation only, the same on every page, and
    /// a page's options are a sheet from its toolbar in every pose (owner,
    /// 10 Dec: "the dynamic side menu" swapped History's, Calendar's and Your
    /// year's options in for the menu).
    @MainActor
    struct LibraryStaticSidebarTests {
        /// Open wide the sidebar beside every page, the landing too, is the
        /// one menu: the identity at its head, in the same place.
        @Test func theSidebarIsTheSameMenuOnEveryPage() async throws {
            var sidebars: [LibraryDestination: CGRect] = [:]
            for destination in [LibraryDestination.overview] + LibraryDestination.menu {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: destination)
                let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.wide)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 300), "\(destination): no menu identity; on screen \(SnapshotFrames.mounted["library-identity"] ?? 0)× at \(String(describing: SnapshotFrames.frames["library-identity"]))")
                sidebars[destination] = SnapshotFrames.frames["library-sidebar"]
            }
            let first = try #require(sidebars[.overview])
            for (destination, frame) in sidebars {
                #expect(abs(frame.minY - first.minY) < 1 && abs(frame.width - first.width) < 1, "\(destination): the sidebar at \(frame), the landing's at \(first)")
            }
        }

        /// Each page's options are its toolbar button, live once the page has
        /// landed, closed, held tall and open wide: a shelf's and History's
        /// Filter, Your year's too (its years and sort).
        @Test(arguments: [
            (LibraryDestination.watching, "Filter"),
            (LibraryDestination.history, "Filter"),
            (LibraryDestination.year, "Filter"),
            (LibraryDestination.calendar, "Filter"),
        ])
        func eachPagesOptionsAreItsToolbarButtonInEveryPose(_ destination: LibraryDestination, _ label: String) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let navigation = LibraryNavigation(selection: destination)
                let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: pose)
                defer { window.isHidden = true }
                let found = await SnapshotWindow.frames(until: { ToolbarItems.enabled(label, in: window) == true }, limit: 400)
                #expect(found, "\(destination) \(pose.name): no live \(label); bar: \(ToolbarItems.describe(window))")
            }
        }

        /// A page's bar holds only the page's own actions (owner, 10 Dec):
        /// no Settings, Edit profile, Share or Follow on History, yours or a
        /// member's, in any pose; the menu button leads in every pose, on
        /// your sidebar's own bar while it shows open wide.
        @Test func aPagesBarHoldsOnlyItsOwnActions() async throws {
            let profileActions = ["Settings", "Edit profile", "Follow", "Following"]
            for pose in SnapshotWindow.all {
                for member in [false, true] {
                    let model = DemoServices.model(.signedIn)
                    await model.refresh()
                    let navigation = LibraryNavigation(selection: .history)
                    let root: AnyView = member
                        ? AnyView(MemberLibrary(session: ProfileSession(username: "mara"), navigation: navigation).environment(model))
                        : AnyView(LibraryRoot(navigation: navigation).environment(model))
                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    let name = "\(pose.name) \(member ? "member" : "yours")"
                    #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 400), "\(name): no Filter")
                    let labels = ToolbarItems.pageBar(in: window).map(\.label)
                    #expect(!labels.contains { label in profileActions.contains(label) || label.hasPrefix("Share") }, "\(name): a profile action on History's bar: \(labels)")
                    let menuButton = pose.name == SnapshotWindow.wide.name ? "Hide menu" : "Show menu"
                    // Your sidebar open wide holds its own button (owner,
                    // 11 Dec): none floats over the page beside it.
                    let inSidebar = !member && pose.name == SnapshotWindow.wide.name
                    let holder = inSidebar ? ToolbarItems.menuBar(in: window).map(\.label) : labels
                    #expect(holder.contains(menuButton), "\(name): no \(menuButton): \(holder)")
                    if inSidebar {
                        #expect(!labels.contains(menuButton), "\(name): a menu button on the page's bar beside the sidebar: \(labels)")
                    }
                }
            }
        }

        /// Your Settings is the menu's own bar item, top right of the menu
        /// on the menu button's row (owner, 11 Dec): open wide and held tall
        /// on the sidebar column's bar, never the page's; closed on the
        /// horizontal bar while the menu is open, gone with it. The menu
        /// draws no gear of its own, and a member's menu has no Settings.
        @Test func settingsIsTheMenusOwnBarItemInEveryPose() async throws {
            AccessibilityTree.enable()
            for pose in SnapshotWindow.all {
                for member in [false, true] {
                    let model = DemoServices.model(.signedIn)
                    await model.refresh()
                    SnapshotFrames.frames = [:]
                    SnapshotFrames.clearMounted()
                    let navigation = LibraryNavigation(selection: .watching)
                    let root: AnyView = member
                        ? AnyView(MemberLibrary(session: ProfileSession(username: "mara"), navigation: navigation).environment(model))
                        : AnyView(LibraryRoot(navigation: navigation).environment(model))
                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    let name = "\(pose.name) \(member ? "member" : "yours")"
                    #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 400), "\(name): no Filter")
                    if pose.name != SnapshotWindow.wide.name { navigation.toggleMenu() }
                    #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 300), "\(name): the menu never showed")
                    await SnapshotWindow.frames(20)

                    let all = ToolbarItems.shown(in: window).map(\.label)
                    let page = ToolbarItems.pageBar(in: window).map(\.label)
                    let menu = ToolbarItems.menuBar(in: window).map(\.label)
                    if member {
                        #expect(!all.contains("Settings"), "\(name): Settings in a member's Library: \(all)")
                    } else if pose.name == SnapshotWindow.closed.name {
                        #expect(ToolbarItems.enabled("Settings", in: window) == true, "\(name): no Settings with the menu open: \(all)")
                    } else {
                        #expect(menu.contains("Settings"), "\(name): no Settings on the menu's bar: \(menu)")
                        #expect(!page.contains("Settings"), "\(name): Settings on the page's bar: \(page)")
                    }

                    // No gear in the menu itself: nothing named Settings in
                    // the identity's row.
                    let identity = try #require(SnapshotFrames.frames["library-identity"], "\(name): no identity")
                    let row = CGRect(x: identity.minX, y: identity.minY, width: window.bounds.width, height: identity.height)
                    let inline = AccessibilityTree.elements(in: window) { $0 == "Settings" }
                        .filter { AccessibilityTree.frame(of: $0, in: window).intersects(row) }
                    #expect(inline.isEmpty, "\(name): a gear beside the identity")

                    if pose.name == SnapshotWindow.closed.name, !member {
                        navigation.toggleMenu()
                        await SnapshotWindow.frames(30)
                        let after = ToolbarItems.shown(in: window).map(\.label)
                        #expect(!after.contains("Settings"), "\(name): Settings stayed with the menu away: \(after)")
                    }
                }
            }
        }

        /// The identity is a plain link to the landing (owner, 11 Dec): on
        /// the landing it isn't marked, no selected trait and no fill.
        @Test func theIdentityIsNeverMarked() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(LibraryRoot(navigation: LibraryNavigation(selection: .overview)).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 300), "no identity")
            await SnapshotWindow.frames(30)
            let identity = try #require(SnapshotFrames.frames["library-identity"])
            let selected = AccessibilityTree.elements(in: window) { _ in true }.filter {
                $0.accessibilityTraits.contains(.selected) && AccessibilityTree.frame(of: $0, in: window).intersects(identity)
            }
            #expect(selected.isEmpty, "the identity reads as selected: \(selected.compactMap(\.accessibilityLabel))")
            // The row's padding beside the identity's words, where a marked
            // row draws its fill, against the menu in the gap under the row
            // (above it is the menu's bar, right over the identity).
            let image = SnapshotWindow.draw(window)
            let pad = image.averageColor(in: CGRect(x: identity.minX - 10, y: identity.minY, width: 8, height: identity.height))
            let menu = image.averageColor(in: CGRect(x: identity.minX - 10, y: identity.maxY + 14, width: 8, height: 8))
            #expect(pad.isClose(to: menu, tolerance: 0.03), "the identity is filled on the landing: \(pad) against the menu's \(menu)")
        }

        /// The shown page's row is in view when the menu opens over it
        /// (owner, 11 Dec: Your year, under History, sat off the foot of the
        /// menu held tall), at the largest text size, where the rows run past it:
        /// inside the menu's card, so the last row is reachable.
        @Test func theShownPagesRowIsInViewWhenTheMenuOpens() async throws {
            AccessibilityTree.enable()
            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .year)
                let root = LibraryRoot(navigation: navigation).environment(model).dynamicTypeSize(.accessibility5)
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) != nil }, limit: 400), "\(pose.name): no Filter")
                if pose.name != SnapshotWindow.wide.name { navigation.toggleMenu() }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 300), "\(pose.name): the menu never showed")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-sidebar-panel"] })
                let card = try #require(SnapshotFrames.frames["library-sidebar-panel"], "\(pose.name): no menu card")
                let visible = card.intersection(window.bounds)
                let rows = AccessibilityTree.elements(in: window) { $0.hasPrefix("Your year") }
                    .map { AccessibilityTree.frame(of: $0, in: window) }
                    .filter { $0.midX > visible.minX && $0.midX < visible.maxX && $0.height > 20 }
                #expect(!rows.isEmpty, "\(pose.name): no Your year row in the menu")
                // The rows must run past the card, or this proves nothing.
                let first = AccessibilityTree.elements(in: window) { $0.hasPrefix("Calendar") }
                    .map { AccessibilityTree.frame(of: $0, in: window) }
                    .filter { $0.midX > visible.minX && $0.midX < visible.maxX && $0.height > 20 }
                    .map(\.minY).min()
                // No Calendar in the tree: scrolled out of it, so it ran past.
                // Held tall the rows fit the test window's card even at
                // this size; the same menu scrolls in the other two.
                if pose.name != SnapshotWindow.tall.name {
                    let span = first.map { (rows.map(\.maxY).max() ?? 0) - $0 } ?? .infinity
                    #expect(span > visible.height, "\(pose.name): the rows (\(span) pt) fit the card (\(visible.height) pt): nothing to scroll")
                }
                for row in rows {
                    #expect(row.minY >= visible.minY && row.maxY <= visible.maxY, "\(pose.name): Your year's row at \(row), the menu's card shows \(visible)")
                }
                try save(window, "library-menu-shown-row-\(pose.name)")
            }
        }

        /// One menu card in every pose, only its width differing (owner,
        /// 11 Dec): the shared surface's card, inset 8 from the window's
        /// top, foot and leading edge, rounded, the same fill; the menu
        /// button at its top leading corner and Settings at its top
        /// trailing one, inside it. With the device's insets (owner on the
        /// Duo, 11 Dec: closed, the vertical bar's 84 pt trailing inset
        /// narrowed the menu's column inside the card, so Settings sat at
        /// 60% of it, the counts ended 150 pt short and the identity cut),
        /// the card, its bar and its rows share one width (closed, the shell
        /// draws the menu over its tab view, clear of that inset), and the
        /// identity sits under the bar.
        @Test func theMenuIsOneCardInEveryPose() async throws {
            AccessibilityTree.enable()
            var fills: [String: (corner: UIColor, inner: UIColor)] = [:]
            let poses = [
                (SnapshotWindow.wide, LibrarySidebarSurface.systemSidebarWidth),
                (SnapshotWindow.tall, LibrarySidebarSurface.slideOverColumn),
                (SnapshotWindow.closed, LibrarySidebarSurface.systemSidebarWidth),
            ]
            for (pose, column) in poses {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .watching)
                // The simulator's own insets (84 trailing for the vertical
                // bar, 34 for the home indicator) and, held tall, the status
                // bar across the top: the device's.
                let insets = UIEdgeInsets(top: pose.name == SnapshotWindow.tall.name ? 44 : 0, left: 0, bottom: 0, right: 0)
                // In the shell, whose tab bar insets the Library as on the device.
                let root = ShellView(initialTab: .library, library: navigation).environment(model)
                let window = try SnapshotWindow.show(root, in: pose, systemInsets: insets)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 400), "\(pose.name): no Filter")
                if pose.name != SnapshotWindow.wide.name { navigation.toggleMenu() }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-sidebar-panel"] != nil }, limit: 300), "\(pose.name): no menu card")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-sidebar-panel"] })
                await SnapshotWindow.frames(20)
                let card = try #require(SnapshotFrames.frames["library-sidebar-panel"])
                let height = window.bounds.height
                #expect(abs(card.minX - 8) < 1 && abs(card.minY - 8) < 1, "\(pose.name): the card at \(card), not 8 in from the top leading corner")
                #expect(abs(card.maxY - (height - 8)) < 1, "\(pose.name): the card ends at \(card.maxY), the window at \(height)")
                #expect(abs(card.width - (column - 16)) < 1, "\(pose.name): the card \(card.width) wide in a \(column) column")

                let toggle = AccessibilityTree.elements(in: window) { $0 == "Hide menu" }
                    .map { AccessibilityTree.frame(of: $0, in: window) }
                #expect(toggle.contains { card.contains($0) && $0.midX < card.midX && $0.midY < card.minY + 80 }, "\(pose.name): no menu button at the card's top leading corner: \(toggle), card \(card)")
                let settings = AccessibilityTree.elements(in: window) { $0 == "Settings" }
                    .map { AccessibilityTree.frame(of: $0, in: window) }
                #expect(settings.contains { card.contains($0) && $0.midX > card.midX && $0.midY < card.minY + 80 }, "\(pose.name): no Settings at the card's top trailing corner: \(settings), card \(card)")

                // The bar spans the card: Settings in its trailing corner with
                // the menu button's inset at the leading one.
                let button = try #require(toggle.first { card.contains($0) }, "\(pose.name): no menu button in the card")
                let gear = try #require(settings.first { card.contains($0) }, "\(pose.name): no Settings in the card")
                let leadingInset = button.minX - card.minX
                let trailingInset = card.maxX - gear.maxX
                print("MENU-FIT \(pose.name): card \(card), button \(button), settings \(gear), insets \(leadingInset)/\(trailingInset)")
                let rows = try ["Watching", "Watchlist", "Finished", "Favourites", "Stopped"].map { title in
                    try #require(
                        AccessibilityTree.elements(in: window) { $0 == title }
                            .map { AccessibilityTree.frame(of: $0, in: window) }
                            .first { card.contains(CGPoint(x: $0.midX, y: $0.midY)) },
                        "\(pose.name): no \(title) row in the card"
                    )
                }
                let identity = try #require(SnapshotFrames.frames["library-identity"], "\(pose.name): no identity")
                let line = Self.countsLineWidth("5,361 episodes · 190 finished")
                let inner = card.width - 2 * Spacing.s12
                print("MENU-FIT \(pose.name): rows \(rows.map(\.width)) in \(inner), trailing margins \(rows.map { card.maxX - $0.maxX }); identity \(identity.width) for a \(line) line")
                #expect(abs(leadingInset - trailingInset) <= 2, "\(pose.name): the menu button \(leadingInset) in, Settings \(trailingInset) in")
                // Each row spans the card inside the menu's margin, the count
                // as far in from the trailing edge as the glyph from the
                // leading one.
                for row in rows {
                    #expect(abs(row.width - inner) <= 2, "\(pose.name): a row \(row.width) wide, the card's inner width \(inner)")
                    #expect(abs((row.minX - card.minX) - (card.maxX - row.maxX)) <= 2, "\(pose.name): a row at \(row) in the card \(card)")
                }
                // The identity holds a long counts line whole.
                #expect(identity.width >= line, "\(pose.name): the identity is \(identity.width) wide, \"5,361 episodes · 190 finished\" needs \(line)")

                // Closed, the menu over the page is modal: none of the page's
                // actions is in the bar (the Duo's vertical bar) under it.
                if pose.name == SnapshotWindow.closed.name {
                    let pageItems = ToolbarItems.shown(in: window).filter { !["Hide menu", "Settings"].contains($0.label) }
                    #expect(pageItems.isEmpty, "closed: the page's actions in the bar with the menu open: \(pageItems)")
                }

                // The identity sits right under the bar.
                let barBottom = max(button.maxY, gear.maxY)
                let gap = identity.minY - barBottom
                print("MENU-FIT \(pose.name): bar bottom \(barBottom), identity top \(identity.minY), gap \(gap)")
                #expect(gap <= 16, "\(pose.name): \(gap) pt between the bar and the identity")

                let image = SnapshotWindow.draw(window)
                fills[pose.name] = (
                    corner: image.averageColor(in: CGRect(x: card.minX, y: card.minY, width: 3, height: 3)),
                    inner: image.averageColor(in: CGRect(x: card.minX + 2, y: card.midY, width: 4, height: 4))
                )
                try save(window, "library-menu-card-\(pose.name)")
            }
            let wide = try #require(fills[SnapshotWindow.wide.name])
            // The card is a shade off the ground: a few 8-bit levels.
            #expect(!wide.corner.isClose(to: wide.inner, tolerance: 0.006), "the card's corner isn't rounded: \(wide.corner) against \(wide.inner)")
            for pose in [SnapshotWindow.tall.name, SnapshotWindow.closed.name] {
                let fill = try #require(fills[pose])
                #expect(fill.inner.isClose(to: wide.inner), "\(pose): the card's fill \(fill.inner), open wide's \(wide.inner)")
                #expect(fill.corner.isClose(to: wide.corner), "\(pose): the card's corner \(fill.corner), open wide's \(wide.corner)")
            }
        }

        /// Open wide a series opened from the Library takes the full width,
        /// as from Home (owner, 11 Dec): the sidebar makes way while it's
        /// pushed, and Back brings the Library back as it was, the sidebar
        /// beside the same page, the menu button and Settings on it and none
        /// on the series' bar.
        @Test func openWideASeriesFromTheLibraryTakesTheFullWidth() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let route = SeriesRoute(id: 153312, source: "library", zoom: false)

            // The series as Home's stack shows it open wide: the frame to match.
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let home = StackPath()
            let plain = try SnapshotWindow.show(
                NavigationStack(path: Bindable(home).path) {
                    Color.clear.seriesNavigation().landingNavigation(path: Bindable(home).path)
                }
                .environment(model),
                in: SnapshotWindow.wide
            )
            home.path.append(route)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["hero"] != nil }, limit: 400), "no series from a plain stack")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["hero"] })
            let expected = try #require(SnapshotFrames.frames["hero"])
            plain.isHidden = true

            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .watching)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 400), "no Filter")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-tiles"] })
            let tiles = try #require(SnapshotFrames.frames["library-tiles"], "no grid")
            #expect(tiles.minX > 300, "the grid isn't beside the sidebar: \(tiles)")

            SnapshotFrames.frames["hero"] = nil
            navigation.path.append(route)
            // The same frame as from Home's stack: nothing of the Library holds an edge.
            let full = { SnapshotFrames.frames["hero"].map { abs($0.minX - expected.minX) < 1 && abs($0.width - expected.width) < 1 } == true }
            #expect(await SnapshotWindow.frames(until: full, limit: 400), "the series at \(String(describing: SnapshotFrames.frames["hero"])), from Home's stack at \(expected)")
            let bar = ToolbarItems.pageBar(in: window).map(\.label)
            #expect(!bar.contains { $0 == "Settings" || $0.hasSuffix(" menu") }, "the Library's buttons on the series' bar: \(bar)")

            navigation.path.removeLast()
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-tiles"].map { abs($0.minX - tiles.minX) < 1 } == true }, limit: 300), "Back left the grid at \(String(describing: SnapshotFrames.frames["library-tiles"])), not beside the sidebar at \(tiles)")
            #expect(navigation.shown == .watching)
            #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 300), "Watching's Filter didn't come back")
            #expect(ToolbarItems.menuBar(in: window).map(\.label).contains("Settings"), "the sidebar's Settings didn't come back")
        }

        /// Open wide the grid follows the sidebar (owner, 10 Dec): three
        /// across beside it, four with it closed.
        @Test func openWideTheGridFollowsTheSidebar() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .watching)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            func across() -> Int? {
                guard let tiles = SnapshotFrames.frames["library-tiles"], let tile = SnapshotFrames.frames["library-tile"], tile.width > 1 else { return nil }
                return Int((tiles.width / tile.width).rounded(.down))
            }
            #expect(await SnapshotWindow.frames(until: { across() == 3 }, limit: 400), "beside the sidebar: \(across() ?? 0) across")
            navigation.toggleMenu()
            #expect(await SnapshotWindow.frames(until: { across() == 4 }, limit: 200), "sidebar closed: \(across() ?? 0) across")
            try save(window, "library-watching-sidebar-closed-wide")
            navigation.toggleMenu()
            #expect(await SnapshotWindow.frames(until: { across() == 3 }, limit: 200), "reopened: \(across() ?? 0) across")
        }

        /// The compact identity's counts line drawn whole: the eye, its 8 pt
        /// gap and the words at their own width.
        private static func countsLineWidth(_ text: String) -> CGFloat {
            let words = UIHostingController(rootView: Text(text).kitFont(.meta).monospacedDigit().fixedSize())
            return 13 + Spacing.s8 + words.sizeThatFits(in: CGSize(width: 1000, height: 100)).width
        }

        private func save(_ window: UIWindow, _ name: String) throws {
            guard let dir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            let folder = URL(filePath: dir)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "\(name).png"))
        }

        /// Calendar's months are its Filter sheet, the same in every pose
        /// (the presenter's one overlay).
        @Test func calendarsMonthsAreTheSameSheetInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .calendar)
                let presenter = ProfilePresenter(session: model.ownerProfile)
                let window = try SnapshotWindow.show(LibrarySplitView(navigation: navigation, presenter: presenter).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { model.ownerProfile.calendar != nil && SnapshotFrames.frames["calendar-month"] != nil }, limit: 400), "\(pose.name): no month")
                #expect(SnapshotFrames.frames["calendar-months"] == nil, "\(pose.name): the months out before anything opened them")
                presenter.open(.calendarMonths)
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["calendar-months"] != nil }, limit: 200), "\(pose.name): the months sheet didn't show")
            }
        }

        /// A ticket in the calendar day's popover (open wide), card (closed)
        /// and sheet (held tall) opens its series on the Library's stack: the
        /// day sits outside the page's stack, so a plain link pushed nothing
        /// (owner, 10 Dec).
        @Test func aTicketInTheDayOverlayPushesItsSeriesInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                AccessibilityTree.enable()
                let navigation = LibraryNavigation(selection: .calendar)
                let session = model.ownerProfile
                let presenter = ProfilePresenter(session: session)
                let window = try SnapshotWindow.show(LibrarySplitView(navigation: navigation, presenter: presenter).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { session.calendar != nil }, limit: 400))
                let calendar = try #require(session.calendar)
                let day = try #require(calendar.days.first { !$0.tickets.isEmpty })
                let ticket = try #require(day.tickets.first)
                let title = try #require(calendar.shows.first { $0.seriesId == ticket.seriesId }?.title)

                presenter.openCalendarDay(date: day.date, frame: CGRect(x: 40, y: 200, width: 60, height: 60))
                var element: NSObject?
                _ = await SnapshotWindow.frames(until: {
                    element = AccessibilityTree.first(in: window) { $0.hasPrefix("\(title), ") }
                    return element != nil
                }, limit: 200)
                let found = try #require(element, "\(pose.name): no ticket for \(title) in the day")
                #expect(navigation.path.isEmpty)
                found.accessibilityActivate()
                #expect(await SnapshotWindow.frames(until: { navigation.path.count == 1 }, limit: 120), "\(pose.name): the ticket pushed nothing")
            }
        }

        /// One split view in every pose (`LibrarySplitView`), its form told
        /// per pose: open wide its sidebar tiles beside the page at rest and
        /// after every in-place step (a menu pick, the sidebar hidden and
        /// shown, a push and Back), never sliding over the page on the way;
        /// held tall the menu overlays the page; closed no edge swipe brings
        /// the column (the menu is the shell's card).
        @Test func theSplitViewKeepsEachPosesForm() async throws {
            func split(in window: UIWindow) -> UISplitViewController? {
                func walk(_ controller: UIViewController) -> UISplitViewController? {
                    if let split = controller as? UISplitViewController { return split }
                    for child in controller.children { if let found = walk(child) { return found } }
                    return nil
                }
                return window.rootViewController.flatMap(walk)
            }
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .watchlist)
                let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600), "\(pose.name): no page")
                try await Task.sleep(for: .seconds(1))
                let controller = try #require(split(in: window), "\(pose.name): no split view")
                let name = pose.name
                switch name {
                case SnapshotWindow.wide.name:
                    func beside(_ step: String) {
                        #expect(controller.splitBehavior == .tile, "\(step): \(controller.splitBehavior.rawValue)")
                        #expect(controller.displayMode == .oneBesideSecondary, "\(step): display \(controller.displayMode.rawValue)")
                        #expect(abs((SnapshotFrames.frames["library-page-top"]?.minX ?? -1) - LibrarySidebarSurface.systemSidebarWidth) < 1, "\(step): page at \(String(describing: SnapshotFrames.frames["library-page-top"]))")
                    }
                    beside("rest")
                    navigation.select(.history)
                    try await Task.sleep(for: .seconds(1.5))
                    beside("a pick")
                    var overlaid = 0
                    for _ in 0..<2 {
                        withAnimation(.default) { navigation.toggleMenu() }
                        for _ in 0..<45 {
                            await SnapshotWindow.frames(1)
                            if controller.splitBehavior != .tile { overlaid += 1 }
                        }
                    }
                    #expect(overlaid == 0, "the sidebar overlaid the page for \(overlaid) frames on the way")
                    try await Task.sleep(for: .seconds(1))
                    beside("hidden and shown")
                    navigation.path.append(SeriesRoute(id: 136_315, zoom: false))
                    try await Task.sleep(for: .seconds(2))
                    navigation.path.removeLast()
                    try await Task.sleep(for: .seconds(2))
                    beside("a push and Back")
                case SnapshotWindow.tall.name:
                    navigation.toggleMenu()
                    try await Task.sleep(for: .seconds(1.5))
                    #expect(controller.splitBehavior == .overlay, "tall: \(controller.splitBehavior.rawValue)")
                    #expect(controller.displayMode == .oneOverSecondary, "tall: display \(controller.displayMode.rawValue)")
                    #expect(abs(SnapshotFrames.frames["library-page-top"]?.minX ?? -1) < 1, "tall: the page moved with the menu over it")
                default:
                    #expect(!controller.presentsWithGesture, "closed: an edge swipe brings the split view's column")
                    navigation.toggleMenu()
                    try await Task.sleep(for: .seconds(1))
                    navigation.toggleMenu()
                    try await Task.sleep(for: .seconds(1))
                    #expect(!controller.presentsWithGesture, "closed: the menu card brought back the edge swipe")
                    #expect(controller.displayMode == .secondaryOnly, "closed: display \(controller.displayMode.rawValue)")
                }
            }
        }
    }
}

private extension UIImage {
    /// The mean colour of `rect` (points), drawn down to one pixel.
    func averageColor(in rect: CGRect) -> UIColor {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        // 8-bit sRGB: the bytes below are read as such.
        format.preferredRange = .standard
        let pixel = UIGraphicsImageRenderer(size: CGSize(width: 1, height: 1), format: format).image { _ in
            draw(in: CGRect(x: -rect.minX, y: -rect.minY, width: size.width, height: size.height)
                .applying(CGAffineTransform(scaleX: 1 / max(rect.width, 1), y: 1 / max(rect.height, 1))))
        }
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        let data = pixel.cgImage?.dataProvider?.data.map { CFDataGetBytePtr($0) } ?? nil
        if let data {
            red = CGFloat(data[0]) / 255; green = CGFloat(data[1]) / 255; blue = CGFloat(data[2]) / 255; alpha = CGFloat(data[3]) / 255
        }
        return UIColor(red: red, green: green, blue: blue, alpha: alpha)

    }
}

private extension UIColor {
    func isClose(to other: UIColor, tolerance: CGFloat = 0.02) -> Bool {
        var a = (r: CGFloat(0), g: CGFloat(0), b: CGFloat(0), al: CGFloat(0))
        var b = a
        getRed(&a.r, green: &a.g, blue: &a.b, alpha: &a.al)
        other.getRed(&b.r, green: &b.g, blue: &b.b, alpha: &b.al)
        return abs(a.r - b.r) <= tolerance && abs(a.g - b.g) <= tolerance && abs(a.b - b.b) <= tolerance
    }
}

/// A stack's path for a plain stack (`openWideASeriesFromTheLibraryTakesTheFullWidth`).
@Observable
private final class StackPath {
    var path = NavigationPath()
}
