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
        /// member's, in any pose; the menu button leads the one bar in every
        /// pose, open wide over the sidebar's top leading corner.
        @Test func aPagesBarHoldsOnlyItsOwnActions() async throws {
            let profileActions = ["Edit profile", "Follow", "Following"]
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
                    // Settings is the menu's, on the bar only where the menu
                    // shares it: yours open wide, the sidebar showing.
                    let settings = !member && pose.name == SnapshotWindow.wide.name
                    #expect(labels.contains("Settings") == settings, "\(name): Settings \(settings ? "missing from" : "on") the bar: \(labels)")
                    let menuButton = pose.name == SnapshotWindow.wide.name ? "Hide menu" : "Show menu"
                    #expect(labels.contains(menuButton), "\(name): no \(menuButton): \(labels)")
                }
            }
        }

        /// Your Settings tops the menu's card at its trailing corner, level
        /// with the menu button at the leading one (owner, 11 Dec), a real
        /// bar item in every pose: closed on the sliding menu's own bar; open
        /// wide and held tall on the page's one bar after a clear gap. A tap
        /// at its centre opens Settings. The menu draws no gear by the
        /// identity, and a member's menu has none.
        @Test func settingsTopsTheMenuAndOpensInEveryPose() async throws {
            AccessibilityTree.enable()
            for pose in SnapshotWindow.all {
                for member in [false, true] {
                    let model = DemoServices.model(.signedIn)
                    await model.refresh()
                    SnapshotFrames.frames = [:]
                    SnapshotFrames.clearMounted()
                    let navigation = LibraryNavigation(selection: .watching)
                    let opened = Counter()
                    let root: AnyView = member
                        ? AnyView(MemberLibrary(session: ProfileSession(username: "mara"), navigation: navigation).environment(model))
                        : AnyView(LibraryRoot(navigation: navigation).environment(model))
                    let window = try SnapshotWindow.show(root.environment(\.openSettings, OpenSettingsAction { _ in opened.value += 1 }), in: pose)
                    defer { window.isHidden = true }
                    let name = "\(pose.name) \(member ? "member" : "yours")"
                    #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 400), "\(name): no Filter")
                    // The menu button acts on the pose's layout: once adopted.
                    #expect(await SnapshotWindow.frames(until: { navigation.layout == LibraryNavigation.layout(for: pose.duoPose) }, limit: 300), "\(name): the pose never adopted")
                    if pose.name != SnapshotWindow.wide.name { navigation.toggleMenu() }
                    #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 300), "\(name): the menu never showed")
                    await SnapshotWindow.frames(30)

                    let gears = AccessibilityTree.elements(in: window) { $0 == "Settings" }
                    if member {
                        #expect(gears.isEmpty, "\(name): Settings in a member's Library")
                        continue
                    }
                    let identity = try #require(SnapshotFrames.frames["library-identity"], "\(name): no identity")
                    let button = try #require(AccessibilityTree.element(labelled: "Hide menu", in: window).map { AccessibilityTree.frame(of: $0, in: window) }, "\(name): no menu button")
                    let gear = try #require(gears.first, "\(name): no Settings")
                    let frame = AccessibilityTree.frame(of: gear, in: window)
                    #expect(abs(frame.midY - button.midY) < 0.5, "\(name): Settings at \(frame), the menu button at \(button)")
                    #expect(frame.midX > identity.midX && frame.maxY < identity.minY + 1, "\(name): Settings at \(frame), not over the identity's trailing end \(identity)")
                    #expect(abs(frame.height - button.height) < 0.5, "\(name): Settings \(frame), the menu button \(button)")
                    // Where the split view's column bar put it (a1af05d64).
                    let today: CGFloat = pose.name == SnapshotWindow.wide.name ? 256 : pose.name == SnapshotWindow.tall.name ? 336 : 252
                    print("SETTINGS-FRAME \(name): \(frame), button \(button)")
                    #expect(abs(frame.minX - today) < 0.5, "\(name): Settings at x \(frame.minX), today \(today)")
                    let bar = ToolbarItems.shown(in: window).map(\.label)
                    #expect(bar.contains("Settings"), "\(name): Settings not a bar item: \(bar)")
                    // Its circle, on the menu's card but closed, where the
                    // menu's own bar slides with it (owner, 19 Dec)
                    if pose.name != SnapshotWindow.closed.name {
                        let circle = try #require(SnapshotFrames.frames["library-settings-gear"])
                        print("SETTINGS-CIRCLE \(name): \(circle)")
                        #expect(abs(circle.midX - frame.midX) < 1 && abs(circle.midY - button.midY) < 1, "\(name): the circle at \(circle), its button at \(frame)")
                    }
                    try save(window, "library-settings-\(pose.name)")
                    // A tap at its centre: the control there is Settings'.
                    let centre = CGPoint(x: frame.midX, y: frame.midY)
                    var hit = window.hitTest(centre, with: nil)
                    if pose.name == SnapshotWindow.closed.name {
                        while let view = hit, !(view is UIControl) { hit = view.superview }
                        let control = try #require(hit as? UIControl, "\(name): nothing to tap at Settings' centre")
                        control.sendActions(for: .touchUpInside)
                        control.sendActions(for: .primaryActionTriggered)
                    } else {
                        // The clear button is SwiftUI's own, no `UIControl`:
                        // a finger's tap is `SettingsPageTests`'
                        while let view = hit, !(view is UINavigationBar) { hit = view.superview }
                        #expect(hit != nil, "\(name): Settings' centre isn't the bar's")
                        #expect(gear.accessibilityActivate(), "\(name): Settings takes no press")
                    }
                    #expect(await SnapshotWindow.frames(until: { opened.value >= 1 }, limit: 60), "\(name): Settings didn't open")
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

        /// One menu card in every pose, only its width differing (open wide
        /// the system's own 320, held tall the 400 it asks for: owner, 10 and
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
                #expect(abs(button.midY - gear.midY) < 0.5 && abs(button.height - gear.height) < 0.5, "\(pose.name): the menu button \(button), Settings \(gear)")
                // Each row spans the card inside the menu's margin, the count
                // as far in from the trailing edge as the glyph from the
                // leading one.
                for row in rows {
                    #expect(abs(row.width - inner) <= 2, "\(pose.name): a row \(row.width) wide, the card's inner width \(inner)")
                    #expect(abs((row.minX - card.minX) - (card.maxX - row.maxX)) <= 2, "\(pose.name): a row at \(row) in the card \(card)")
                }
                // The identity holds a long counts line whole.
                #expect(identity.width >= line, "\(pose.name): the identity is \(identity.width) wide, \"5,361 episodes · 190 finished\" needs \(line)")

                // Held tall and closed, the menu over the page is modal: none
                // of the page's actions is in the bar (the Duo's vertical bar)
                // under it.
                if pose.name != SnapshotWindow.wide.name {
                    let pageItems = ToolbarItems.shown(in: window).filter { !["Hide menu", "Settings"].contains($0.label) }
                    #expect(pageItems.isEmpty, "\(pose.name): the page's actions in the bar with the menu open: \(pageItems)")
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
        /// as from Home (owner, 11 Dec): it covers both columns, and the
        /// system's Back reveals them as they were, the sidebar on screen on
        /// every frame of the pop, beside the same page, and no Library
        /// buttons on the series' bar.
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

            await SnapshotWindow.frames(30)
            // The system's Back, animated: the sidebar is part of the page
            // being revealed, never hidden.
            Self.topStack(in: window)?.popViewController(animated: true)
            var missing: [Int] = []
            for frame in 0..<45 {
                await SnapshotWindow.frames(1)
                if Self.sidebarLandings(in: window).isEmpty { missing.append(frame) }
            }
            #expect(missing.isEmpty, "your sidebar off screen on frames \(missing) of the pop")
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-tiles"].map { abs($0.minX - tiles.minX) < 1 } == true }, limit: 300), "Back left the grid at \(String(describing: SnapshotFrames.frames["library-tiles"])), not beside the sidebar at \(tiles)")
            #expect(navigation.shown == .watching)
            #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 300), "Watching's Filter didn't come back")
            #expect(!AccessibilityTree.elements(in: window) { $0 == "Settings" }.isEmpty, "the sidebar's Settings didn't come back")
        }

        /// Held tall the menu shows whole above the tab bar, its details
        /// too: nothing to scroll at the standard text size (owner, 19 Dec)
        @Test func heldTallTheWholeMenuFits() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .watching)
            let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { navigation.layout == LibraryNavigation.layout(for: SnapshotWindow.tall.duoPose) }, limit: 400))
            navigation.toggleMenu()
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["identity-watches-on"] != nil }, limit: 400), "no details")
            _ = await SnapshotWindow.settle()
            try save(window, "library-menu-tall")
            let row = try #require(SnapshotFrames.frames["library-menu-row-calendar"])
            let hit = window.hitTest(CGPoint(x: row.midX, y: row.midY), with: nil)
            let above = sequence(first: hit, next: { $0?.superview }).compactMap(\.self)
            let menu = try #require(above.compactMap { $0 as? UIScrollView }.first)
            let over = menu.contentSize.height + menu.adjustedContentInset.top + menu.adjustedContentInset.bottom - menu.bounds.height
            let rows = SnapshotFrames.frames.keys.filter { $0.hasPrefix("library-menu-row-") }.count
            #expect(rows == 10 && over <= 0, "\(rows) rows, \(over) too tall (\(menu.contentSize.height) and \(menu.adjustedContentInset) in \(menu.bounds.height))")
            #expect(row.height >= 44)
            // On the Duo the tab bar is at the foot, its top at 868, and the
            // menu starts 14 lower than in a test window
            let details = try #require(SnapshotFrames.frames["library-identity-details"])
            #expect(details.maxY + 14 <= 868 - Spacing.s12, "the details end at \(details.maxY)")
        }

        /// The rule between the pages and the details has the same room above
        /// and below it in every pose (owner, 19 Dec)
        @Test func theMenusRuleSitsMidway() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .watching)
                let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { navigation.layout == LibraryNavigation.layout(for: pose.duoPose) }, limit: 400))
                if pose.name != SnapshotWindow.wide.name { navigation.toggleMenu() }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["identity-since"] != nil }, limit: 400), "\(pose.name): no details")
                _ = await SnapshotWindow.settle()
                let last = try #require(SnapshotFrames.frames.filter { $0.key.hasPrefix("library-menu-row-") }.values.max { $0.maxY < $1.maxY })
                let rule = try #require(SnapshotFrames.frames["library-identity-rule"])
                let words = try #require(SnapshotFrames.frames["identity-since"])
                let above = rule.minY - (last.maxY - LibraryMenuRow.verticalInset(pose.duoPose))
                let below = words.minY + 4 - rule.maxY
                #expect(abs(above - Spacing.s24) < 0.5 && abs(above - below) <= 1, "\(pose.name): \(above) above, \(below) below")
            }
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

        /// Open wide the menu button puts the sidebar away and brings it
        /// back without a dropped frame: the page laid out at its final
        /// width at once and the two sliding together (`SidebarColumns`;
        /// owner, 17 Dec), counted from a still window with nothing of the
        /// test's own in the frames
        @Test func openWideTheMenuSlidesAwayAndBackWithoutADroppedFrame() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .watching)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 400), "no menu")
            _ = await SnapshotWindow.settle()
            try save(window, "library-sidebar-open-wide")
            for (step, label) in [("away", "Hide menu"), ("back", "Show menu")] {
                #expect(AccessibilityTree.element(labelled: label, in: window) != nil, "no \(label)")
                _ = await SnapshotWindow.settle()
                let frames = FrameGaps()
                let tap = MainThreadWatch("library slide")
                // What the button does (`SidebarToggleButton`): the bar's
                // item takes no accessibility press in a test window
                withAnimation(.default) { navigation.toggleMenu() }
                await SnapshotWindow.frames(2)
                let tapWork = tap.stop()
                await SnapshotWindow.frames(38)
                let report = frames.stop()
                // The slide itself, from the frame after the tap's: none missed
                #expect(report.droppedAfterFirst == 0, "\(step): \(report.droppedAfterFirst) frames dropped in the slide (longest \(report.longest.ms) ms at frame \(report.longestAt))")
                // The tap's own frame: the page's one relayout at its new
                // width (three across to four), the identity pill's bar item
                // joining or leaving (`LibraryPillStep`, which moves the page
                // under the bar) and the Settings corner's item. 20 to 26 ms
                // measured (Debug, simulator, 17 Dec): a known cost being
                // worked down, held here so it can't grow
                #expect(tapWork <= Self.slideTapBudget, "\(step): the tap's main-thread work grew to \(tapWork.ms) ms")
                _ = await SnapshotWindow.settle()
                if step == "away" {
                    #expect(!SnapshotFrames.isShown("library-identity", in: window.bounds), "the menu stayed in view")
                    try save(window, "library-sidebar-collapsed-wide")
                } else {
                    #expect(SnapshotFrames.isShown("library-identity", in: window.bounds), "the menu didn't come back")
                }
            }
        }

        /// The Library's sidebar toggle: the tap's own main-thread work
        static let slideTapBudget = Duration.milliseconds(30)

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
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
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
                let window = try SnapshotWindow.show(OwnerLibrary(navigation: navigation, presenter: presenter).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { model.ownerProfile.calendar != nil && SnapshotFrames.frames["calendar-month"] != nil }, limit: 400), "\(pose.name): no month")
                // On screen, not merely recorded: the last pose's window, torn
                // down as it's hidden, can record its sheet's frame late.
                #expect(!SnapshotFrames.isShown("calendar-months", in: window.bounds), "\(pose.name): the months out before anything opened them")
                presenter.open(.filter(.calendarMonths))
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("calendar-months", in: window.bounds) }, limit: 200), "\(pose.name): the months sheet didn't show")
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
                let window = try SnapshotWindow.show(OwnerLibrary(navigation: navigation, presenter: presenter).environment(model), in: pose)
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

        /// Open wide the menu button moves the sidebar and the page takes
        /// the freed width (owner, 11 Dec): on History and Calendar, both
        /// ways, the page's leading edge is the sidebar's trailing one, or
        /// the window's with it away, on every frame, never beside an empty
        /// band, and at rest it fills what's left.
        @Test(arguments: [LibraryDestination.history, .calendar])
        func openWideTheToggleNeverLeavesAnEmptyBand(_ destination: LibraryDestination) async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: destination)
            let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600), "no page")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
            // What the screen shows, frame by frame: the menu's card where its
            // layer is drawn (the sidebar leaving unmounts at once and
            // finishes its move as a transition, which no recorded frame
            // follows) and the page's first drawn pixel after it on rows
            // through its content. The ground between them, beyond what it
            // is at rest, is the band.
            func band() -> CGFloat? {
                Self.firstInk(in: window).map { $0.ink - $0.edge }
            }
            await SnapshotWindow.frames(10)
            var rest = [try #require(band(), "no page drawn beside the sidebar")]
            var misses: [String] = []
            var drawn: [(String, CGFloat)] = []
            for pass in ["close", "open"] {
                withAnimation(.default) { navigation.toggleMenu() }
                for frame in 0..<40 {
                    await SnapshotWindow.frames(1)
                    if let gap = band() { drawn.append(("\(pass) \(frame)", gap)) }
                }
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
                await SnapshotWindow.frames(10)
                let page = try #require(SnapshotFrames.frames["library-page-top"])
                let start = pass == "close" ? 0 : LibrarySidebarSurface.systemSidebarWidth
                #expect(abs(page.minX - start) < 1, "\(pass): the page at rest from \(page.minX), not \(start)")
                rest.append(try #require(band(), "\(pass): no page drawn at rest"))
                // Settings comes with the card (owner, 19 Dec): its circle and
                // its button meet in the corner
                if pass == "open" {
                    let gear = try #require(AccessibilityTree.element(labelled: "Settings", in: window).map { AccessibilityTree.frame(of: $0, in: window) })
                    let circle = try #require(SnapshotFrames.frames["library-settings-gear"])
                    #expect(abs(gear.minX - 256) < 0.5 && abs(circle.midX - gear.midX) < 1, "Settings at \(gear), its circle at \(circle)")
                }
                try save(window, "toggle-\(destination)-\(pass)")
            }
            let widest = rest.max() ?? 0
            for (frame, gap) in drawn where gap > widest + 6 {
                misses.append("\(frame): \(gap) pt of ground, \(widest) at rest")
            }
            print("TOGGLE-BAND \(destination): at rest \(rest), widest in motion \(drawn.map(\.1).max() ?? 0)")
            #expect(misses.isEmpty, "\(destination): \(misses.prefix(6).joined(separator: "; "))")
        }

        /// The menu card's trailing edge (0 with none) and the first x after
        /// it where the window as drawn isn't the ground, on rows through the
        /// page's title (the least of them, so a gap between letters doesn't
        /// count), both of one frame; nil if it's ground to the edge. `top`:
        /// where the page's title starts, the top of its first letter as
        /// drawn; nil with none found.
        static func firstInk(in window: UIWindow) -> (edge: CGFloat, ink: CGFloat, top: CGFloat?)? {
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1
            let image = UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
                // The tree as it is now, the frame the card's layer was read on.
                _ = window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
            }
            // Read after the draw, which commits the tree it renders.
            let edge = max(0, cardMaxX(in: window) ?? 0)
            let start = edge + 2
            guard let cg = image.cgImage else { return nil }
            let width = cg.width, height = cg.height
            var pixels = [UInt8](repeating: 0, count: width * height * 4)
            guard let context = CGContext(data: &pixels, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
            UIColor(resource: .ground).resolvedColor(with: window.traitCollection).getRed(&r, green: &g, blue: &b, alpha: &a)
            let ground = [r, g, b].map { Int(($0 * 255).rounded()) }
            var best: CGFloat?
            // Rows through the page's title and summary, below the bar's
            // items and above the Duo's vertical bar: they start at the page's
            // leading padding in every layout, where its content doesn't
            // (History's rows have a day gutter only at full width).
            for fraction in stride(from: 0.09, through: 0.22, by: 0.005) {
                let row = Int(CGFloat(height) * fraction)
                var x = max(0, Int(start.rounded(.up)))
                while x < width {
                    let at = (row * width + x) * 4
                    if (0..<3).contains(where: { abs(Int(pixels[at + $0]) - ground[$0]) > 4 }) { break }
                    x += 1
                }
                if x < width { best = min(best ?? CGFloat(x), CGFloat(x)) }
            }
            guard let ink = best else { return nil }
            // The title's first letter: the first run of 28 rows or more
            // drawn near white in the 40 pt from `ink`. The bar's glyphs, the
            // pill's lines and the page's smaller text are shorter runs.
            let columns = Int(ink)..<min(width, Int(ink) + 40)
            var run = 0
            var top: CGFloat?
            for row in 0..<Int(CGFloat(height) * 0.3) {
                let white = columns.contains { x in
                    let at = (row * width + x) * 4
                    return (0..<3).contains { abs(Int(pixels[at + $0]) - ground[$0]) > 60 }
                }
                run = white ? run + 1 : 0
                if run == 28 {
                    top = CGFloat(row - 27)
                    break
                }
            }
            return (edge, ink, top)
        }

        /// The trailing edge of the menu's card (its 304 pt panel) as drawn,
        /// or nil with no card on screen.
        static func cardMaxX(in window: UIWindow) -> CGFloat? {
            let width = LibrarySidebarSurface.systemSidebarWidth - 2 * Spacing.s8
            var found: CGFloat?
            var layers = [window.layer]
            while let layer = layers.popLast() {
                layers.append(contentsOf: layer.sublayers ?? [])
                let shown = layer.presentation() ?? layer
                guard abs(shown.bounds.width - width) < 0.5, shown.bounds.height > 300, !layer.isHidden, layer.opacity > 0 else { continue }
                let frame = shown.convert(shown.bounds, to: window.layer.presentation() ?? window.layer)
                guard frame.maxX > 0 else { continue }
                found = max(found ?? frame.maxX, frame.maxX)
            }
            return found
        }

        /// The menus' identities on screen: one per sidebar drawn.
        static func sidebarLandings(in window: UIWindow) -> [CGRect] {
            AccessibilityTree.elements(in: window) { _ in true }
                .filter { element in
                    let getter = #selector(getter: UIAccessibilityIdentification.accessibilityIdentifier)
                    guard element.responds(to: getter) else { return false }
                    return element.perform(getter)?.takeUnretainedValue() as? String == "library-landing"
                }
                .map { AccessibilityTree.frame(of: $0, in: window) }
                .filter { $0.width > 1 && $0.intersects(window.bounds.insetBy(dx: 1, dy: 1)) }
        }

        /// The deepest navigation stack shown.
        static func topStack(in window: UIWindow) -> UINavigationController? {
            var best: UINavigationController?
            var controllers = window.rootViewController.map { [$0] } ?? []
            while let next = controllers.popLast() {
                if let nav = next as? UINavigationController, nav.viewIfLoaded?.window != nil,
                   nav.viewControllers.count > (best?.viewControllers.count ?? 0) {
                    best = nav
                }
                controllers.append(contentsOf: next.children)
                if let presented = next.presentedViewController { controllers.append(presented) }
            }
            return best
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

/// A count a test's closures can bump.
@MainActor
private final class Counter {
    var value = 0
}
