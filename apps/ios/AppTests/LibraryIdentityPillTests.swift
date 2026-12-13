import Core
import SwiftUI
import Testing
import UIKit
import QuartzCore
@testable import tvseries

/// The pill's line: a member's only from their profile, yours from a shelf
/// too; a member who follows you says so first.
@MainActor
struct LibraryIdentityPillLineTests {
    private func identity(owner: Bool, followsYou: Bool = false) -> ProfileIdentity {
        ProfileIdentity(
            createdAt: "", episodesCount: 5361, finishedCount: 190, followersCount: 2,
            following: nil, followingCount: 3, followsYou: followsYou, id: "", isDayZero: false,
            isOwner: owner, username: owner ? "koen" : "beth", watchesOn: [], watchesOnExtra: 0
        )
    }

    @Test func yoursIsTheCompactLineFromAnyAnswer() {
        let you = identity(owner: true)
        #expect(LibraryIdentityPill.subtitle(identity: you, compact: you, owner: true, wholeLine: true) == "5,361 episodes · 190 finished")
        #expect(LibraryIdentityPill.subtitle(identity: nil, compact: you, owner: true, wholeLine: true) == "5,361 episodes · 190 finished")
        #expect(LibraryIdentityPill.subtitle(identity: nil, compact: nil, owner: true, wholeLine: true) == nil)
    }

    @Test func aMembersWaitsForTheirProfile() {
        let beth = identity(owner: false, followsYou: true)
        #expect(LibraryIdentityPill.subtitle(identity: nil, compact: beth, owner: false, wholeLine: true) == nil, "a shelf's counts for a member")
        #expect(LibraryIdentityPill.subtitle(identity: beth, compact: beth, owner: false, wholeLine: true) == "Follows you · 2 followers")
        let notFollowing = identity(owner: false)
        #expect(LibraryIdentityPill.subtitle(identity: notFollowing, compact: notFollowing, owner: false, wholeLine: true) == "5,361 episodes · 190 finished")
    }
}

extension WindowSuites {
    /// The identity pill (owner, 11 Dec, after Slack's top bar): beside the
    /// menu button wherever the menu isn't on screen, on the landing and on
    /// every page; a tap opens the landing. The menu's foot carries the
    /// identity's details. The landing has no header of its own.
    @MainActor
    struct LibraryIdentityPillTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        /// Whether the bar shows a pill (its item, by the handle it reads).
        private static func pill(in window: UIWindow) -> String? {
            ToolbarItems.shown(in: window).first { $0.label.hasPrefix("@") }?.label
        }

        /// The pill's whole label as VoiceOver reads it: "@handle, its line"
        /// once the line is in (the bar item's own title is the handle).
        private static func pillLine(_ username: String, in window: UIWindow) -> String? {
            AccessibilityTree.first(in: window) { $0.hasPrefix("@\(username),") }?.accessibilityLabel
        }

