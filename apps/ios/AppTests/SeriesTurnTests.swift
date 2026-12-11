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
    }

    /// 11 Dec, the owner's Duo held tall on a series scrolled down to its
    /// season's episodes, turned on its side: the page went black and came
    /// back at its hero. A turn keeps what you were reading in place.
    @Test(arguments: TurnWay.allCases, [200, 600] as [CGFloat])
    func aTurnKeepsTheSeasonsEpisodesOnScreen(_ way: TurnWay, at rowTop: CGFloat) async throws {
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        try #require(try await SceneOrientation.turn(scene, to: .portrait), "the scene isn't upright to start")
        let model = DemoServices.model(.signedIn)
        await model.refresh()
        SnapshotFrames.frames = [:]
        SnapshotFrames.clearMounted()
        let root = ShellView(initialTab: .home)
            .environment(model)
            .environment(\.launchOptions, LaunchOptions(openSeries: Self.theBear))
        let window = Self.sceneWindow(root, in: scene)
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
        let stack = Self.deepestStack(in: window)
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
        let turnedStack = Self.deepestStack(in: window)
        try save(window, name: "\(way.rawValue)-\(Int(rowTop))")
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

    private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

    private func save(_ window: UIWindow, name: String) throws {
        guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
        let png = try #require(SnapshotWindow.draw(window).pngData())
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try png.write(to: folder.appending(path: "series-turn-\(name).png"))
    }


    /// The Library's stack through a turn, both ways (closed to its side
    /// crosses the stack-or-split switch, held tall to open wide the split
    /// view's form): two series pushed stay pushed, the top one's page is
    /// the same page at the same place.
    @Test(arguments: TurnWay.allCases)
    func aTurnKeepsTheLibrarysStack(_ way: TurnWay) async throws {
        await withKnownIssue(way == .scene ? Self.closedToSide : Self.tallToWide) {
            try await libraryKeepsItsStack(way)
        }
    }

    /// `LibrarySplitView` is still a container per pose (11 Dec). Closed
    /// (a stack) to its side (the split view): the path empties, the pages go.
    private static let closedToSide: Comment = "Closed to its side swaps the Library's stack for its split view, and the path empties"
    /// Held tall to open wide: `LibrarySplitStyle` branches between two
    /// split view styles, so the split view, its stack and the page on it
    /// are built again, back at their top. A style that branches inside
    /// `makeBody` builds them again too.
    private static let tallToWide: Comment = "Held tall to open wide swaps the split view's style type: the Library's stack and page are built again"

    private func libraryKeepsItsStack(_ way: TurnWay) async throws {
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        try #require(try await SceneOrientation.turn(scene, to: .portrait), "the scene isn't upright to start")
        let model = DemoServices.model(.signedIn)
        await model.refresh()
        let navigation = LibraryNavigation(selection: .watching)
        let root = ShellView(initialTab: .library, library: navigation).environment(model)
        let window = Self.sceneWindow(root, in: scene)
        if way == .tallToWide {
            window.frame = CGRect(x: 0, y: 0, width: 669, height: 951)
        }
        defer { window.isHidden = true }
        let label = "library \(way.rawValue)"
        try await Task.sleep(for: .seconds(2))
        navigation.path.append(SeriesRoute(id: Self.theBear, zoom: false))
        try await Task.sleep(for: .seconds(1))
        navigation.path.append(SeriesRoute(id: 34_307, zoom: false))
        try await Task.sleep(for: .seconds(3))
        let page = try #require(Self.pageScrollView(in: window), "\(label): no series page")
        page.setContentOffset(CGPoint(x: 0, y: 900), animated: false)
        try await Task.sleep(for: .seconds(1))
        let stack = Self.deepestStack(in: window)
        let depth = Self.stackDepth(in: window)

        if way == .scene {
            let landed = try await SceneOrientation.turn(scene, to: .landscapeRight)
            #expect(landed, "\(label): the scene never turned")
        } else {
            window.frame = CGRect(x: 0, y: 0, width: 951, height: 669)
        }
        try await Task.sleep(for: .seconds(1.5))
        let turned = Self.pageScrollView(in: window)
        print("TURN \(label) \(window.bounds.size): scroll \(turned === page ? "same" : "NEW"), stack \(Self.deepestStack(in: window) === stack ? "same" : "NEW"), depth \(depth) → \(Self.stackDepth(in: window)), path 2 → \(navigation.path.count), offset 900 → \(turned?.contentOffset.y ?? -1)")
        #expect(navigation.path.count == 2, "\(label): the turn changed the path (2 → \(navigation.path.count))")
        #expect(Self.stackDepth(in: window) == depth, "\(label): the turn changed the stack")
        #expect(turned === page, "\(label): the turn built a new page")
        #expect((turned?.contentOffset.y ?? 0) > 100, "\(label): the page went back to its top")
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
        try await withKnownIssue(Self.closedToSide) {
            try await searchStackHolds(start)
        } when: { start == .library }
    }

    private func searchStackHolds(_ start: StackTab) async throws {
        AccessibilityTree.enable()
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        try #require(try await SceneOrientation.turn(scene, to: .portrait), "the scene isn't upright to start")
        let model = DemoServices.model(.signedIn)
        await model.refresh()
        let search = SearchState(defaults: try #require(UserDefaults(suiteName: "turn-\(UUID().uuidString)")))
        let root = ShellView(initialTab: start.tab, initialLibrary: start == .library ? .watching : nil, search: search)
            .environment(model)
        let window = Self.sceneWindow(root, in: scene)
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
        Self.deepestStack(in: window)?.popViewController(animated: false)
        try await Task.sleep(for: .seconds(1))
        #expect(Self.stackDepth(in: window) == first, "\(label): Back didn't go to the first series")
        #expect(!search.isOpen, "\(label): Back to the first series brought Search back")
    }

    private static let theBear = 136_315

    /// The pushed pages on the deepest stack on show.
    static func stackDepth(in window: UIWindow) -> Int {
        deepestStack(in: window)?.viewControllers.count ?? 0
    }

    static func deepestStack(in window: UIWindow) -> UINavigationController? {
        func walk(_ controller: UIViewController) -> UINavigationController? {
            for child in controller.children {
                if let found = walk(child) { return found }
            }
            if let stack = controller as? UINavigationController, stack.viewControllers.count > 1, stack.view.window != nil { return stack }
            return nil
        }
        return window.rootViewController.flatMap(walk)
    }
}
