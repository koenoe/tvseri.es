import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Where you are stays where you are: each tab's stack, the page on top
    /// of it, its scroll and what's open over it come through a tab switch, a
    /// fold and a turn. Read from UIKit's own controllers, so a tab rebuilt
    /// under the same path fails too (11 Dec: a turn built the page again and
    /// lost the place).
    @MainActor
    struct ShellPlaceTests {
        private static let theBear = 136_315

        /// A pose and the insets the system gives it: an upright iPhone has
        /// its status bar at the top, which is what puts its tab bar at the
        /// foot (`Pose.tabBarAtFoot`).
        struct Held: Sendable {
            let name: String
            let size: CGSize
            var top: CGFloat = 0

            static let closed = Held(name: "closed", size: CGSize(width: 466, height: 678))
            static let tall = Held(name: "tall", size: CGSize(width: 669, height: 951), top: 44)
            static let wide = Held(name: "wide", size: CGSize(width: 951, height: 669))
            static let upright = Held(name: "upright 440", size: CGSize(width: 440, height: 956), top: 62)
            static let onItsSide = Held(name: "440 on its side", size: CGSize(width: 956, height: 440))
        }

        enum Way: String, CaseIterable, Sendable {
            case unfoldedWide, unfoldedTall, tallTurned, uprightTurned

            var path: [Held] {
                switch self {
                case .unfoldedWide: [.closed, .wide, .closed]
                case .unfoldedTall: [.closed, .tall, .closed]
                case .tallTurned: [.tall, .wide, .tall]
                case .uprightTurned: [.upright, .onItsSide, .upright]
                }
            }
        }

        /// The page on top of the tab on show.
        private struct Place {
            let stack: UINavigationController
            let depth: Int
            let page: UIScrollView
            let offset: CGFloat
        }

        // MARK: - The stack, the page and its scroll

        /// A series open and scrolled in each of the three tabs (the Library's
        /// on top of another, far down its page): every tab
        /// gives it back as it was, after a switch and after the window
        /// changed under the tabs that were away.
        @Test(arguments: Way.allCases)
        func everyTabKeepsItsPageAndItsPlace(_ way: Way) async throws {
            let library = LibraryNavigation(selection: .watching)
            for series in [34_307, Self.theBear] {
                library.path.append(SeriesRoute(id: series, source: "library", zoom: false))
            }
            let shell = try await ShellWindow(held: way.path[0], library: library, launch: LaunchOptions(openSeries: Self.theBear))
            defer { shell.hide() }

            var places: [String: Place] = [:]
            for (tab, offset) in [("Home", 520), ("Discover", 380), ("Library", 900)] as [(String, CGFloat)] {
                // The tab on show tapped again would go to its root.
                if tab != "Home" { ShellTabs.select(tab, in: shell.window) }
                if tab == "Discover" { try await shell.openFromSearch("bear", result: "The Bear") }
                places[tab] = try await scrolled(shell, tab, depth: tab == "Library" ? 3 : 2, to: offset)
            }
            for tab in ["Home", "Discover", "Library"] {
                ShellTabs.select(tab, in: shell.window)
                try await expectPlace(places[tab], shell, "\(way.rawValue): \(tab) after a switch")
            }

            for held in way.path.dropFirst() {
                await shell.hold(held)
            }
            try await expectPlace(places["Library"], shell, "\(way.rawValue): Library after the turns", turnedOnShow: true)
            for tab in ["Home", "Discover"] {
                ShellTabs.select(tab, in: shell.window)
                try await expectPlace(places[tab], shell, "\(way.rawValue): \(tab) after the turns")
            }
        }

        private func scrolled(_ shell: ShellWindow, _ tab: String, depth: Int = 2, to offset: CGFloat) async throws -> Place {
            let landed = await SnapshotWindow.frames(until: {
                shell.page.map { $0.contentSize.height > $0.bounds.height + offset + 200 } == true && shell.depth == depth
            }, limit: 900)
            try #require(landed, "\(tab): its series never landed (\(shell.depth) deep, \(shell.page?.contentSize.height ?? 0) high)")
            await SnapshotWindow.settle()
            let page = try #require(shell.page)
            LibraryFoldTests.drag(page, to: CGPoint(x: 0, y: offset))
            await SnapshotWindow.settle()
            return Place(stack: try #require(shell.stack), depth: shell.depth, page: page, offset: page.contentOffset.y)
        }

        /// A page on show through a turn keeps the row being read
        /// (`ReadingPlace`), which moves its offset; one that was away keeps
        /// its offset.
        private func expectPlace(_ place: Place?, _ shell: ShellWindow, _ label: String, turnedOnShow: Bool = false) async throws {
            let place = try #require(place)
            await SnapshotWindow.frames(until: { shell.stack === place.stack }, limit: 120)
            await SnapshotWindow.settle()
            Measures.record("PLACE \(label): stack \(shell.stack === place.stack ? "same" : "NEW"), depth \(place.depth) → \(shell.depth), page \(shell.page === place.page ? "same" : "NEW"), offset \(place.offset) → \(shell.page?.contentOffset.y ?? -1)")
            #expect(shell.stack === place.stack, "\(label): the stack was built again")
            #expect(shell.depth == place.depth, "\(label): \(shell.depth) pages, not \(place.depth)")
            #expect(shell.page === place.page, "\(label): the page was built again")
            let offset = place.page.contentOffset.y
            #expect(turnedOnShow ? offset > 60 : abs(offset - place.offset) <= 1, "\(label): the page is at \(offset), not \(place.offset)")
        }

        // MARK: - What's open over it

        /// A series page's own sheet, opened on Home: still open, on the same
        /// page, in each form it takes.
        @Test(arguments: Way.allCases)
        func aPagesOpenSheetComesThrough(_ way: Way) async throws {
            let shell = try await ShellWindow(held: way.path[0], launch: LaunchOptions(openSeries: Self.theBear, openSheet: .credits))
            defer { shell.hide() }
            let opened = await SnapshotWindow.frames(until: { shell.creditsShown }, limit: 900)
            try #require(opened, "\(way.rawValue): the cast never opened: \(AccessibilityTree.swipeOrder(in: shell.window).prefix(60))")
            let stack = try #require(shell.stack)
            for held in way.path.dropFirst() {
                await shell.hold(held)
                let shown = await SnapshotWindow.frames(until: { shell.creditsShown }, limit: 240)
                #expect(shown, "\(way.rawValue): \(held.name) lost the cast")
                #expect(shell.stack === stack, "\(way.rawValue): \(held.name) built the stack again")
                #expect(shell.depth == 2, "\(way.rawValue): \(held.name) left the series")
            }
        }

        /// The shell's own overlay (Sign in) over a tab with a page open.
        @Test(arguments: Way.allCases)
        func theShellsOpenSheetComesThrough(_ way: Way) async throws {
            let shell = try await ShellWindow(.signedOut, held: way.path[0], launch: LaunchOptions(openSeries: Self.theBear))
            defer { shell.hide() }
            let place = try await scrolled(shell, "Home", to: 300)
            shell.overlays.open(.signIn)
            for held in way.path.dropFirst() {
                await shell.hold(held)
                #expect(shell.overlays.activeTarget == .signIn, "\(way.rawValue): \(held.name) closed Sign in")
            }
            shell.overlays.close()
            await SnapshotWindow.frames(until: { shell.overlays.activeTarget == nil && !shell.overlays.isDismissing }, limit: 240)
            try await expectPlace(place, shell, "\(way.rawValue): under Sign in", turnedOnShow: true)
        }

        /// The welcome opened from Home over a series left open in Discover:
        /// the same cover through every turn, and Discover as it was under it.
        @Test(arguments: Way.allCases)
        func theWelcomeStaysOverTheTabsAsTheyWere(_ way: Way) async throws {
            let shell = try await ShellWindow(held: way.path[0], answers: ["/api/app/home/me": try Self.homeWithSetup()])
            defer { shell.hide() }
            ShellTabs.select("Discover", in: shell.window)
            try await shell.openFromSearch("bear", result: "The Bear")
            let place = try await scrolled(shell, "Discover", to: 300)
            ShellTabs.select("Home", in: shell.window)
            try await shell.press("Pick services")
            let presented = await SnapshotWindow.frames(until: { shell.cover != nil }, limit: 600)
            try #require(presented, "\(way.rawValue): the welcome never opened")
            let cover = try #require(shell.cover)
            for held in way.path.dropFirst() {
                await shell.hold(held)
                #expect(shell.cover === cover, "\(way.rawValue): \(held.name) put the welcome away or built it again")
            }
            try await shell.press("Set up later")
            #expect(await SnapshotWindow.frames(until: { shell.cover == nil }, limit: 600), "\(way.rawValue): the welcome didn't close")
            #expect(ShellTabs.selected(in: shell.window) == "Home", "\(way.rawValue): the welcome left \(ShellTabs.selected(in: shell.window) ?? "no tab")")
            ShellTabs.select("Discover", in: shell.window)
            try await expectPlace(place, shell, "\(way.rawValue): Discover after the welcome")
        }

        /// The welcome's last button says Home: from Finish setting up on the
        /// profile it goes there, off the series left open on it.
        @Test func theWelcomesLastButtonGoesHome() async throws {
            let shell = try await ShellWindow(
                held: .closed,
                library: LibraryNavigation(selection: .overview),
                launch: LaunchOptions(openSeries: Self.theBear),
                answers: ["/api/app/u/alex/overview": try Self.overviewWithHistoryLeft()]
            )
            defer { shell.hide() }
            #expect(await SnapshotWindow.frames(until: { shell.depth == 2 }, limit: 600), "the series never opened on Home")
            ShellTabs.select("Library", in: shell.window)
            try await shell.press("Pick services")
            try #require(await SnapshotWindow.frames(until: { shell.cover != nil }, limit: 600), "the welcome never opened")
            try await shell.press("Skip to Home")
            #expect(await SnapshotWindow.frames(until: { shell.cover == nil }, limit: 600), "the welcome didn't close")
            #expect(ShellTabs.selected(in: shell.window) == "Home")
            #expect(await SnapshotWindow.frames(until: { shell.depth == 1 }, limit: 240), "Home kept \(shell.depth) pages")
        }

        /// The owner's profile with only the history left to set up.
        private static func overviewWithHistoryLeft() throws -> String {
            var overview = try object("profile-overview/owner")
            var owner = try #require(overview["owner"] as? [String: Any])
            var setup = try #require(try object("welcome/new-member")["setup"] as? [String: Any])
            setup["next"] = "history"
            owner["setup"] = setup
            overview["owner"] = owner
            return String(decoding: try JSONSerialization.data(withJSONObject: overview), as: UTF8.self)
        }

        /// Home's answer with Finish setting up at the services, as a new
        /// member's: the contract's own, from their welcome's.
        private static func homeWithSetup() throws -> String {
            var home = try object("home-me/member")
            home["setup"] = try object("welcome/new-member")["setup"]
            return String(decoding: try JSONSerialization.data(withJSONObject: home), as: UTF8.self)
        }

        private static func object(_ fixture: String) throws -> [String: Any] {
            try #require(try JSONSerialization.jsonObject(with: Data(TestPictures.answer(fixture).utf8)) as? [String: Any])
        }

        // MARK: - What a tab lets go of

        /// Signed out from another tab, Home's stack loses Settings and what
        /// was opened from it, though Home isn't on show.
        @Test func signingOutTakesSettingsOffAHiddenTab() async throws {
            let shell = try await ShellWindow(held: .closed, launch: LaunchOptions(openSettings: "list"))
            defer { shell.hide() }
            #expect(await SnapshotWindow.frames(until: { shell.depth == 2 }, limit: 600), "Settings never opened on Home")
            ShellTabs.select("Library", in: shell.window)
            await SnapshotWindow.settle()
            await shell.model.signOut()
            await SnapshotWindow.settle()
            ShellTabs.select("Home", in: shell.window)
            #expect(await SnapshotWindow.frames(until: { shell.depth == 1 }, limit: 240), "Home still has \(shell.depth) pages signed out")
        }

        /// The tab on show tapped again goes to its root: Home from a series,
        /// your Library from a member's and what they led to.
        @Test func aTabTappedAgainGoesToItsOwnRoot() async throws {
            let library = LibraryNavigation(selection: .watching)
            library.path.append(SeriesRoute(id: Self.theBear, source: "library", zoom: false))
            let shell = try await ShellWindow(held: .closed, library: library, launch: LaunchOptions(openSeries: Self.theBear))
            defer { shell.hide() }
            #expect(await SnapshotWindow.frames(until: { shell.depth == 2 }, limit: 600), "the series never opened on Home")
            await SnapshotWindow.settle()
            ShellTabs.select("Home", in: shell.window)
            #expect(await SnapshotWindow.frames(until: { shell.depth == 1 }, limit: 240), "Home kept \(shell.depth) pages")

            ShellTabs.select("Library", in: shell.window)
            await SnapshotWindow.settle()
            try await shell.openFromSearch("@nina", result: "@nina")
            #expect(await SnapshotWindow.frames(until: { library.path.count == 2 }, limit: 240), "nina's Library never opened")
            await SnapshotWindow.settle()
            library.path.append(SeriesRoute(id: Self.theBear, source: "nina", zoom: false))
            await SnapshotWindow.settle()
            try #require(library.path.count == 3)
            ShellTabs.select("Library", in: shell.window)
            await SnapshotWindow.settle()
            #expect(library.path.isEmpty, "your Library kept \(library.path.count) pages")
            // And stays there: a level left on the path came back a third of a
            // second after the system had popped it.
            await SnapshotWindow.frames(90)
            #expect(shell.depth == 1, "your Library went back to \(shell.depth) pages")
        }

        // MARK: - What it costs

        /// How often the shell's body, and with it all three tabs, runs again
        /// for what you do in one tab.
        @Test func aPushRunsTheShellNoMoreThanItDid() async throws {
            for (held, foldRuns) in [(Held.closed, 1), (.tall, 2), (.wide, 3)] {
                let shell = try await ShellWindow(held: held)
                defer { shell.hide() }
                ShellTabs.select("Discover", in: shell.window)
                await SnapshotWindow.settle()
                var runs: [String: Int] = [:]
                func count(_ step: String, _ change: () async throws -> Void) async rethrows {
                    LayoutProbe.counts[.shellBody] = 0
                    try await change()
                    await SnapshotWindow.settle()
                    runs[step] = LayoutProbe.counts[.shellBody]
                }
                try await count("push") { try await shell.openFromSearch("bear", result: "The Bear") }
                await count("switch") { ShellTabs.select("Home", in: shell.window) }
                await count("switch back") { ShellTabs.select("Discover", in: shell.window) }
                await count("pop") { shell.stack?.popViewController(animated: true) }
                await count("fold") { await shell.hold(held.name == "wide" ? .closed : .wide) }
                for (step, count) in runs {
                    #expect(count <= (step == "fold" ? foldRuns : 1), "\(held.name): a \(step) ran the shell \(count)×")
                }
                Measures.record("PLACE runs \(held.name): \(runs.sorted { $0.key < $1.key }.map { "\($0.key) \($0.value)" }.joined(separator: ", "))")
            }
        }
    }
}

