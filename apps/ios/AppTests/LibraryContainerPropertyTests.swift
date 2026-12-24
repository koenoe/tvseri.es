import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The Library container's rules (`LibraryNavigation`, `LibraryColumns`)
/// over generated runs of toggles, folds, picks, pushes and Backs: the bugs
/// of 9–11 Dec in BUG-INVENTORY-11DEC.md marked "after the columns rebuild",
/// grouped by the one invariant each broke. Seeded, so a failure reproduces.
@MainActor
struct LibraryContainerPropertyTests {
    enum Step: CaseIterable {
        case toggle, fold, pick, push, pop, popToRoot
    }

    /// At most one menu shows (beside, over the page held tall, or closed),
    /// none under a push, and the identity is in the bar exactly where the
    /// menu isn't; a modal menu covers only your page; a fold keeps the
    /// page, the pushes and the open-wide choice and puts an overlay away; a
    /// pick shows its page with nothing pushed and the menu away. 400 runs
    /// of 30 steps.
    @Test func everyStepKeepsOneMenuAndAFoldKeepsThePlace() {
        var random = SeededGenerator(seed: 0x11B_C011)
        let pages: [LibraryDestination] = [.overview, .watching, .watchlist, .history, .calendar, .circle]
        for run in 0..<400 {
            let navigation = LibraryNavigation(selection: random.pick([nil] + pages.map(Optional.some)))
            navigation.adopt(random.pick([.collapsed, .slideOver, .sideBySide]))
            for step in 0..<30 {
                let where_ = "run \(run) step \(step)"
                let before = (selection: navigation.shown, pushed: navigation.path.count, hidden: navigation.panelHiddenWide)
                switch random.pick(Step.allCases) {
                case .toggle:
                    // The menu button is on your page's bar, never a push's.
                    guard navigation.path.isEmpty else { continue }
                    let shown = navigation.menuShown
                    navigation.toggleMenu()
                    #expect(navigation.menuShown != shown, "\(where_): the menu button changed nothing")
                case .fold:
                    let next = random.pick([LibraryNavigation.Layout.collapsed, .slideOver, .sideBySide])
                    let moved = next != navigation.layout
                    navigation.adopt(next)
                    #expect(navigation.shown == before.selection && navigation.path.count == before.pushed, "\(where_): a fold changed the place")
                    #expect(navigation.panelHiddenWide == before.hidden, "\(where_): a fold changed the open-wide choice")
                    if moved { #expect(!navigation.menuCoversPage, "\(where_): a fold left a menu over the page") }
                case .pick:
                    let page = random.pick(pages)
                    navigation.select(page)
                    #expect(navigation.shown == page && navigation.path.isEmpty && !navigation.menuCoversPage, "\(where_): a pick of \(page)")
                    #expect(navigation.panelHiddenWide == before.hidden, "\(where_): a pick changed the open-wide choice")
                case .push:
                    navigation.path.append(DemoRecordedSeries.stickID)
                    #expect(!navigation.menuCoversPage, "\(where_): a menu over a pushed page")
                case .pop:
                    if !navigation.path.isEmpty { navigation.path.removeLast() }
                case .popToRoot:
                    navigation.popToRoot()
                    #expect(navigation.path.isEmpty)
                }
                // One menu: the sidebar beside the page, or one over it.
                let beside = navigation.layout == .sideBySide && !navigation.panelHiddenWide
                let menus = (beside ? 1 : 0) + (navigation.isMenuOverPage ? 1 : 0) + (navigation.isClosedMenuOpen ? 1 : 0)
                #expect(menus <= 1, "\(where_): \(menus) menus")
                #expect(navigation.menuShown == (menus == 1), "\(where_): menuShown \(navigation.menuShown), \(menus) menus")
                // The modal menu covers your page only, in held tall and closed.
                #expect(!navigation.menuCoversPage || (navigation.path.isEmpty && navigation.layout != .sideBySide), "\(where_): a modal menu over a push or open wide")
                // The identity is in the bar exactly where the menu isn't.
                #expect(navigation.identityInBar(in: navigation.layout) == !navigation.menuShown, "\(where_): the identity in the bar and in the menu")
            }
        }
    }

    /// A fold to the pose it's already in writes nothing a view reads (the
    /// Duo froze folding on Overview, d722300c9): no observer hears it, in
    /// any state.
    @Test func aFoldToTheSamePoseNotifiesNoOne() {
        var random = SeededGenerator(seed: 0xF01D)
        for _ in 0..<200 {
            let navigation = LibraryNavigation(selection: random.pick([.overview, .history, .calendar]), panelHiddenWide: random.pick([true, false]))
            let layout = random.pick([LibraryNavigation.Layout.collapsed, .slideOver, .sideBySide])
            navigation.adopt(layout)
            if random.pick([true, false]) { navigation.toggleMenu() }
            let heard = Heard()
            withObservationTracking {
                _ = navigation.layout
                _ = navigation.menuShown
                _ = navigation.isMenuOverPage
                _ = navigation.isClosedMenuOverPage
                _ = navigation.panelHiddenWide
                _ = navigation.shown
            } onChange: {
                heard.value = true
            }
            navigation.adopt(layout)
            #expect(!heard.value, "a fold to \(layout) notified")
        }
    }
}

/// Whether an observer heard a change; written once, on the main thread.
private final class Heard: @unchecked Sendable {
    var value = false
}

extension WindowSuites {
    /// The Library container drawn, over generated runs with the system's
    /// own animations (`LibraryRoot` with members' Libraries on its stack,
    /// as the shell wires it).
    @MainActor
    struct LibraryContainerWindowPropertyTests {
        private typealias Sidebar = WindowSuites.LibraryStaticSidebarTests

