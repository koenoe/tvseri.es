import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites.SceneTurnTests {
    enum TurnWay: String, CaseIterable, Sendable {
        /// The scene turned through UIKit's rotation (this simulator's
        /// upright scene is the closed display: closed to its side).
        case scene
        /// The owner's turn, held tall (669 × 951) to open wide (951 × 669),
        /// as a window framed by hand.
        case tallToWide
        /// Closed (466 × 678) unfolded held tall (669 × 951), as a window
        /// framed by hand.
        case closedToTall
    }

    /// 11 Dec, the owner's Duo held tall on a series scrolled down to its
    /// season's episodes, turned on its side: the page went black and came
    /// back at its hero. A turn keeps what you were reading in place.
    @Test(arguments: [TurnWay.scene, .tallToWide], [200, 600] as [CGFloat])
    func aTurnKeepsTheSeasonsEpisodesOnScreen(_ way: TurnWay, at rowTop: CGFloat) async throws {
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        try #require(try await SceneOrientation.turn(scene, to: .portrait), "the scene isn't upright to start")
        let model = DemoServices.model(.signedIn)
        await model.refresh()
        SnapshotFrames.clearMounted()
        let root = ShellView(initialTab: .home)
            .environment(model)
            .environment(\.launchOptions, LaunchOptions(openSeries: Self.theBear))
        let window = SnapshotWindow.showBare(root, in: scene)
        if way == .tallToWide {
            window.frame = CGRect(x: 0, y: 0, width: 669, height: 951)
        }
        // Torn down, not only hidden: a hidden page still turns with the
        // scene and writes the same rows' frames as the next case's.
        defer {
            window.isHidden = true
            window.rootViewController = nil
        }
        do {
            try await withKnownIssue(Self.handFramed, isIntermittent: true) {
                try await turnKeepsEpisodes(window, scene: scene, way: way, rowTop: rowTop)
            } when: { way == .tallToWide }
        } catch {
            try await SceneOrientation.turn(scene, to: .portrait)
            throw error
        }
        try await SceneOrientation.turn(scene, to: .portrait)
    }

    /// 11 Dec: the page holds its row through the hand-framed resize in
    /// its own content space (dy 258.31 → 258.27, 209.11 → 209.07), but in
    /// the window framed 669 × 951 that space sits about 23 pt off
    /// UIKit's content origin, so the row moves 23 pt (281 → 258) and the
    /// page and this test pick different rows. Not traced further yet:
    /// measure the visible top in the page's own space, not `visibleRect`.
    private static let handFramed: Comment = "Held tall framed by hand, the page's content space and UIKit's differ by about 23 pt"

    private func turnKeepsEpisodes(_ window: UIWindow, scene: UIWindowScene, way: TurnWay, rowTop: CGFloat) async throws {
        let label = "\(way.rawValue) at \(Int(rowTop))"
        try await Task.sleep(for: .seconds(3))
        let page = try #require(Self.pageScrollView(in: window), "\(label): no series page to scroll")
        let group = try #require(SnapshotFrames.frames["watched-group"], "\(label): the season's episodes never drew")
        // The episodes `rowTop` under the window's top, as the owner held them.
        page.setContentOffset(CGPoint(x: page.contentOffset.x, y: page.contentOffset.y + group.minY - rowTop), animated: false)
        try await Task.sleep(for: .seconds(1))
        let before = try #require(SnapshotFrames.frames["watched-group"])
        #expect(abs(before.minY - rowTop) < 2, "\(label): the episodes didn't scroll to \(rowTop) (\(before))")
        let read = try #require(Self.topmostRow(on: page), "\(label): no episode row on screen")
        let stack = NavigationBars.deepestStack(in: window)
        let depth = Self.stackDepth(in: window)
        let offset = page.contentOffset.y

        if way == .scene {
            let landed = try await SceneOrientation.turn(scene, to: .landscapeRight)
            #expect(landed, "\(label): the scene never turned")
        } else {
            window.frame = CGRect(x: 0, y: 0, width: 951, height: 669)
            // Each frame after the resize, for a jump frame: reported, not
            // asserted (a frame drawn before the row is put back).
            var seen: [CGFloat] = []
            for _ in 0..<30 {
                await SnapshotWindow.frames(1)
                if let now = SnapshotFrames.frames[read.key] { seen.append(Self.onPage(page, now).minY) }
            }
            if let last = seen.last {
                print("TURN FRAMES \(label) \(read.key): \(seen.map { Int($0.rounded()) }), worst \(seen.map { abs($0 - last) }.max() ?? 0) pt off where it settled")
            }
        }
        try await Task.sleep(for: .seconds(1))

        let bounds = window.bounds
        let turned = try #require(Self.pageScrollView(in: window), "\(label): no page after the turn")
        let after = try #require(SnapshotFrames.frames[read.key].map { Self.onPage(turned, $0) }, "\(label): \(read.key) went away")
        let turnedStack = NavigationBars.deepestStack(in: window)
        SnapshotPNG.save(window, as: "series-turn-\(way.rawValue)-\(Int(rowTop))")
        print("TURN \(label) \(bounds.size): scroll \(turned === page ? "same" : "NEW"), stack \(turnedStack === stack ? "same" : "NEW"), depth \(depth) → \(Self.stackDepth(in: window)), offset \(offset) → \(turned.contentOffset.y), \(read.key) \(read.frame.minY) → \(after.minY)")
        #expect(Self.stackDepth(in: window) == depth, "\(label): the turn changed the stack")
        #expect(turned === page, "\(label): the turn built a new page")
        // The row read stays where it was, kept whole when the window got
        // shorter than where it sat.
        let room = turned.bounds.height - turned.adjustedContentInset.bottom - after.height
        let expected = min(read.frame.minY, max(0, room))
        #expect(abs(after.minY - expected) < 4, "\(label): \(read.key) moved from \(read.frame.minY) to \(after.minY), not \(expected)")
        #expect(after.minY >= 0 && after.maxY <= turned.bounds.height - turned.adjustedContentInset.bottom + 0.5, "\(label): \(read.key) \(after) left the \(bounds.size) window: what you read went away")
        #expect(turned.contentOffset.y > 100, "\(label): the page went back to its top (\(turned.contentOffset.y))")
    }

    /// A frame in the window, from the page's visible top: where the page
    /// reads its rows (held tall framed by hand, the page starts below the
    /// window's top).
    private static func onPage(_ page: UIScrollView, _ frame: CGRect) -> CGRect {
        let top = page.convert(CGPoint(x: 0, y: page.contentOffset.y), to: nil).y
        return frame.offsetBy(dx: 0, dy: -top)
    }

    /// The topmost episode row whose top is on the page, the leading one of
    /// a row of tiles: what the page keeps in place.
    private static func topmostRow(on page: UIScrollView) -> (key: String, frame: CGRect)? {
        let mounted = SnapshotFrames.mounted
        var rows: [(key: String, frame: CGRect)] = []
        for (key, frame) in SnapshotFrames.frames where key.hasPrefix("reading-") && (mounted[key] ?? 0) > 0 {
            let row = onPage(page, frame)
            if row.minY >= 0, row.minY < page.bounds.height { rows.append((key, row)) }
        }
        return rows.min { first, second in
            abs(first.frame.minY - second.frame.minY) < 0.5 ? first.frame.minX < second.frame.minX : first.frame.minY < second.frame.minY
        }
    }

    /// The Library's stack through the scene's own rotation (11 Dec, the
    /// owner: a turn rebuilt the page and lost the place): two series pushed
    /// stay pushed, the top one's page the same page at the same place. The
    /// folds between the poses are `ShellPlaceTests`'.
    @Test func aTurnKeepsTheLibrarysStack() async throws {
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        try #require(try await SceneOrientation.turn(scene, to: .portrait), "the scene isn't upright to start")
        let model = DemoServices.model(.signedIn)
        await model.refresh()
        let navigation = LibraryNavigation(selection: .watching)
        let window = SnapshotWindow.showBare(ShellView(initialTab: .library, library: navigation).environment(model), in: scene)
        defer { window.isHidden = true }
        try await Task.sleep(for: .seconds(2))
        navigation.path.append(SeriesRoute(id: Self.theBear, zoom: false))
        await SnapshotWindow.frames(until: { Self.stackDepth(in: window) == 2 }, limit: 300)
        navigation.path.append(SeriesRoute(id: 34_307, zoom: false))
        let landed = await SnapshotWindow.frames(until: {
            Self.stackDepth(in: window) == 3 && Self.pageScrollView(in: window).map { $0.contentSize.height > $0.bounds.height + 1100 } == true
        }, limit: 900)
        try #require(landed, "the second series never landed")
        await SnapshotWindow.settle()
        let page = try #require(Self.pageScrollView(in: window))
        page.setContentOffset(CGPoint(x: 0, y: 900), animated: false)
        await SnapshotWindow.settle()

        #expect(try await SceneOrientation.turn(scene, to: .landscapeRight), "the scene never turned")
        await SnapshotWindow.settle()
        let turned = Self.pageScrollView(in: window)
        #expect(navigation.path.count == 2, "the turn changed the path (2 → \(navigation.path.count))")
        #expect(Self.stackDepth(in: window) == 3, "the turn changed the stack")
        #expect(turned === page, "the turn built a new page")
        #expect((turned?.contentOffset.y ?? 0) > 100, "the page went back to its top")
        try await SceneOrientation.turn(scene, to: .portrait)
    }

    enum StackTab: String, CaseIterable, Sendable {
        case home, discover, library

        var tab: AppTab {
            switch self {
            case .home: .home
            case .discover: .discover
            case .library: .library
            }
        }
    }

    /// 11 Dec, the owner: Search, a series, a second series from its page,
    /// then a turn, and he was back on Search. A turn never changes where
    /// you are: the second series stays on top and Back goes to the first.
    @Test(arguments: StackTab.allCases)
    func aTurnKeepsTheStackSearchPushed(_ start: StackTab) async throws {
        AccessibilityTree.enable()
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        try #require(try await SceneOrientation.turn(scene, to: .portrait), "the scene isn't upright to start")
        let model = DemoServices.model(.signedIn)
        await model.refresh()
        let search = try SearchState.fresh()
        let root = ShellView(initialTab: start.tab, initialLibrary: start == .library ? .watching : nil, search: search)
            .environment(model)
        let window = SnapshotWindow.showBare(root, in: scene)
        defer {
            search.close()
            window.endEditing(true)
            window.isHidden = true
        }
        let label = start.rawValue
        try await Task.sleep(for: .seconds(2))

        search.open(focus: false)
        search.query = "bear"
        try await Task.sleep(for: .seconds(2))
        let result = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("The Bear") }, "\(label): no result for bear")
        #expect(result.accessibilityActivate(), "\(label): the result didn't take the press")
        try await Task.sleep(for: .seconds(2))
        let first = Self.stackDepth(in: window)

        let page = try #require(Self.pageScrollView(in: window), "\(label): no series page")
        page.setContentOffset(CGPoint(x: 0, y: max(0, page.contentSize.height - page.bounds.height)), animated: false)
        try await Task.sleep(for: .seconds(1))
        let next = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("Shameless") }, "\(label): no recommendation to open")
        #expect(next.accessibilityActivate(), "\(label): the recommendation didn't take the press")
        try await Task.sleep(for: .seconds(2))
        let second = Self.stackDepth(in: window)
        try #require(second == first + 1, "\(label): the second series didn't push (\(first) → \(second))")

        let landed = try await SceneOrientation.turn(scene, to: .landscapeRight)
        try await Task.sleep(for: .seconds(1))
        #expect(landed, "\(label): the scene never turned")
        #expect(!search.isOpen, "\(label): the turn brought Search back")
        #expect(Self.stackDepth(in: window) == second, "\(label): the turn changed the stack (\(second) → \(Self.stackDepth(in: window)))")

        try await SceneOrientation.turn(scene, to: .portrait)
        try await Task.sleep(for: .seconds(1))
        #expect(!search.isOpen, "\(label): turning back brought Search back")
        #expect(Self.stackDepth(in: window) == second, "\(label): turning back changed the stack")
        NavigationBars.deepestStack(in: window)?.popViewController(animated: false)
        try await Task.sleep(for: .seconds(1))
        #expect(Self.stackDepth(in: window) == first, "\(label): Back didn't go to the first series")
        #expect(!search.isOpen, "\(label): Back to the first series brought Search back")
    }

    private static let theBear = 136_315

    /// The pushed pages on the deepest stack on show.
    static func stackDepth(in window: UIWindow) -> Int {
        NavigationBars.deepestStack(in: window)?.viewControllers.count ?? 0
    }
}
