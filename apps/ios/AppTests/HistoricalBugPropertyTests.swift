import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// Property tests locking down every historical App/UI regression and design-skill
/// invariant across layouts, poses, buttons, Duo transitions, and source code.
@MainActor
struct HistoricalBugPropertyTests {
    // MARK: - SearchOverlayLayout exhaustive pose x keyboard x bar grid

    @Test func searchOverlayLayoutNeverDoubleOffsetsOrClipsAcrossAllStates() {
        let keyboardHeights: [CGFloat] = [0, 216, 260, 288, 305, 340]
        let barInsets: [CGFloat] = [0, 66, 84]
        let safeTops: [CGFloat] = [0, 24, 50]
        let safeBottoms: [CGFloat] = [0, 20, 34]

        for pose in [Pose.closed, .tall, .wide] {
            let size: CGSize = switch pose {
            case .closed: CGSize(width: 466, height: 678)
            case .tall: CGSize(width: 669, height: 951)
            case .wide: CGSize(width: 951, height: 669)
            }
            let kitWide = pose == .wide
            let leadingPane: CGFloat? = kitWide ? 423 : nil

            for kbHeight in keyboardHeights {
                let kbFrame = kbHeight > 0
                    ? CGRect(x: 0, y: size.height - kbHeight, width: size.width, height: kbHeight)
                    : .zero
                for leadingBar in barInsets {
                    for trailingBar in barInsets {
                        for safeTop in safeTops {
                            for safeBottom in safeBottoms {
                                let resolved = SearchOverlayLayout.resolve(
                                    container: CGRect(origin: .zero, size: size),
                                    safeArea: EdgeInsets(top: safeTop, leading: 0, bottom: safeBottom, trailing: 0),
                                    keyboardEndFrame: kbFrame,
                                    pose: pose,
                                    kitWide: kitWide,
                                    leadingPane: leadingPane,
                                    leadingBarInset: leadingBar,
                                    trailingBarInset: trailingBar
                                )
                                if kbHeight > 0 {
                                    #expect(resolved.bottom == kbHeight + Spacing.s8)
                                } else if pose == .tall {
                                    #expect(resolved.bottom == max(safeBottom, Spacing.s8))
                                } else {
                                    #expect(resolved.bottom == Spacing.s8)
                                }
                                #expect(resolved.top == max(safeTop, Spacing.s8))
                                #expect(resolved.maxCardHeight >= 140)
                                if pose == .closed && kbHeight > 120 {
                                    #expect(resolved.leading == Spacing.s8)
                                    #expect(resolved.trailing == Spacing.s8)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // MARK: - Companion capsule & Dynamic Type parity

    @Test func primaryBorderedAndGlassCapsulesMatchHeightsAcrossSizesAndType() {
        let sizes: [CapsuleSize] = [.lg, .md, .sm, .xs]
        let typeSizes: [DynamicTypeSize] = [.medium, .large, .xxLarge, .accessibility2]

        for size in sizes {
            for typeSize in typeSizes {
                let primaryHost = UIHostingController(
                    rootView: Button {} label: {
                        CapsuleLabel(verbatim: "Sign in", glyph: .userRound22, size: size)
                    }
                    .buttonStyle(.primaryCapsule(size, leadingIcon: true, fullWidth: false))
                    .environment(\.dynamicTypeSize, typeSize)
                )
                let borderedHost = UIHostingController(
                    rootView: Button {} label: {
                        CapsuleLabel(verbatim: "Watchlist", glyph: .plus16, size: size)
                    }
                    .buttonStyle(.borderedCapsule(size, leadingIcon: true))
                    .environment(\.dynamicTypeSize, typeSize)
                )
                let glassHost = UIHostingController(
                    rootView: Button {} label: {
                        CapsuleLabel(verbatim: "Keep browsing", glyph: .home22, size: size)
                    }
                    .buttonStyle(.glassCapsule(size, leadingIcon: true, fullWidth: false))
                    .environment(\.dynamicTypeSize, typeSize)
                )

                let pHeight = primaryHost.sizeThatFits(in: CGSize(width: 400, height: 200)).height
                let bHeight = borderedHost.sizeThatFits(in: CGSize(width: 400, height: 200)).height
                let gHeight = glassHost.sizeThatFits(in: CGSize(width: 400, height: 200)).height

                #expect(abs(pHeight - bHeight) <= 0.5, "\(size) @ \(typeSize): primary \(pHeight) != bordered \(bHeight)")
                #expect(abs(pHeight - gHeight) <= 0.5, "\(size) @ \(typeSize): primary \(pHeight) != glass \(gHeight)")
            }
        }
    }

    // MARK: - 39dd314cd / beaa4a2d7: Continue watching profile pill ghost parity

    @Test(arguments: [nil, 1, 12, 999])
    func continueWatchingProfileGhostMatchesLoadedButtonAcrossCounts(count: Int?) {
        let bounds = CGSize(width: 400, height: 100)
        let loaded = UIHostingController(
            rootView: Button {} label: { ContinueWatchingProfileLabel(count: count) }
                .buttonStyle(.borderedCapsule(.sm))
        )
        let ghost = UIHostingController(rootView: ContinueWatchingProfileGhost(showCount: count != nil))
        let loadedSize = loaded.sizeThatFits(in: bounds)
        let ghostSize = ghost.sizeThatFits(in: bounds)
        #expect(abs(loadedSize.height - ghostSize.height) < 0.5)
        if count == nil || count == 12 {
            // The placeholder reserves two digits ("12") before /home/me lands.
            #expect(abs(loadedSize.width - ghostSize.width) < 0.5)
        } else {
            #expect(abs(loadedSize.width - ghostSize.width) <= 12)
        }
    }

    // MARK: - d45aebaf4 / 359e3cccd: HeroShadeRecipe & FoldPanes invariants

    @Test func heroShadeSideStrengthOnlyActivatesInLandscapeWindows() {
        let portraitOrSquare: [CGSize] = [
            CGSize(width: 466, height: 678),
            CGSize(width: 669, height: 951),
            CGSize(width: 768, height: 768),
        ]
        for size in portraitOrSquare {
            #expect(HeroShadeRecipe.sideStrength(size) == 0, "Expected 0 sideStrength for \(size)")
        }

        let wideSizes: [CGSize] = [
            CGSize(width: 951, height: 669),
            CGSize(width: 1280, height: 800),
        ]
        for size in wideSizes {
            #expect(HeroShadeRecipe.sideStrength(size) == 1, "Expected 1 sideStrength for \(size)")
        }
    }

    @Test func foldPanesResolvesFiniteWidthAndDropsTrailingGapWhenEmpty() {
        let host = UIHostingController(
            rootView: FoldPanes(stackSpacing: Spacing.s24) {
                Color.white.frame(height: 60)
            } trailing: {
                EmptyView()
            }
            .environment(\.leadingPane, 423)
        )
        let size = host.sizeThatFits(in: CGSize(width: CGFloat.infinity, height: 400))
        #expect(size.width.isFinite)
        #expect(size.width >= 423)
        #expect(abs(size.height - 60) <= 0.5)
    }

    // MARK: - DuoPresentationCoordinator PRNG state-machine invariant fuzz

    @Test func duoPresentationCoordinatorNeverHoldsTwoSurfacesAcrossRandomTransitions() {
        enum Target: String, Identifiable, Equatable {
            case remote, history, social
            var id: String { rawValue }
        }

        let coordinator = DuoPresentationCoordinator<Target>(pose: .closed, wide: false, timing: .immediate) { target, pose, wide in
            switch target {
            case .remote, .history:
                switch pose {
                case .tall: .sheet
                case .closed: .card
                case .wide: wide ? .panel : .card
                }
            case .social:
                pose == .closed ? .card : .sheet
            }
        }

        var state: UInt64 = 0x5EED_CAFE_BABE_1234
        func nextInt(_ upper: Int) -> Int {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return Int((state >> 32) % UInt64(upper))
        }

        let targets: [Target] = [.remote, .history, .social]
        let poses: [(Pose, Bool)] = [(.closed, false), (.tall, false), (.wide, true), (.wide, false)]

        for _ in 0..<80 {
            switch nextInt(5) {
            case 0:
                coordinator.open(targets[nextInt(targets.count)], toggleIfActive: nextInt(2) == 0)
            case 1:
                coordinator.close()
            case 2:
                let (pose, wide) = poses[nextInt(poses.count)]
                coordinator.syncLayout(pose: pose, wide: wide)
            case 3:
                coordinator.onSheetDismissed()
            default:
                coordinator.cancelTasks()
            }

            let visibleCount = [
                coordinator.sheetTarget != nil,
                coordinator.cardTarget != nil,
                coordinator.panelTarget != nil,
            ].count(where: { $0 })
            #expect(visibleCount <= 1, "Multiple presentation surfaces open simultaneously")
        }
    }

    // MARK: - Component #2: ProfileHandleText & ProfileSectionBar properties

    @Test func profileHandleFontSizeRespectsBoundsAndIsMonotonicWithWidth() {
        let usernames = ["a", "alex", "koen", "honorable-hummingbird-000", "mmmmmmmmmmmmmmmmmmmmmm"]
        let widths: [CGFloat] = [160, 240, 336, 420, 605, 821]

        for username in usernames {
            for style in [ProfileHandleText.Style.full, .compact] {
                let minBound: CGFloat = style == .full ? 20 : 16
                let maxBound: CGFloat = style == .full ? 48 : 32
                var previous: CGFloat = 0
                for width in widths {
                    let size = ProfileHandleText.fittedFontSize(username: username, width: width, style: style)
                    #expect(size >= minBound && size <= maxBound)
                    #expect(size >= previous, "Font size shrunk as width grew for \(username) at \(width)")
                    previous = size
                }
            }
        }
    }

    @Test func profileSectionBarFitsWidthAndExactHeightForAllTabsAndPoses() {
        let specs: [(Pose, CGFloat, CGFloat)] = [
            (.closed, 336, 58),
            (.tall, 605, 58),
            (.wide, 821, 56),
        ]

        for section in YouSection.allCases {
            for (pose, width, expectedHeight) in specs {
                let host = UIHostingController(
                    rootView: ProfileSectionBar(selection: .constant(section))
                        .frame(width: width)
                        .environment(\.pose, pose)
                )
                let measured = host.sizeThatFits(in: CGSize(width: width, height: 120))
                #expect(measured.width <= width + 0.5, "Tab \(section) overflowed \(width) in \(pose): \(measured.width)")
                #expect(abs(measured.height - expectedHeight) <= 0.5, "Expected height \(expectedHeight) in \(pose), got \(measured.height)")
            }
        }
    }

    // MARK: - 6ae97aa99: SeenBeforePrompt survives AX5 with long titles without clipping

    @Test func seenBeforePromptFitsClosedWidthAtAccessibility5WithLongTitle() throws {
        let series = try JSONDecoder().decode(Series.self, from: Data(DemoRecordedSeries.stick.utf8))
        let prompt = try #require(series.prompt)
        let longTitle = "The Extraordinarily Long Fictional Television Series Title"
        let host = UIHostingController(
            rootView: SeenBeforePrompt(seriesID: series.id, title: longTitle, prompt: prompt)
                .environment(DemoServices.model(.signedOut))
                .environment(\.kitWide, false)
                .environment(\.dynamicTypeSize, .accessibility5)
                .frame(width: 336)
        )
        let size = host.sizeThatFits(in: CGSize(width: 336, height: 1000))
        #expect(size.width <= 336 + 0.5)
        #expect(size.height >= 100)
    }

    // MARK: - bdddd53ab & 8b1c038bd: Static codebase invariant guardrails

    @Test func demoDayZeroNeverContainsCsvOrImportCopyAndSourceRespectsRules() throws {
        let dayZero = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewDayZero.utf8))
        let steps = try #require(dayZero.owner?.getStarted?.steps.filter { $0.kind != .history })
        #expect(steps.count == 2)
        for step in steps {
            let haystack = "\(step.title) \(step.body)"
            #expect(!haystack.localizedStandardContains("csv"))
            #expect(!haystack.localizedStandardContains("trakt"))
        }

        let appDir = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appending(path: "App")
        let files = swiftFiles(under: appDir)
        #expect(!files.isEmpty)

        for file in files {
            let text = try String(contentsOf: file, encoding: .utf8)
            let path = file.path()
            #expect(!text.contains("accessibilityReduceTransparency"), "Unexpected Reduce Transparency downgrade in \(file.lastPathComponent)")
            #expect(!text.contains("UIScreen.main"), "Unexpected UIScreen.main usage in \(file.lastPathComponent)")
            if !path.contains("/App/Debug/") {
                let executableLines = text
                    .split(separator: "\n", omittingEmptySubsequences: false)
                    .map { $0.trimmingCharacters(in: .whitespaces) }
                    .filter { !$0.hasPrefix("//") }
                    .joined(separator: "\n")
                #expect(!executableLines.contains("\"CSV\"") && !executableLines.contains("CSV import"), "Unexpected CSV copy in \(file.lastPathComponent)")
                #expect(!executableLines.contains("Trakt"), "Unexpected Trakt copy in \(file.lastPathComponent)")
                #expect(!executableLines.contains("Import history"), "Unexpected Import history copy in \(file.lastPathComponent)")
            }
            if path.contains("/App/Profile/") {
                let executableLines = text
                    .split(separator: "\n", omittingEmptySubsequences: false)
                    .map { $0.trimmingCharacters(in: .whitespaces) }
                    .filter { !$0.hasPrefix("//") }
                    .joined(separator: "\n")
                let allowsCsvEnumFilter = file.lastPathComponent == "ProfileHistoryCameFromSheet.swift"
                    || file.lastPathComponent == "ProfileHistoryView.swift"
                #expect(
                    !executableLines.contains("\"CSV\"")
                        && (!executableLines.contains(".csv") || allowsCsvEnumFilter),
                    "Unexpected CSV reference in \(file.lastPathComponent)"
                )
                // Enforce curly apostrophes in UI copy strings (never straight `'`).
                let stringLiterals = executableLines.matches(of: /"([^"\\]*(?:\\.[^"\\]*)*)"/).map { String($0.1) }
                for literal in stringLiterals where !literal.hasPrefix("profile-") {
                    #expect(!literal.contains("'"), "Straight apostrophe in Profile UI copy \(file.lastPathComponent): \(literal)")
                }
            }
            if path.contains("/App/Profile/") || path.contains("/App/Kit/") {
                #expect(!text.contains(".foregroundColor("), "Deprecated foregroundColor in \(file.lastPathComponent)")
                #expect(!text.contains(".cornerRadius("), "Deprecated cornerRadius in \(file.lastPathComponent)")
            }
        }
    }

    @Test func calendarDayPopoverNeverCrossesDuoFoldOrRightBarAcrossAllGridCells() {
        let container = CGRect(origin: .zero, size: SnapshotWindow.wide.size)
        let fold = CalendarDayPopoverPlacement.defaultFoldRange
        let barEdge = container.maxX - CalendarDayPopoverPlacement.defaultTrailingBarInset
        let cellW: CGFloat = 114
        let cellH: CGFloat = 112

        for row in 0..<6 {
            for col in 0..<7 {
                let anchor = CGRect(
                    x: Spacing.page + CGFloat(col) * (cellW + 8),
                    y: 160 + CGFloat(row) * (cellH + 8),
                    width: cellW,
                    height: cellH
                )
                let frame = CalendarDayPopoverPlacement.resolve(
                    container: container,
                    anchorFrame: anchor,
                    popoverHeight: 320
                )
                #expect(frame.width == 380)
                let overlapsFold = frame.maxX > fold.lowerBound && frame.minX < fold.upperBound
                #expect(!overlapsFold, "Popover crossed vertical fold at row \(row) col \(col): \(frame)")
                #expect(frame.maxX <= barEdge, "Popover overlapped vertical bar at row \(row) col \(col): \(frame)")
                #expect(frame.minX >= container.minX + Spacing.s16)
                #expect(frame.minY >= container.minY + Spacing.s16)
                #expect(frame.maxY <= container.maxY - Spacing.s16)
            }
        }
    }

    @Test func libraryGridUsesDuoColumnCounts() {
        #expect(ProfileLibraryView.columnCount(for: .closed) == 3)
        #expect(ProfileLibraryView.columnCount(for: .tall) == 4)
        #expect(ProfileLibraryView.columnCount(for: .wide) == 4)
    }

    private func swiftFiles(under root: URL) -> [URL] {
        guard let enumerator = FileManager.default.enumerator(
            at: root,
            includingPropertiesForKeys: [.isRegularFileKey],
            options: [.skipsHiddenFiles]
        ) else {
            return []
        }
        return enumerator.compactMap { entry in
            guard let url = entry as? URL, url.pathExtension == "swift" else { return nil }
            return url
        }
    }
}

extension WindowSuites {
    @MainActor
    struct HistoricalBugWindowPropertyTests {
        // MARK: - Live UIWindow keyboard pin without double-offset

        @Test func searchOverlayPinsEightPointsAboveKeyboardAndCoversVerticalBarClosed() async throws {
            let pose = SnapshotWindow.closed
            let (image, bounds) = try await renderSearchWindow(
                pose: pose,
                keyboardHeight: 305,
                trailingBarInset: 84,
                snapshotName: "search-closed-keyboard.png"
            )
            let expectedBottom = pose.size.height - 305 - Spacing.s8
            #expect(abs(bounds.maxY - expectedBottom) <= 2, "Search card bottom \(bounds.maxY) != \(expectedBottom)")
            #expect(bounds.minX <= 12, "Expected left edge near 8 pt in Closed keyboard pose, got \(bounds.minX)")
            #expect(bounds.maxX >= pose.size.width - 12, "Expected right edge near \(pose.size.width - 8) covering vertical bar, got \(bounds.maxX)")
            #expect(image.size.width == pose.size.width)
        }

        @Test func searchOverlayClearsVerticalBarAndPinsAboveBottomBezelWhenKeyboardDownClosed() async throws {
            let pose = SnapshotWindow.closed
            let (_, bounds) = try await renderSearchWindow(
                pose: pose,
                keyboardHeight: 0,
                trailingBarInset: 84,
                snapshotName: "search-closed-keyboard-down.png"
            )
            let expectedBottom = pose.size.height - Spacing.s8
            let expectedMaxX = pose.size.width - 84 - Spacing.s8
            #expect(abs(bounds.maxY - expectedBottom) <= 2, "Search card bottom \(bounds.maxY) != \(expectedBottom)")
            #expect(bounds.minX <= 12, "Expected left edge near 8 pt, got \(bounds.minX)")
            #expect(abs(bounds.maxX - expectedMaxX) <= 4, "Expected right edge near \(expectedMaxX) clearing vertical bar, got \(bounds.maxX)")
        }

        @Test func searchOverlayPinsAboveKeyboardInRightPaneOpenWide() async throws {
            let pose = SnapshotWindow.wide
            let (_, bounds) = try await renderSearchWindow(
                pose: pose,
                keyboardHeight: 288,
                trailingBarInset: 84,
                snapshotName: "search-wide-keyboard.png"
            )
            let expectedBottom = pose.size.height - 288 - Spacing.s8
            #expect(abs(bounds.maxY - expectedBottom) <= 2, "Wide search card bottom \(bounds.maxY) != \(expectedBottom)")
            #expect(bounds.minX >= 475, "Expected Open Wide card in right pane (>= 475), got \(bounds.minX)")
            #expect(bounds.maxX <= pose.size.width - 84, "Expected Open Wide card to clear trailing rail, got \(bounds.maxX)")
        }

        private func renderSearchWindow(
            pose: SnapshotWindow.Pose,
            keyboardHeight: CGFloat,
            trailingBarInset: CGFloat,
            snapshotName: String
        ) async throws -> (UIImage, CGRect) {
            let model = DemoServices.model(.signedOut)
            let search = SearchState()
            search.open(focus: false)

            let root = ZStack {
                Color(.ground).ignoresSafeArea()
                SearchOverlay(
                    search: search,
                    trailingBarInset: trailingBarInset,
                    topSafeInset: 50,
                    bottomSafeInset: 34,
                    onOpenSeries: { _, _, _, _, _ in }
                )
            }
            .environment(model)
            .windowLayout()
            .tint(.white)

            guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else {
                throw SnapshotWindow.SnapshotError.noScene
            }
            let controller = UIHostingController(rootView: root)
            controller.safeAreaRegions = [.container, .keyboard]
            controller.additionalSafeAreaInsets = UIEdgeInsets(top: 50, left: 0, bottom: keyboardHeight, right: trailingBarInset)
            controller.view.backgroundColor = UIColor(named: "Ground")

            let window = UIWindow(windowScene: scene)
            window.frame = CGRect(origin: .zero, size: pose.size)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            defer { window.isHidden = true }

            window.layoutIfNeeded()
            try await Task.sleep(for: .milliseconds(150))

            if keyboardHeight > 0 {
                let keyboardRect = CGRect(
                    x: 0,
                    y: pose.size.height - keyboardHeight,
                    width: pose.size.width,
                    height: keyboardHeight
                )
                let screenRect = window.convert(keyboardRect, to: window.screen.coordinateSpace)
                NotificationCenter.default.post(
                    name: UIResponder.keyboardWillChangeFrameNotification,
                    object: nil,
                    userInfo: [
                        UIResponder.keyboardFrameEndUserInfoKey: NSValue(cgRect: screenRect),
                        UIResponder.keyboardAnimationDurationUserInfoKey: 0.0,
                    ]
                )
                try await Task.sleep(for: .milliseconds(250))
            } else {
                try await Task.sleep(for: .milliseconds(100))
            }

            window.layoutIfNeeded()
            let image = SnapshotWindow.draw(window)
            if let snapDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"], let png = image.pngData() {
                let dirURL = URL(fileURLWithPath: snapDir, isDirectory: true)
                try FileManager.default.createDirectory(at: dirURL, withIntermediateDirectories: true)
                try png.write(to: dirURL.appendingPathComponent(snapshotName))
            }

            let bounds = try #require(whiteCardBounds(in: image))
            return (image, bounds)
        }

        // MARK: - 22bd084b1 + Component #2: Zero horizontal viewport overflow across Duo poses

        @Test func profileAndSignInScreensNeverOverflowViewportHorizontallyAcrossPoses() async throws {
            let signedOut = AppScenes.bundledFallback.signIn
            let scene = try #require(signedOut.scenes.first)

            for pose in SnapshotWindow.all {
                let outWindow = try SnapshotWindow.show(
                    SignedOutScreen(signIn: signedOut, scene: scene)
                        .environment(DemoServices.model(.signedOut)),
                    in: pose
                )
                try await Task.sleep(for: .milliseconds(250))
                assertNoHorizontalOverflow(in: outWindow, pose: pose, label: "SignedOutScreen")
                outWindow.isHidden = true

                for username in ["alex", "nina", "mara"] {
                    let sections: [YouSection] = switch username {
                    case "alex": YouSection.allCases
                    case "mara": [.overview, .library, .circle]
                    default: [.overview]
                    }
                    for section in sections {
                        let model = DemoServices.model(.signedIn)
                        let session = ProfileSession(username: username, region: "GB")
                        let root = NavigationStack {
                            ProfileShellView(session: session, section: .constant(section))
                                .seriesNavigation()
                                .memberNavigation(path: .constant(NavigationPath()))
                        }
                        .environment(model)

                        let window = try SnapshotWindow.show(root, in: pose)
                        try await Task.sleep(for: .milliseconds(300))
                        assertNoHorizontalOverflow(in: window, pose: pose, label: "Profile.\(username).\(section.rawValue)")
                        window.isHidden = true
                    }
                }
            }
        }

        private func assertNoHorizontalOverflow(in window: UIWindow, pose: SnapshotWindow.Pose, label: String) {
            let expectedMaxWidth = pose.size.width - pose.bar
            for scroll in allScrollViews(in: window) where scroll.bounds.width >= expectedMaxWidth - 10 {
                // Ignore intentional single-row horizontal carousels (e.g. Library shelf chips).
                let isVerticalScroller = scroll.bounds.height >= pose.size.height * 0.5
                    || scroll.contentSize.height > scroll.bounds.height + 1
                guard isVerticalScroller else { continue }
                #expect(
                    scroll.contentSize.width <= scroll.bounds.width + 1.0,
                    "\(label) in \(pose.name) overflowed horizontally: contentSize.width=\(scroll.contentSize.width) > bounds.width=\(scroll.bounds.width)"
                )
            }
        }

        private func allScrollViews(in view: UIView) -> [UIScrollView] {
            var found: [UIScrollView] = []
            if let scroll = view as? UIScrollView { found.append(scroll) }
            for child in view.subviews {
                found.append(contentsOf: allScrollViews(in: child))
            }
            return found
        }

        private func whiteCardBounds(in image: UIImage) -> CGRect? {
            guard let cg = image.cgImage else { return nil }
            let width = cg.width
            let height = cg.height
            let bytesPerRow = width * 4
            var rgba = [UInt8](repeating: 0, count: height * bytesPerRow)
            guard let context = CGContext(
                data: &rgba,
                width: width,
                height: height,
                bitsPerComponent: 8,
                bytesPerRow: bytesPerRow,
                space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return nil }
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))

            var minX = Int.max
            var maxX = Int.min
            var minY = Int.max
            var maxY = Int.min

            for y in 0..<height {
                var rowCount = 0
                var rowMinX = Int.max
                var rowMaxX = Int.min
                for x in stride(from: 0, to: width, by: 2) {
                    let offset = y * bytesPerRow + x * 4
                    if rgba[offset] >= 245 && rgba[offset + 1] >= 245 && rgba[offset + 2] >= 245 {
                        rowCount += 1
                        rowMinX = min(rowMinX, x)
                        rowMaxX = max(rowMaxX, x)
                    }
                }
                if rowCount >= 10 {
                    minY = min(minY, y)
                    maxY = max(maxY, y)
                    minX = min(minX, rowMinX)
                    maxX = max(maxX, rowMaxX)
                }
            }

            guard minX < maxX, minY < maxY else { return nil }
            return CGRect(
                x: CGFloat(minX) / image.scale,
                y: CGFloat(minY) / image.scale,
                width: CGFloat(maxX - minX) / image.scale,
                height: CGFloat(maxY - minY) / image.scale
            )
        }
    }
}