        private struct Host: View {
            let members: MemberLibraries
            @Bindable var yours: LibraryNavigation

            var body: some View {
                LibraryRoot(navigation: yours).memberLibraries(members, path: $yours.path)
            }
        }

        enum Act: CaseIterable {
            case toggle, fold, pick, pushMember, pushSeries, back
        }

        /// Never two sidebars (MORNING-11DEC 20:0x and 20:1x, 037d46a42,
        /// 0ea55a4db), and a fold never builds the Library again
        /// (b87c01e73): seeded runs of toggles, folds, picks, pushes of a
        /// member and of a series, and the system's animated Back, each
        /// landing after 0 to 24 frames, mid transition as often as not.
        /// Every frame: no two sidebars side by side on screen. At rest:
        /// exactly the sidebar the top page has (yours as its menu says, a
        /// member's open wide, none on a series), the stack as long as the
        /// path, and the Library's root page the one it started with.
        @Test(arguments: [UInt64(0x5EED_0001), 0x5EED_0002, 0x5EED_0003, 0x5EED_0004])
        func neverTwoSidebarsInAnyInterleaving(_ seed: UInt64) async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.clearMounted()
            var random = SeededGenerator(seed: seed)
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let path = Binding { yours.path } set: { yours.path = $0 }
            var pose = random.pick(SnapshotWindow.all)
            let window = try SnapshotWindow.show(Host(members: members, yours: yours).environment(model), in: pose)
            defer { window.isHidden = true }
            await Self.settle()
            let root = try #require(NavigationBars.deepestStack(in: window)?.viewControllers.first, "no Library stack")
            var misses: [String] = []
            var log: [String] = []

            func checkAtRest(_ label: String) async {
                await Self.settle()
                let stack = NavigationBars.deepestStack(in: window)
                if stack?.viewControllers.first !== root { misses.append("\(label): the Library's root page was built again") }
                if let count = stack?.viewControllers.count, count != yours.path.count + 1 {
                    misses.append("\(label): \(count) pages on the stack, the path \(yours.path.count)")
                }
                let topMember = members.entries.last.map { $0.depth == yours.path.count - 1 } ?? false
                let expected = yours.path.isEmpty ? (yours.menuShown ? 1 : 0) : (topMember && pose.name == SnapshotWindow.wide.name ? 1 : 0)
                let drawn = LibraryMenus.labels(in: window)
                let sidebars = LibraryMenus.frames(in: window)
                if sidebars.count != expected { misses.append("\(label): \(sidebars.count) sidebars \(sidebars) \(drawn), \(expected) expected") }
                if !yours.path.isEmpty, drawn.contains(where: { !$0.localizedCaseInsensitiveContains("mara") }) {
                    misses.append("\(label): your sidebar over a pushed page")
                }
                // Every Library page, yours or a member's, keeps its menu
                // button (da345e6a6, bcc2ba1ba); a series has none.
                let library = yours.path.isEmpty || topMember
                let button = ToolbarItems.pageBar(in: window).contains { $0.label.hasSuffix(" menu") }
                if button != library { misses.append("\(label): the menu button \(button ? "on" : "off") the bar of \(library ? "a Library page" : "a series")") }
            }