/// The whole shell in a window, and what a test reads and presses in it.
@MainActor
final class ShellWindow {
    let window: UIWindow
    let model: AppModel
    let search: SearchState
    let overlays = OverlayPresenter<SignInOverlay>()

    init(
        _ mode: DemoServices.Mode = .signedIn,
        held: WindowSuites.ShellPlaceTests.Held,
        library: LibraryNavigation = LibraryNavigation(selection: .watching),
        launch: LaunchOptions = LaunchOptions(),
        answers: [String: String] = [:],
        tapped message: PushMessage? = nil
    ) async throws {
        AccessibilityTree.enable()
        SnapshotFrames.clearMounted()
        model = DemoServices.model(mode, answers: answers)
        await model.refresh()
        // As iOS hands over the message that launched the app
        if let message { model.tapped(message) }
        search = try SearchState.fresh()
        window = try SnapshotWindow.show(
            ShellView(library: library, search: search, overlays: overlays)
                .environment(model)
                .environment(\.launchOptions, launch),
            in: SnapshotWindow.Pose(name: held.name, size: held.size, bar: 0),
            systemInsets: UIEdgeInsets(top: held.top, left: 0, bottom: 0, right: 0)
        )
        await SnapshotWindow.frames(until: { ShellTabs.controller(in: self.window) != nil }, limit: 300)
        await SnapshotWindow.settle()
    }

