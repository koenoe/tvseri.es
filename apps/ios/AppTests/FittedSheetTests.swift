import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Every fitted sheet (`FittedSheet`) is exactly its content plus its
    /// bar, wherever it shows as a sheet: held tall, and on an iPhone the
    /// landing's decade card. Its content starts right under the bar and its
    /// foot meets the bottom safe area, so nothing scrolls and nothing is
    /// left empty (16 Dec: a constant 66 pt bar left every one 8 short of
    /// the Duo's 74; an iPhone 18 Pro's is 70, so the sheet measures it).
    @MainActor
    struct FittedSheetTests {
        private static let tulsaKing = 153_312

        @Test(arguments: [false, true])
        func aPresentationSettlesEvenWhenUIKitDeclinesItsCompletion(accepted: Bool) async {
            var count = 0
            let controller = SettledController { count += 1 }
            var finish: (@MainActor () -> Void)?
            controller.afterTransition { completion in
                finish = completion
                return accepted
            }
            await SnapshotWindow.frames(2)
            #expect(count == (accepted ? 0 : 1))
            finish?()
            await SnapshotWindow.frames(2)
            #expect(count == 1)
        }

        @Test func aDifferentInlineBarStillMeasuresGrowth() {
            #expect(FittedSheet.height(content: CGSize(width: 653, height: 300), bar: 16, openingWidth: 653) == nil)
            #expect(FittedSheet.height(content: CGSize(width: 653, height: 300), bar: 66, openingWidth: 653) == 366)
            #expect(FittedSheet.height(content: CGSize(width: 653, height: 352), bar: 66, openingWidth: 653) == 418)
        }

        @Test func narrowingBeforeThePoseChangesCannotMoveADetent() {
            let folded = CGSize(width: 450, height: 720)
            #expect(FittedSheet.height(content: folded, bar: 74, openingWidth: 653) == nil)
        }

        @Test func synopsisOpensAtItsColumnWidth() async throws {
            let pose = SnapshotWindow.sheetPose
            guard pose.name == "tall" else { return }
            func height(_ text: String, at width: CGFloat) -> CGFloat {
                let host = UIHostingController(rootView: SynopsisParagraphs(text: text))
                return host.sizeThatFits(in: CGSize(width: width, height: 500)).height
            }
            // Find the first run that needs a second line at the old width.
            let line = height("i", at: 601)
            var low = 1
            var high = 160
            while high - low > 1 {
                let mid = (high + low) / 2
                if height(String(repeating: "i", count: mid), at: 601) > line { high = mid } else { low = mid }
            }
            let text = String(repeating: "i", count: high)
            try #require(height(text, at: 601) > height(text, at: 605))
            let window = try SnapshotWindow.show(Color.black.sheet(isPresented: .constant(true)) {
                SynopsisSheet(text: text, title: "Synopsis", column: .init(minX: 32, width: 605)) {}
            }, in: pose, systemInsets: pose.systemInsets)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { Self.geometry(in: window) != nil }))
            await SnapshotWindow.frames(untilStill: { Self.geometry(in: window) })
            let measured = try #require(Self.geometry(in: window))
            let fit = measured.bar + height(text, at: 605) + SynopsisSheet.top + SynopsisSheet.bottom + measured.bottom
            #expect(abs(measured.sheetHeight - fit) <= 1)
        }

        @Test(arguments: ["storyline", "season", "upTo", "decade"])
        func aFittedSheetIsItsContentPlusItsBar(_ sheet: String) async throws {
            let pose = SnapshotWindow.sheetPose
            let window = try SnapshotWindow.show(try Self.root(sheet), in: pose, systemInsets: pose.systemInsets)
            defer { window.isHidden = true }

            let shown = await SnapshotWindow.frames(until: { SnapshotWindow.presentedView(in: window) != nil && Self.geometry(in: window) != nil }, limit: 900)
            try #require(shown, "\(sheet): the sheet never showed its content")
            await SnapshotWindow.frames(untilStill: { Self.geometry(in: window) })
            let measured = try #require(Self.geometry(in: window), "\(sheet): no sheet, bar or content")

            let width = FittedSheet.width(in: pose.size.width, pose: Pose(pose.size))
            #expect(abs(measured.sheetWidth - width) <= 1)
            #expect(abs(measured.contentTop - measured.bar) <= 1, "\(sheet): the content starts \(measured.contentTop) down, under a \(measured.bar) bar")
            let fit = measured.bar + measured.contentHeight + measured.bottom
            #expect(abs(measured.sheetHeight - fit) <= 1, "\(sheet): the sheet is \(measured.sheetHeight), its bar, content and foot \(fit)")
        }

        /// One case per presentation (series synopsis and biography share
        /// a sheet). DesignSystemGuardrailTests checks this against callers.
        enum Presentation: String, CaseIterable {
            case synopsis = "Series/Overlays/SeriesPageOverlays.swift"
            case biography = "Person/PersonOverlays.swift"
            case signIn = "SignIn/SignInSheet.swift"
            case decade = "Landing/DecadeLandscape.swift"
            case season = "Series/SeasonPanel.swift"
            case remote = "Remote/RemoteSheet.swift"
            case upTo = "Series/UpToSheet.swift"
            case welcome = "Welcome/WelcomeSeriesCard.swift"
        }

        @Test(arguments: Presentation.allCases)
        func theSheetStaysStillOrGrowsSmoothly(_ kind: Presentation) async throws {
            let item: SeriesSheet? = switch kind {
            case .season: .season
            case .remote: .remote
            case .upTo: .upTo()
            default: nil
            }
            if let item {
                AccessibilityTree.enable()
                for form in [SnapshotWindow.sheetPose, SnapshotWindow.closed] {
                    try await Self.motion(item, in: form)
                }
            }
            let pose = SnapshotWindow.sheetPose
            let tile = WelcomeTile.tulsaKing()
            let path = "/api/app/series/\(tile.seriesId)/history"
            let gate = DemoGate([path])
            let history = try WelcomeCardSwapWindowTests.longSeason()
            let model = DemoServices.model(.signedIn, gates: [gate], answers: [
                path: history, "/api/app/series/\(tile.seriesId)": WelcomeCardSwapWindowTests.cardSeries(lines: 1, longest: 2)
            ])
            await model.refresh()
            let series: Series = try await model.load(.series(tile.seriesId, region: model.welcomeRegion))
            let page = SeriesPage(id: tile.seriesId, region: model.welcomeRegion, model: model)
            let toast = ToastCenter()
            let body: AnyView
            switch kind {
            case .synopsis:
                body = AnyView(SynopsisSheet(series: series) {})
            case .biography:
                body = AnyView(SynopsisSheet(text: "An American actor, born in Hollywood.", title: "Biography") {})
            case .signIn:
                body = AnyView(SignInSheet(overlay: .signIn) {})
            case .decade:
                let item = try JSONDecoder().decode(Landing.LandscapeItem.self, from: Data(Self.decade.utf8))
                body = AnyView(DecadeSheet(item: item) {})
            case .season:
                body = AnyView(SeasonSheet(page: page, series: series) {})
            case .remote:
                body = AnyView(RemoteSheet(series: series, page: page, toast: toast) {})
            case .upTo:
                body = AnyView(UpToSheet(page: page, series: series, toast: toast) {})
            case .welcome:
                let run = WelcomeRun(at: .watching, model: model)
                await run.load(model)
                let welcome = try #require(run.session.welcome)
                body = AnyView(WelcomeSeriesCard(part: .watching, tile: tile, welcome: welcome, onBackdrop: { _, _ in }, onAnswer: { _, _ in }))
            }
            AccessibilityTree.enable()
            let root = Color.black.sheet(isPresented: .constant(true)) { body }.environment(model)
            let window = try SnapshotWindow.show(root, in: pose, systemInsets: pose.systemInsets)
            window.rootViewController?.traitOverrides.horizontalSizeClass = pose.name == "tall" ? .regular : .compact
            defer {
                window.rootViewController?.dismiss(animated: false)
                window.isHidden = true
            }
            try #require(await SnapshotWindow.frames(until: { SnapshotWindow.presentedView(in: window) != nil }))
            let view = try #require(SnapshotWindow.presentedView(in: window))
            try #require(await SnapshotWindow.frames(until: { SnapshotWindow.presented(in: window)?.transitionCoordinator == nil }))
            await SnapshotWindow.frames(5)
            let opening = view.bounds.height

            func press(_ label: String) throws {
                let button = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix(label) }, "\(kind) missing \(label)")
                try #require(button.accessibilityActivate())
            }

            func observe(_ label: String, _ change: () async throws -> Void) async throws {
                let start = view.bounds.height
                var heights = [start]
                var targets = [start]
                var times = [CACurrentMediaTime()]
                var moving = false
                var offsets: [CGFloat] = []
                let scroll = try #require(view.descendants(UIScrollView.self).first)
                var empty = 0
                let format = UIGraphicsImageRendererFormat()
                format.scale = 0.5
                let area = CGRect(x: 20, y: 78, width: view.bounds.width - 40, height: start - 100)
                let renderer = UIGraphicsImageRenderer(bounds: area, format: format)
                try await change()
                for _ in 0..<26 {
                    await SnapshotWindow.frames(1)
                    let layer = try #require(view.layer.presentation())
                    if let content = scroll.layer.presentation() {
                        offsets.append(content.convert(CGPoint.zero, to: layer).y)
                    }
                    times.append(CACurrentMediaTime())
                    heights.append(layer.bounds.height)
                    targets.append(view.bounds.height)
                    moving = moving || abs(view.bounds.height - layer.bounds.height) > 0.5
                    let image = renderer.image { context in
                        // drawHierarchy omits the presentation material behind
                        // translucent labels. Composite onto the sheet's ground.
                        (kind == .remote ? UIColor.white : .black).setFill()
                        context.fill(area)
                        view.drawHierarchy(in: view.bounds, afterScreenUpdates: false)
                    }
                    let bytes = try Pixels(image).bytes
                    if !stride(from: 0, to: bytes.count, by: 4).contains(where: { kind == .remote ? bytes[$0] < 150 : bytes[$0] > 100 }) {
                        empty += 1
                    }
                }
                let growth = view.bounds.height - start
                Measures.record("\(kind) \(label) \(heights), offsets \(offsets), empty \(empty)")
                #expect((offsets.max() ?? 0) - (offsets.min() ?? 0) <= 1, "\(kind) \(label) moved relative to the bar")
                #expect(empty == 0, "\(kind) \(label) had \(empty) empty frames")
                #expect(abs((heights.last ?? 0) - view.bounds.height) <= 1)
                if kind == .welcome || kind == .upTo { #expect(abs(growth) < 1, "\(kind) \(label) grew by \(growth)") }
                #expect(growth < 1 || moving, "\(kind) \(label) stepped \(growth)")
                let changes = zip(targets, targets.dropFirst()).filter { abs($1 - $0) > 1 }
                #expect(changes.count <= 1, "\(kind) \(label) changed target twice")
                for i in 1..<heights.count {
                    let delta = heights[i] - heights[i - 1]
                    #expect(delta >= -0.5, "\(kind) \(label) shrank \(delta)")
                    if times[i] - times[i - 1] < 0.025 {
                        #expect(delta <= max(1, growth / 2), "\(kind) \(label) stepped \(delta) of \(growth)")
                    }
                }
            }
            if kind == .welcome {
                try await observe("picker") { try press("I’m up to") }
            }
            try await observe("answer") {
                await gate.open()
                if kind == .season || kind == .remote {
                    let fixture = kind == .remote ? "series-me/new" : "series-me/partway"
                    let me = try JSONDecoder().decode(SeriesMe.self, from: Data(TestPictures.answer(fixture).utf8))
                    model.seriesStore.receive(tile.seriesId, me: me)
                }
            }
            switch kind {
            case .remote:
                // The section that only an airing member answer carries.
                let airing = try JSONDecoder().decode(SeriesMe.self, from: Data(TestPictures.answer("series-me/airing").utf8))
                try await observe("Wait to binge") { model.seriesStore.receive(tile.seriesId, me: airing) }
            case .upTo, .welcome:
                try #require(await SnapshotWindow.frames(until: { page.history != nil }))
                for season in ["Season 2", "Season 1"] {
                    try await observe(season) { try press(season) }
                }
                if kind == .welcome {
                    try await observe("Back") { try press("Back") }
                    #expect(abs(view.bounds.height - opening) < 1)
                } else {
                    try await observe("episode") { try press("Up to S01E01") }
                    for when in UpToWhen.allCases {
                        try await observe(when.label) { try press(when.label) }
                    }
                }
            default:
                break
            }
            if kind == .season || kind == .remote {
                #expect(view.bounds.height > opening + 1, "\(kind) never exercised growth")
            }
        }

        /// Read the same three landmarks in the system sheet and the
        /// closed card. A constant gap above the tab row alone misses a
        /// button shoved through the foot before the sheet catches up.
        private struct Closed: View {
            let item: SeriesSheet
            let page: SeriesPage
            let series: Series
            let toast: ToastCenter
            @Namespace private var episodes

            var body: some View {
                let overlays = SeriesPageOverlays(page: page, series: series, toast: toast, episodes: episodes, onEpisodeStep: { _ in }, onOpenHistory: { _ in }, onClose: {})
                ClosedBottomCard(item: item, style: { $0.cardStyle }, onClose: {}) { sheet in
                    overlays.cardHeader(sheet).recordsSnapshotFrame("fitted-title")
                } content: { sheet, height in
                    overlays.cardBody(sheet, maxContentHeight: height)
                } background: { sheet, expanded in
                    overlays.cardFill(sheet, expanded: expanded)
                }
            }
        }

        /// A public Wait offer, Continue in the store, or the seasons in
        /// history must all fit from the opening, including on a closed card.
        private static func motion(_ item: SeriesSheet, in pose: SnapshotWindow.Pose) async throws {
            let tile = WelcomeTile.tulsaKing()
            let path = "/api/app/series/\(tile.seriesId)"
            let data = try WelcomeCardSwapWindowTests.longSeason()
            let airing = try JSONDecoder().decode(SeriesMe.self, from: Data(TestPictures.answer("series-me/airing").utf8))
            let wait = try #require(airing.remote.wait)
            let answer = DemoContract.edited(WelcomeCardSwapWindowTests.cardSeries(lines: 1, longest: 2)) {
                if item == .remote { $0["wait"] = ["offer": wait.meta, "season": wait.seasonNumber] }
            }
            let model = DemoServices.model(.signedIn, answers: [path: answer, "\(path)/history": data])
            await model.refresh()
            let series: Series = try await model.load(.series(tile.seriesId, region: model.welcomeRegion))
            let page = SeriesPage(id: tile.seriesId, region: model.welcomeRegion, model: model)
            let toast = ToastCenter()
            let closed = pose.name == "closed"
            let sheet: AnyView
            switch item {
            case .season:
                let me = try JSONDecoder().decode(SeriesMe.self, from: Data(TestPictures.answer("series-me/partway").utf8))
                try #require(me.nextUp != nil)
                model.seriesStore.receive(tile.seriesId, me: me)
                sheet = AnyView(SeasonSheet(page: page, series: series) {})
            case .remote:
                try #require(page.series?.wait != nil && page.me == nil)
                sheet = AnyView(RemoteSheet(series: series, page: page, toast: toast) {})
            case .upTo:
                let history = try JSONDecoder().decode(SeriesHistory.self, from: Data(data.utf8))
                model.seriesStore.receive(tile.seriesId, history: history)
                sheet = AnyView(UpToSheet(page: page, series: series, toast: toast) {})
            default: return
            }
            let names: Set<String> = ["overlay-surface", "fitted-title", "fitted-first", "fitted-last"]
            let root = closed
                ? AnyView(Closed(item: item, page: page, series: series, toast: toast))
                : AnyView(Color.black.sheet(isPresented: .constant(true)) { sheet })
            let window = try SnapshotWindow.show(root.environment(model).environment(\.snapshotLandmarks, names), in: pose, systemInsets: closed ? nil : pose.systemInsets)
            defer {
                window.rootViewController?.dismiss(animated: false)
                window.isHidden = true
            }
            window.rootViewController?.traitOverrides.horizontalSizeClass = pose.name == "tall" ? .regular : .compact
            func probe(_ name: String) -> UIView? {
                window.descendants(UIView.self).first { $0.accessibilityIdentifier == name }
            }
            try #require(await SnapshotWindow.frames(until: { probe("fitted-last") != nil }))
            let outer = try #require(closed ? probe("overlay-surface") : SnapshotWindow.presentedView(in: window))
            let opening = outer.bounds.height
            var heightDrift: CGFloat = 0
            for _ in 0..<36 {
                await SnapshotWindow.frames(1)
                heightDrift = max(heightDrift, abs(outer.bounds.height - opening))
            }
            let label = "\(item) \(pose.name)"
            #expect(heightDrift < 1, "\(label) changed by \(heightDrift) during entrance")

            func landmarks() throws -> (edge: CGFloat, head: CGFloat, foot: CGFloat) {
                // The member reply replaces the Remote's ghosts, including their probes.
                let title = closed ? probe("fitted-title") : NavigationBars.shown(in: window).last
                let top = try #require(item == .season ? title : probe("fitted-first"))
                let last = try #require(probe("fitted-last"))
                let screen = try #require(window.layer.presentation())
                func frame(_ view: UIView) throws -> CGRect {
                    let layer = try #require(view.layer.presentation())
                    return layer.convert(layer.bounds, to: screen)
                }
                return try (frame(outer).minY, frame(top).minY, frame(last).maxY)
            }
            if closed, case .upTo = item {
                // The outer form scrolls too. Put the button and tabs in view together.
                let form = try #require(window.descendants(UIScrollView.self).first)
                let dy = try landmarks().foot - form.convert(form.bounds, to: window).maxY
                if dy > 0 {
                    form.contentOffset.y += dy + 4
                    await SnapshotWindow.frames(3)
                }
            }
            let before = try landmarks()
            #expect(before.head >= before.edge && before.foot <= window.bounds.maxY)
            if item == .remote {
                model.seriesStore.receive(tile.seriesId, me: airing)
            } else if case .upTo = item {
                let tab = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("Season 2") })
                try #require(tab.accessibilityActivate())
            }
            var edgeDrift: CGFloat = 0
            var headerDrift: CGFloat = 0
            var footDrift: CGFloat = 0
            for _ in 0..<32 {
                await SnapshotWindow.frames(1)
                let now = try landmarks()
                edgeDrift = max(edgeDrift, abs(now.edge - before.edge))
                headerDrift = max(headerDrift, abs((now.head - now.edge) - (before.head - before.edge)))
                footDrift = max(footDrift, abs(now.foot - before.foot))
            }
            Measures.record("\(label) \(before) travel \(edgeDrift), \(headerDrift), \(footDrift)", file: "growth")
            #expect(edgeDrift < 1, "\(label) edge drift \(edgeDrift)")
            #expect(headerDrift < 1, "\(label) header drift \(headerDrift)")
            #expect(footDrift < 1, "\(label) foot drift \(footDrift)")
        }

        private static func root(_ sheet: String) throws -> AnyView {
            let series: SeriesSheet? = switch sheet {
            case "storyline": .storyline
            case "season": .season
            case "upTo": .upTo()
            default: nil
            }
            if let series {
                return AnyView(
                    NavigationStack {
                        SeriesScreen(id: tulsaKing).toolbarVisibility(.hidden, for: .navigationBar)
                    }
                    .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: series))
                    .environment(DemoServices.model(.signedIn))
                )
            }
            let item = try JSONDecoder().decode(Landing.LandscapeItem.self, from: Data(decade.utf8))
            return AnyView(
                Color.black
                    .sheet(isPresented: .constant(true)) { DecadeSheet(item: item) {} }
                    .environment(DemoServices.model(.signedOut))
            )
        }

        private struct Geometry: Equatable {
            let sheetWidth: CGFloat
            let sheetHeight: CGFloat
            /// The navigation bar's foot in the sheet: the grabber band and the bar.
            let bar: CGFloat
            let contentTop: CGFloat
            let contentHeight: CGFloat
            let bottom: CGFloat
        }

        private static func geometry(in window: UIWindow) -> Geometry? {
            guard let view = SnapshotWindow.presentedView(in: window),
                  let scroll = view.descendants(UIScrollView.self).first, scroll.contentSize.height > 0,
                  let bar = view.descendants(UINavigationBar.self).first(where: { !$0.isHidden }) else { return nil }
            return Geometry(
                sheetWidth: view.bounds.width,
                sheetHeight: view.bounds.height,
                bar: bar.convert(bar.bounds, to: view).maxY,
                contentTop: scroll.convert(CGPoint.zero, to: view).y,
                contentHeight: scroll.contentSize.height,
                bottom: view.safeAreaInsets.bottom
            )
        }

        static let decade = """
        {"backdrop":"","bar":100,"cell":{"height":50,"left":0,"top":0,"votesLine":true,"width":50},"id":1399,"kicker":"2011 · Drama","meta":[],"reason":"The most-rated series of the decade, by a wide margin.","seasons":"8 seasons","title":"Game of Thrones","votes":"24,000"}
        """
    }
}