            for step in 0..<14 {
                let act = random.pick(Act.allCases)
                switch act {
                case .toggle:
                    guard yours.path.isEmpty else { continue }
                    withAnimation(.default) { yours.toggleMenu() }
                case .fold:
                    pose = random.pick(SnapshotWindow.all.filter { $0.name != pose.name })
                    window.frame = CGRect(origin: .zero, size: pose.size)
                    window.layoutIfNeeded()
                case .pick:
                    guard yours.path.isEmpty else { continue }
                    yours.select(random.pick([.watching, .history, .calendar, .circle, .overview]))
                case .pushMember:
                    guard yours.path.count < 3 else { continue }
                    members.open("mara", at: random.pick([.watching, .overview]), signedIn: true, on: path)
                case .pushSeries:
                    guard yours.path.count < 3 else { continue }
                    yours.path.append(SeriesRoute(id: 153312, source: "library", zoom: false))
                case .back:
                    guard !yours.path.isEmpty else { continue }
                    NavigationBars.deepestStack(in: window)?.popViewController(animated: true)
                }
                let label = "seed \(seed) step \(step) \(act) \(pose.name)"
                log.append(label)
                for frame in 0..<Int.random(in: 0...24, using: &random) {
                    await SnapshotWindow.frames(1)
                    let pair = Self.sideBySide(LibraryMenus.frames(in: window), in: window)
                    if let pair { misses.append("\(label) frame \(frame): two sidebars side by side \(pair)") }
                }
                if random.pick([true, false]) { await checkAtRest(label) }
                if misses.count > 3 { break }
            }
            await checkAtRest("seed \(seed) end")
            #expect(misses.isEmpty, "\(misses.prefix(4).joined(separator: "; ")) — run: \(log.joined(separator: ", "))")
        }

        /// Two sidebars wholly on screen at one level, one beside the other.
        private static func sideBySide(_ landings: [CGRect], in window: UIWindow) -> (CGRect, CGRect)? {
            let whole = landings.filter { window.bounds.insetBy(dx: -1, dy: -1).contains($0) }
            for (index, one) in whole.enumerated() {
                for other in whole[(index + 1)...] where abs(one.minY - other.minY) < 2 && (one.maxX <= other.minX || other.maxX <= one.minX) {
                    return (one, other)
                }
            }
            return nil
        }

        /// A member's menu over their page is modal as yours is (12 Dec,
        /// one rule in every pose): held tall and closed, none of their
        /// page's actions (Follow, Filter) is on the bar while it shows, and
        /// they come back when it goes.
        @Test(arguments: [SnapshotWindow.tall, SnapshotWindow.closed])
        func aMembersMenuOverThePageTakesTheirActionsOffTheBar(_ pose: SnapshotWindow.Pose) async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.clearMounted()
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let path = Binding { yours.path } set: { yours.path = $0 }
            let pose = pose.name == "tall" ? SnapshotWindow.tall : SnapshotWindow.closed
            let window = try SnapshotWindow.show(Host(members: members, yours: yours).environment(model), in: pose)
            defer { window.isHidden = true }
            await Self.settle()
            members.open("mara", at: .watching, signedIn: true, on: path)
            await Self.settle()
            let pageActions = { ToolbarItems.pageBar(in: window).map(\.label).filter { !$0.hasSuffix(" menu") && $0 != "Settings" && !$0.hasPrefix("@") } }
            #expect(await SnapshotWindow.frames(until: { !pageActions().isEmpty }, limit: 300), "\(pose.name): mara's page shows no actions")
            let shown = pageActions()
            let theirs = try #require(members.entries.last?.navigation)
            theirs.toggleMenu()
            await Self.settle()
            #expect(theirs.menuCoversPage, "\(pose.name): their menu isn't over the page")
            #expect(pageActions().isEmpty, "\(pose.name): \(pageActions()) on the bar under their menu")
            theirs.toggleMenu()
            await Self.settle()
            #expect(pageActions() == shown, "\(pose.name): \(pageActions()) after their menu went, \(shown) before")
        }