        /// Closed and held tall: on the landing and two pages, yours and a
        /// member's, with the handle and its line; open wide beside the
        /// sidebar, none.
        @Test func thePillNamesTheLibraryWhereTheMenuIsAway() async throws {
            AccessibilityTree.enable()
            var misses: [String] = []
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide] {
                for destination in [LibraryDestination.overview, .watchlist, .history] {
                    for member in [false, true] {
                        let model = DemoServices.model(.signedIn)
                        await model.refresh()
                        SnapshotFrames.frames = [:]
                        SnapshotFrames.clearMounted()
                        let navigation = LibraryNavigation(selection: destination)
                        let root: AnyView = member
                            ? AnyView(MemberLibrary(session: ProfileSession(username: "mara", region: "GB"), navigation: navigation).environment(model))
                            : AnyView(ShellView(initialTab: .library, library: navigation).environment(model))
                        let window = try SnapshotWindow.show(root, in: pose)
                        defer { window.isHidden = true }
                        let name = "\(pose.name) \(member ? "mara" : "alex") \(destination)"
                        let expected = "@mara, Follows you · 12 followers"
                        if pose.name == SnapshotWindow.wide.name {
                            await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 300)
                            await SnapshotWindow.frames(20)
                            if let pill = Self.pill(in: window) { misses.append("\(name): a pill beside the sidebar: \(pill)") }
                        } else {
                            let user = member ? "mara" : "alex"
                            let landed = await SnapshotWindow.frames(until: { Self.pill(in: window) != nil && Self.pillLine(user, in: window) != nil }, limit: 600)
                            if !landed {
                                misses.append("\(name): no pill with its line: \(ToolbarItems.describe(window))")
                            } else if let line = Self.pillLine(user, in: window), member ? line != expected : !line.hasSuffix(" finished") {
                                misses.append("\(name): the pill said \(line)")
                            }
                        }
                        if destination == .overview, SnapshotFrames.isShown("overview-identity", in: window.bounds) || SnapshotFrames.isShown("profile-header", in: window.bounds) && !SnapshotFrames.isShown("library-identity", in: window.bounds) {
                            misses.append("\(name): a header on the landing")
                        }
                    }
                }
            }
            #expect(misses.isEmpty, "\(misses.joined(separator: "; "))")
        }

        /// As Slack's: the handle over its line, both starting at the pill's
        /// leading padding, the pill hugging them up to its maximum.
        @Test func theLinesStartTogetherAtThePillsPadding() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(
                    MemberLibrary(session: ProfileSession(username: "mara", region: "GB"), navigation: LibraryNavigation(selection: .overview)).environment(model),
                    in: pose
                )
                defer { window.isHidden = true }
                let keys = ["identity-pill", "identity-pill-title", "identity-pill-line"]
                #expect(await SnapshotWindow.frames(until: { keys.allSatisfy { SnapshotFrames.isShown($0, in: window.bounds) } }, limit: 600), "\(pose.name): the pill never drew its line")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["identity-pill"] })
                let pill = try #require(SnapshotFrames.frames["identity-pill"])
                let title = try #require(SnapshotFrames.frames["identity-pill-title"])
                let line = try #require(SnapshotFrames.frames["identity-pill-line"])
                let inset = pill.minX + LibraryIdentityPillLabel.leadingPadding
                #expect(abs(title.minX - line.minX) < 0.5, "\(pose.name): the title at \(title.minX), the line at \(line.minX)")
                #expect(abs(title.minX - inset) < 0.5, "\(pose.name): the lines at \(title.minX), the pill's padding at \(inset)")
                #expect(title.maxY <= line.minY + 0.5, "\(pose.name): the title isn't over the line")
                #expect(abs(pill.height - LibraryIdentityPillLabel.height) < 0.5, "\(pose.name): the pill is \(pill.height) tall")
            }
        }

        /// A tap on the pill goes to the profile's landing in every pose it
        /// shows (owner, 11 Dec: no card), as the menu's identity does,
        /// without opening the menu.
        @Test func aTapOpensTheLanding() async throws {
            AccessibilityTree.enable()
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .watchlist)
                if pose.name == SnapshotWindow.wide.name { navigation.toggleMenu() }
                let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: pose)
                defer { window.isHidden = true }
                let pill = { AccessibilityTree.first(in: window) { $0.hasPrefix("@alex,") } }
                #expect(await SnapshotWindow.frames(until: { pill() != nil }, limit: 600), "\(pose.name): no pill")
                #expect(navigation.shown == .watchlist)

                #expect(pill()?.accessibilityActivate() == true, "\(pose.name): the pill isn't a button")
                #expect(await SnapshotWindow.frames(until: { navigation.shown == .overview }, limit: 180), "\(pose.name): the pill didn't open the landing")
                #expect(!navigation.menuOverPage, "\(pose.name): the pill opened the menu")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
                try save(window, name: "\(pose.name)-own-landing")
            }
        }

        /// The menu ends with the identity's details, scrolling in its card
        /// when it's short.
        @Test func theMenusFootHasTheIdentitysDetails() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .overview)
            let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600))
            navigation.toggleMenu()
            let rows = ["identity-since", "identity-circle", "identity-watches-on"]
            #expect(await SnapshotWindow.frames(until: { rows.allSatisfy { (SnapshotFrames.mounted[$0] ?? 0) > 0 } }, limit: 600), "the menu's details: \(rows.filter { (SnapshotFrames.mounted[$0] ?? 0) == 0 })")
            await SnapshotWindow.frames(40)
            if let menu = Self.menuScroll(in: window), menu.contentSize.height > menu.bounds.height {
                menu.setContentOffset(CGPoint(x: 0, y: menu.contentSize.height - menu.bounds.height + menu.adjustedContentInset.bottom), animated: false)
                await SnapshotWindow.frames(20)
                #expect(SnapshotFrames.isShown("library-identity-details", in: window.bounds), "the details never scrolled into the card")
                try save(window, name: "closed-own-menu-scrolled")
            }
        }

        /// The page's top as the menu comes and goes (owner, 11 Dec:
        /// alignment wins over holding still). Open wide it follows the bar:
        /// level with the sidebar's bar beside it, under the page's own bar
        /// (the menu button, the pill) without it. It moves once, with the
        /// column, never past either end, and is still once the column
        /// settles. Closed the menu slides over the page and nothing in it
        /// moves.
        @Test func thePagesTopFollowsTheBarOpenWideAndHoldsStillClosed() async throws {
            for pose in [SnapshotWindow.wide, SnapshotWindow.closed] {
                let wide = pose.name == SnapshotWindow.wide.name
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .watchlist)
                let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: pose)
                defer { window.isHidden = true }
                // The page's first line: its title.
                let top = { SnapshotFrames.frames["library-page-title"]?.minY }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-title", in: window.bounds) }, limit: 600), "\(pose.name): no page")
                await SnapshotWindow.frames(untilStill: top)
                var settled = [try #require(top())]
                for _ in 0..<2 {
                    let start = try #require(settled.last)
                    withAnimation(.default) { navigation.toggleMenu() }
                    var path: [CGFloat] = []
                    for _ in 0..<90 {
                        await SnapshotWindow.frames(1)
                        if let now = top() { path.append((now * 2).rounded() / 2) }
                    }
                    let end = try #require(path.last)
                    if wide {
                        #expect(abs(end - start) > 20, "wide: the page's top stayed at \(start) as the sidebar moved")
                        let range = min(start, end) - 0.5...max(start, end) + 0.5
                        let forward = zip(path, path.dropFirst()).allSatisfy { end > start ? $1 >= $0 - 0.5 : $1 <= $0 + 0.5 }
                        #expect(path.allSatisfy(range.contains) && forward, "wide: the page's top from \(start) to \(end) went back or past: \(path)")
                        #expect(path.suffix(30).allSatisfy { abs($0 - end) < 0.5 }, "wide: the page's top moved after the column settled: \(path)")
                    } else {
                        #expect(path.allSatisfy { abs($0 - start) < 0.5 }, "closed: the page's top left \(start) as the menu moved: \(path)")
                    }
                    settled.append(end)
                }
                #expect(abs(settled[2] - settled[0]) < 0.5, "\(pose.name): the page's top came back at \(settled[2]), not \(settled[0])")
            }
        }

        /// Open wide the pill steps out and in with the sidebar
        /// (`LibraryPillStep`, owner, 11 Dec): as the sidebar comes, the pill
        /// fades at once but its item holds the bar until it's gone, then the
        /// bar gives way; as the sidebar goes, the item joins the bar with the
        /// column change and the pill shows only once the sidebar has nearly
        /// cleared its place, never popping in whole as it starts.
        @Test func openWideThePillStepsWithTheSidebar() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .watchlist)
            let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            let top = { SnapshotFrames.frames["library-page-title"]?.minY }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-title", in: window.bounds) }, limit: 600))
            await SnapshotWindow.frames(untilStill: top)
            let beside = try #require(top())
            await SnapshotWindow.frames(60)

            /// Each frame's time since the toggle, the page's top, whether
            /// the pill's item is in the bar and whether the pill shows.
            typealias Sample = (t: Double, top: CGFloat, item: Bool, shown: Bool)
            func follow() async -> [Sample] {
                let start = CACurrentMediaTime()
                var path: [Sample] = []
                while CACurrentMediaTime() - start < 1.2 {
                    await SnapshotWindow.frames(1)
                    path.append((CACurrentMediaTime() - start, top() ?? .nan, !navigation.pillItemHidden(in: .sideBySide), navigation.pillShown(in: .sideBySide)))
                }
                return path
            }
            func describe(_ path: [Sample]) -> String {
                path.map { String(format: "%.2f:%.0f%@%@", $0.t, $0.top, $0.item ? "i" : "", $0.shown ? "+" : "") }.joined(separator: " ")
            }

            // The sidebar goes: the pill's item joins the bar with the
            // column; the pill waits for the sidebar to clear its place.
            withAnimation(.default) { navigation.toggleMenu() }
            let arriving = await follow()
            let underBar = try #require(arriving.last?.top)
            #expect(underBar > beside + 20, "the page never went under the bar: \(describe(arriving))")
            #expect(arriving.allSatisfy { $0.item }, "the pill's item wasn't in the bar with the column: \(describe(arriving))")
            #expect(arriving.filter { $0.t < LibraryPillStep.arrivalDelay - 0.03 }.allSatisfy { !$0.shown }, "the pill showed before the sidebar cleared: \(describe(arriving))")
            #expect(arriving.last?.shown == true, "the pill never came: \(describe(arriving))")
            await SnapshotWindow.frames(60)

            // The sidebar comes: the pill fades at once, its item leaves the
            // bar once it has gone, and the page reaches the sidebar's bar.
            withAnimation(.default) { navigation.toggleMenu() }
            let leaving = await follow()
            #expect(leaving.allSatisfy { !$0.shown }, "the pill didn't start to fade with the sidebar: \(describe(leaving))")
            #expect(leaving.filter { $0.t < LibraryPillStep.leaveDuration - 0.03 }.allSatisfy { $0.item }, "the pill's item left before it faded: \(describe(leaving))")
            #expect(leaving.last?.item == false, "the pill's item never left the bar: \(describe(leaving))")
            #expect(abs((leaving.last?.top ?? 0) - beside) < 0.5, "the page didn't return level with the sidebar's bar: \(describe(leaving))")
            await SnapshotWindow.frames(60)
        }

        /// Open wide beside the sidebar, the page's first line is level with
        /// the sidebar's bar (owner, 11 Dec): the landing's first head is
        /// centred on the menu button's and Settings' circles, and a page's
        /// title starts at the head's top. With a status bar's inset too, as
        /// on the device.
        @Test func openWideTheFirstLineIsLevelWithTheSidebarsBar() async throws {
            AccessibilityTree.enable()
            var misses: [String] = []
            var yours: [LibraryDestination: (line: CGFloat, button: CGFloat)] = [:]
            for insets in [UIEdgeInsets?.none, UIEdgeInsets(top: 32, left: 0, bottom: 0, right: 0)] {
                var headTop: CGFloat?
                for destination in [LibraryDestination.overview, .watchlist, .calendar] {
                    let model = DemoServices.model(.signedIn)
                    await model.refresh()
                    SnapshotFrames.frames = [:]
                    SnapshotFrames.clearMounted()
                    let window = try SnapshotWindow.show(
                        ShellView(initialTab: .library, library: LibraryNavigation(selection: destination)).environment(model),
                        in: SnapshotWindow.wide,
                        systemInsets: insets
                    )
                    defer { window.isHidden = true }
                    let key = destination == .overview ? "overview-first-head" : "library-page-title"
                    let name = "\(destination)\(insets == nil ? "" : " under a status bar")"
                    guard await SnapshotWindow.frames(until: { SnapshotFrames.isShown(key, in: window.bounds) && AccessibilityTree.element(labelled: "Hide menu", in: window) != nil }, limit: 600) else {
                        misses.append("\(name): no \(key) or menu button")
                        continue
                    }
                    await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames[key] })
                    let line = try #require(SnapshotFrames.frames[key])
                    let button = try #require(AccessibilityTree.element(labelled: "Hide menu", in: window).map { AccessibilityTree.frame(of: $0, in: window) })
                    let settings = try #require(AccessibilityTree.element(labelled: "Settings", in: window).map { AccessibilityTree.frame(of: $0, in: window) })
                    if abs(button.midY - settings.midY) > 1 { misses.append("\(name): the menu button at \(button.midY), Settings at \(settings.midY)") }
                    if destination == .overview {
                        headTop = line.minY
                        if abs(line.midY - button.midY) > 2 { misses.append("\(name): the head's centre at \(line.midY), the circles' at \(button.midY)") }
                    } else if let headTop, abs(line.minY - headTop) > 1 {
                        misses.append("\(name): the title starts at \(line.minY), the landing's head at \(headTop)")
                    }
                    if insets == nil {
                        yours[destination] = (line.minY, button.midY)
                    }
                }
            }

            // A member's Library beside their sidebar, by the same rule
            // (owner, 11 Dec: @edw1n's Calendar title sat 68 pt under yours):
            // their menu button where yours is, their page's first line
            // where yours starts. Their landing opens on the match card, no
            // head: the card starts where your landing's head does.
            for destination in [LibraryDestination.overview, .watchlist, .calendar] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(
                    MemberLibrary(session: ProfileSession(username: "mara"), navigation: LibraryNavigation(selection: destination)).environment(model),
                    in: SnapshotWindow.wide
                )
                defer { window.isHidden = true }
                let key = destination == .overview ? "overview-main" : "library-page-title"
                let name = "mara's \(destination)"
                guard await SnapshotWindow.frames(until: { SnapshotFrames.isShown(key, in: window.bounds) && AccessibilityTree.element(labelled: "Hide menu", in: window) != nil }, limit: 600) else {
                    misses.append("\(name): no \(key) or menu button")
                    continue
                }
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames[key] })
                try save(window, name: "top-wide-member-\(destination)")
                let line = try #require(SnapshotFrames.frames[key])
                let button = try #require(AccessibilityTree.element(labelled: "Hide menu", in: window).map { AccessibilityTree.frame(of: $0, in: window) })
                guard let mine = yours[destination], let head = yours[.overview] else { continue }
                if abs(button.midY - mine.button) > 1 { misses.append("\(name): the menu button at \(button.midY), yours at \(mine.button)") }
                if abs(line.minY - head.line) > 1 { misses.append("\(name): the first line starts at \(line.minY), your landing's head at \(head.line)") }
            }
            #expect(misses.isEmpty, "\(misses.joined(separator: "; "))")
        }

        /// The Library's top bar, scrolled, in every pose, yours and a
        /// member's alike: no bar backdrop, and a soft progressive blur at
        /// its edge whenever the identity pill is visible (!sidebarBeside);
        /// beside the sidebar no edge at all, so the page's first line stays
        /// crisp.
        @Test func theTopBarHasNoBackdropAndASoftEdgeWhenScrolled() async throws {
            let cases: [(SnapshotWindow.Pose, LibraryDestination, Bool, Bool, Bool, String)] = [
                (SnapshotWindow.closed, .calendar, false, false, false, "closed"),
                (SnapshotWindow.tall, .calendar, false, false, false, "tall"),
                (SnapshotWindow.wide, .calendar, true, false, false, "wide-hidden"),
                (SnapshotWindow.wide, .calendar, false, false, true, "wide-beside"),
                (SnapshotWindow.closed, .watching, false, false, false, "closed-watching"),
                (SnapshotWindow.closed, .calendar, false, true, false, "closed-member"),
            ]
            for (pose, destination, hideSidebar, member, sidebarBeside, name) in cases {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: destination)
                if hideSidebar { navigation.toggleMenu() }
                let root: AnyView = member
                    ? AnyView(MemberLibrary(session: ProfileSession(username: "mara"), navigation: navigation).environment(model))
                    : AnyView(ShellView(initialTab: .library, library: navigation).environment(model))
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                _ = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600)
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
                let scroll = try #require(SnapshotWindow.primaryScroll(in: window), "\(name): no scroll view")
                scroll.contentOffset.y = scroll.adjustedContentInset.top + 220
                await SnapshotWindow.frames(30)
                try save(window, name: "scrolled-\(name)")
                if sidebarBeside {
                    #expect(scroll.topEdgeEffect.isHidden, "\(name): top scroll-edge effect should stay hidden beside the sidebar")
                } else {
                    Self.expectSoftEdge(scroll, name)
                }
                Self.expectNoBarBackdrop(in: window, name)
            }
        }

        /// Closed, your menu over the page scrolls under its own bar (the
        /// menu button and Settings) with the same soft edge and no backdrop.
        @Test func theClosedMenusBarHasTheSameSoftEdgeWhenScrolled() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .overview)
            let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600)
            navigation.toggleMenu()
            // The details sit at the menu's foot, under the fold closed.
            #expect(await SnapshotWindow.frames(until: { (SnapshotFrames.mounted["library-identity-details"] ?? 0) > 0 }, limit: 600), "the menu never opened")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-identity-details"] })
            let scroll = try #require(Self.menuScroll(in: window), "no menu scroll")
            scroll.contentOffset.y = scroll.adjustedContentInset.top + 120
            await SnapshotWindow.frames(30)
            try save(window, name: "scrolled-closed-menu")
            Self.expectSoftEdge(scroll, "closed menu")
            Self.expectNoBarBackdrop(in: window, "closed menu")
        }

        private static func expectSoftEdge(_ scroll: UIScrollView, _ name: String) {
            #expect(!scroll.topEdgeEffect.isHidden, "\(name): soft top scroll-edge blur should be active behind the bar")
            #expect(scroll.topEdgeEffect.style == .soft, "\(name): expected soft scroll-edge style behind the bar, got \(scroll.topEdgeEffect.style)")
        }

        /// No navigation bar on screen draws a backdrop of its own.
        private static func expectNoBarBackdrop(in window: UIWindow, _ name: String) {
            let bars = NavigationBars.shown(in: window)
            #expect(!bars.isEmpty, "\(name): no navigation bar on screen")
            for bar in bars {
                let backdrop = NavigationBars.backdrop(of: bar).map { String(describing: type(of: $0)) }
                #expect(backdrop.isEmpty, "\(name): the bar draws a backdrop: \(backdrop)")
            }
        }

        /// The owner's before-and-after pictures: a member's landing and
        /// Watchlist, their Library pushed on yours closed (Back and the
        /// pill), and a long handle's truncation.
        @Test func pictures() async throws {
            AccessibilityTree.enable()
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall] {
                for (username, destination) in [("mara", LibraryDestination.overview), ("mara", .watchlist), ("honorable-hummingbird-000", .overview)] {
                    let model = DemoServices.model(.signedIn)
                    await model.refresh()
                    let window = try SnapshotWindow.show(
                        MemberLibrary(session: ProfileSession(username: username, region: "GB"), navigation: LibraryNavigation(selection: destination)).environment(model),
                        in: pose
                    )
                    defer { window.isHidden = true }
                    _ = await SnapshotWindow.frames(until: { Self.pillLine(username, in: window) != nil }, limit: 600)
                    await SnapshotWindow.frames(60)
                    try save(window, name: "\(pose.name)-\(username == "mara" ? "member" : "long-handle")-\(destination)")
                }
            }
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let navigation = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let path = Binding { navigation.path } set: { navigation.path = $0 }
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).memberLibraries(members, path: path).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(60)
            members.open("mara", signedIn: true, on: path)
            _ = await SnapshotWindow.frames(until: { Self.pillLine("mara", in: window) != nil }, limit: 600)
            await SnapshotWindow.frames(60)
            try save(window, name: "closed-member-pushed")
        }

        /// The page's top, measured in each form (owner, 11 Dec: open wide
        /// beside the sidebar the page's first line is level with the
        /// sidebar's bar): the menu button's and Settings' circles, the
        /// landing's first head, a page's title. Pictures to SNAPSHOT_DIR.
        @Test func theTopsPictures() async throws {
            AccessibilityTree.enable()
            var lines: [String] = []
            let cases: [(SnapshotWindow.Pose, LibraryDestination, Bool, String)] = [
                (SnapshotWindow.wide, .overview, false, "wide-beside-landing"),
                (SnapshotWindow.wide, .watchlist, false, "wide-beside-watchlist"),
                (SnapshotWindow.wide, .calendar, false, "wide-beside-calendar"),
                (SnapshotWindow.wide, .overview, true, "wide-hidden-landing"),
                (SnapshotWindow.wide, .watchlist, true, "wide-hidden-watchlist"),
                (SnapshotWindow.tall, .overview, false, "tall-landing"),
                (SnapshotWindow.tall, .calendar, false, "tall-calendar"),
                (SnapshotWindow.closed, .overview, false, "closed-landing"),
                (SnapshotWindow.closed, .watchlist, false, "closed-watchlist"),
            ]
            for (pose, destination, hidden, name) in cases {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: destination)
                if hidden { navigation.toggleMenu() }
                let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: pose)
                defer { window.isHidden = true }
                _ = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600)
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-page-top"] })
                await SnapshotWindow.frames(60)
                let tops = Self.tops(in: window, destination: destination)
                lines.append("\(name): \(tops.map { "\($0.key)=\($0.value)" }.sorted().joined(separator: " "))")
                try save(window, name: "top-\(name)")
            }
            if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                try lines.joined(separator: "\n").write(to: folder.appending(path: "top-measurements.txt"), atomically: true, encoding: .utf8)
            }
            print("TOPMEASURE\n\(lines.joined(separator: "\n"))")
        }

        /// The tops in the window: the menu button's and Settings' circles
        /// (centre and frame), the landing's first head, the page's title.
        private static func tops(in window: UIWindow, destination: LibraryDestination) -> [String: String] {
            func describe(_ rect: CGRect) -> String {
                String(format: "y%.1f-%.1f(mid %.1f)x%.1f", rect.minY, rect.maxY, rect.midY, rect.minX)
            }
            var found: [String: String] = [:]
            for label in ["Hide menu", "Show menu", "Settings"] {
                if let element = AccessibilityTree.element(labelled: label, in: window) { found[label] = describe(AccessibilityTree.frame(of: element, in: window)) }
            }
            if let head = AccessibilityTree.first(in: window, where: { $0.hasPrefix("Up next") }) {
                found["head"] = describe(AccessibilityTree.frame(of: head, in: window))
            }
            for key in ["library-page-top", "library-page-title", "overview-first-head", "overview-up-next"] {
                if let frame = SnapshotFrames.frames[key] { found[key] = describe(frame) }
            }
            return found
        }

        /// The menu's own scroll: the one holding its details.
        private static func menuScroll(in window: UIWindow) -> UIScrollView? {
            guard let details = SnapshotFrames.frames["library-identity-details"] else { return nil }
            var views: [UIView] = [window]
            while let view = views.popLast() {
                if let scroll = view as? UIScrollView {
                    let frame = scroll.convert(scroll.bounds, to: window)
                    if frame.minX <= details.minX, frame.maxX >= details.maxX, frame.width < window.bounds.width / 2 + 200 {
                        return scroll
                    }
                }
                views.append(contentsOf: view.subviews)
            }
            return nil
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "identity-pill-\(name).png"))
        }
    }
}