    func hide() {
        search.close()
        window.endEditing(true)
        window.rootViewController?.dismiss(animated: false)
        window.isHidden = true
    }

    /// Folds or turns the window, the size and its insets together, and
    /// waits for it to settle.
    func hold(_ held: WindowSuites.ShellPlaceTests.Held) async {
        window.rootViewController?.additionalSafeAreaInsets.top = held.top
        window.frame = CGRect(origin: .zero, size: held.size)
        window.layoutIfNeeded()
        await SnapshotWindow.frames(30)
        await SnapshotWindow.settle()
    }

    /// The stack of the tab on show: its deepest.
    var stack: UINavigationController? {
        var best: UINavigationController?
        var controllers = ShellTabs.controller(in: window)?.selectedViewController.map { [$0] } ?? []
        while let next = controllers.popLast() {
            if let stack = next as? UINavigationController, stack.viewControllers.count > (best?.viewControllers.count ?? 0) { best = stack }
            controllers.append(contentsOf: next.children)
        }
        return best
    }

    var depth: Int { stack?.viewControllers.count ?? 0 }

    var page: UIScrollView? {
        stack?.topViewController?.viewIfLoaded.flatMap(SnapshotWindow.primaryScroll)
    }

    /// The welcome's full-screen cover.
    var cover: UIViewController? {
        var next = window.rootViewController?.presentedViewController
        while let controller = next {
            if controller.modalPresentationStyle == .overFullScreen || controller.modalPresentationStyle == .fullScreen { return controller }
            next = controller.presentedViewController
        }
        return nil
    }

    var creditsShown: Bool { AccessibilityTree.first(in: window) { $0 == "All cast & crew" } != nil }

    func openFromSearch(_ query: String, result: String) async throws {
        try #require(await SnapshotWindow.frames(until: { self.depth == 1 }, limit: 300) || depth > 1, "no stack to open \(result) on")
        let before = depth
        search.open(focus: false)
        search.session.query = query
        search.session.updateQuery(query, model: model)
        try await press(result)
        let pushed = await SnapshotWindow.frames(until: { self.depth == before + 1 }, limit: 300)
        try #require(pushed, "\(result) didn't open")
        await SnapshotWindow.settle()
    }

    /// Presses the topmost control whose label starts with `label`: a hidden
    /// tab's page may hold one of that name too, and takes no press.
    func press(_ label: String) async throws {
        for _ in 0..<60 {
            for element in AccessibilityTree.elements(in: window, where: { $0.hasPrefix(label) }) {
                if element.accessibilityActivate() { return }
            }
            await SnapshotWindow.frames(5)
        }
        Issue.record("nothing called \(label) took the press: \(AccessibilityTree.swipeOrder(in: window).prefix(90))")
    }
}