        enum Cover: String, CaseIterable, CustomTestStringConvertible {
            case series, member, seriesOverMember
            var testDescription: String { rawValue }
        }

        /// Open wide, Back reveals the page as it was: the sidebar of the
        /// page underneath (yours, or the member's under their series) is on
        /// screen and drawn on every frame of the system's animated pop, from
        /// the first (MORNING-11DEC 21:2x, 14d46c395, be4958665).
        @Test(arguments: Cover.allCases)
        func theSidebarIsOnScreenOnEveryFrameOfBack(_ cover: Cover) async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.clearMounted()
            let yours = LibraryNavigation(selection: .watching)
            let members = MemberLibraries()
            let path = Binding { yours.path } set: { yours.path = $0 }
            let window = try SnapshotWindow.show(Host(members: members, yours: yours).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            await Self.settle()
            if cover != .series {
                members.open("mara", at: .watching, signedIn: true, on: path)
                await Self.settle()
            }
            if cover != .member {
                yours.path.append(SeriesRoute(id: 153312, source: "library", zoom: false))
                await Self.settle()
            }
            await SnapshotWindow.frames(30)
            let theirs = cover == .seriesOverMember
            NavigationBars.deepestStack(in: window)?.popViewController(animated: true)
            var missing: [String] = []
            for frame in 0..<45 {
                await SnapshotWindow.frames(1)
                let labels = LibraryMenus.labels(in: window)
                let revealed = labels.contains { $0.localizedCaseInsensitiveContains("mara") == theirs }
                if !revealed { missing.append("\(frame): \(labels)") }
                // Yours stays under theirs through the whole pop (owner, 11 Dec).
                if theirs, labels.contains(where: { !$0.localizedCaseInsensitiveContains("mara") }) { missing.append("\(frame): yours too, \(labels)") }
                if Sidebar.cardMaxX(in: window) == nil { missing.append("\(frame): no card drawn") }
            }
            #expect(missing.isEmpty, "\(cover): the wrong sidebar on frames \(missing.prefix(6))")
        }

        /// Open wide, the menu button toggled at random moments, as often mid
        /// animation as not, on History, Calendar or Watching. Every frame as
        /// drawn: the page never sits beside more ground than at rest, so
        /// never beside an empty band nor frozen beside a sidebar already
        /// gone (a1af05d64); its leading edge moves toward its rest, never a
        /// step back, and its title rises or drops with it, never after it
        /// (492c7dba2, MORNING-11DEC 21:4x); Calendar's form swap is at once
        /// by design, so only the band holds it.
        @Test(arguments: [UInt64(0x7066_0001), 0x7066_0002, 0x7066_0003])
        func theToggleNeverLeavesABandNorJumps(_ seed: UInt64) async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            var random = SeededGenerator(seed: seed)
            let page = random.pick([LibraryDestination.history, .calendar, .watching])
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: page)
            let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600), "no page")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
            await SnapshotWindow.frames(10)
            let open = try #require(Sidebar.firstInk(in: window), "\(page): nothing drawn")
            let top = try #require(SnapshotFrames.frames["library-page-top"]?.minY, "\(page): no page top")
            var misses: [String] = []
            var rests = [open.ink - open.edge]
            // The page's title never leaves its height, on any frame.
            func level(_ at: String) {
                if let now = SnapshotFrames.frames["library-page-top"]?.minY, abs(now - top) > 0.5 {
                    misses.append("\(at): the page's top at \(now), \(top) at rest")
                }
            }
            // Two toggles left to settle, frame by frame as drawn: the
            // page's leading edge only ever moves toward its rest, never a
            // step back, and its title moves up or down with it, never after
            // it (beside the sidebar the first line is level with its bar).
            var from = open
            for pass in 0..<2 {
                withAnimation(.default) { navigation.toggleMenu() }
                var drawn: [(ink: CGFloat, top: CGFloat?)] = []
                for frame in 0..<45 {
                    await SnapshotWindow.frames(1)
                    level("\(page) settle \(pass) frame \(frame)")
                    if let now = Sidebar.firstInk(in: window) { drawn.append((now.ink, now.top)) }
                }
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
                await SnapshotWindow.frames(10)
                let rest = try #require(Sidebar.firstInk(in: window), "\(page): nothing drawn at rest")
                rests.append(rest.ink - rest.edge)
                // Calendar swaps its form and raises or drops its title in one
                // frame, unanimated, by design (`LibraryCalendarPage`: the
                // owner's recording of the animated swap, 11 Dec); the band
                // still holds it.
                guard page != .calendar else {
                    from = rest
                    continue
                }
                let towards: CGFloat = rest.ink > from.ink ? 1 : -1
                for (index, pair) in zip(drawn, drawn.dropFirst()).enumerated() where (pair.1.ink - pair.0.ink) * towards < -2 {
                    misses.append("\(page) settle \(pass) frame \(index + 1): the page stepped back from \(pair.0.ink) to \(pair.1.ink)")
                }
                if let top0 = from.top, let top1 = rest.top, abs(top1 - top0) > 4, abs(rest.ink - from.ink) > 40 {
                    for (frame, now) in drawn.enumerated() {
                        guard let top = now.top else { continue }
                        let across = (now.ink - from.ink) / (rest.ink - from.ink)
                        let down = (top - top0) / (top1 - top0)
                        if abs(across - down) > 0.25 {
                            misses.append("\(page) settle \(pass) frame \(frame): the page \(Int(across * 100))% across, its title \(Int(down * 100))% of the way")
                        }
                    }
                }
                Measures.record("toggle title \(page) \(pass): \(drawn.map { "\(Int($0.ink)):\($0.top.map { String(Int($0)) } ?? "-")" }.joined(separator: " "))")
                from = rest
            }
            let widest = rests.max() ?? 0
            // Then toggles at random moments, as often mid animation as not.
            for toggle in 0..<8 {
                withAnimation(.default) { navigation.toggleMenu() }
                for frame in 0..<Int.random(in: 2...40, using: &random) {
                    await SnapshotWindow.frames(1)
                    let at = "\(page) toggle \(toggle) frame \(frame)"
                    level(at)
                    if let now = Sidebar.firstInk(in: window), now.ink - now.edge > widest + 6 {
                        misses.append("\(at): \(now.ink - now.edge) pt of ground, \(widest) at rest")
                    }
                }
                if misses.count > 4 { break }
            }
            Measures.record("toggle \(page): at rest \(rests)")
            #expect(misses.isEmpty, "seed \(seed): \(misses.prefix(5).joined(separator: "; "))")

            // The bar never minimises on scroll (ebe15d3c1): the menu button
            // stays where it was with the page scrolled down.
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
            let menu = { AccessibilityTree.element(labelled: navigation.panelHiddenWide ? "Show menu" : "Hide menu", in: window).map { AccessibilityTree.frame(of: $0, in: window) } }
            let still = try #require(menu(), "\(page): no menu button")
            if let scroll = LibraryFoldTests.pageScroll(in: window) {
                LibraryFoldTests.drag(scroll, to: CGPoint(x: 0, y: min(400, scroll.contentSize.height - scroll.bounds.height)))
                await SnapshotWindow.frames(40)
                #expect(menu() == still, "\(page): the menu button at \(String(describing: menu())) scrolled, \(still) at the top")
            }
        }

        private static func settle() async {
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames })
            await SnapshotWindow.frames(20)
        }
    }
}
