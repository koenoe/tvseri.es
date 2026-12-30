import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// Property tests locking down every historical App/UI regression and design-skill
/// invariant across layouts, poses, buttons and Duo transitions.
@MainActor
struct HistoricalBugPropertyTests {
    // MARK: - 39dd314cd / beaa4a2d7: a header link's ghost is its box

    @Test(arguments: ["Calendar", "Your profile"])
    func aHeaderLinksGhostMatchesTheLoadedButton(title: String) {
        let bounds = CGSize(width: 400, height: 100)
        let loaded = UIHostingController(rootView: HeaderLinkButton(title: title) {}).sizeThatFits(in: bounds)
        let ghost = UIHostingController(rootView: HeaderLinkGhost(title: title)).sizeThatFits(in: bounds)
        #expect(abs(loaded.width - ghost.width) < 0.5, "\(title): width \(ghost.width) != \(loaded.width)")
        #expect(abs(loaded.height - ghost.height) < 0.5, "\(title): height \(ghost.height) != \(loaded.height)")
    }

    // MARK: - 359e3cccd: FoldPanes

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

    // MARK: - OverlayPresenter PRNG state-machine fuzz

    /// Random opens, closes, folds, sheet dismissals and finished
    /// animations: never two forms at once, and once every dismissal has
    /// finished, the last request is up (or nothing, after a close).
    @Test func overlayPresenterShowsOneFormAndLandsOnTheLastRequest() {
        enum Target: String, @MainActor DuoOverlay {
            case remote, history, picker
            var id: String { rawValue }
            var wideForm: DuoWideForm {
                switch self {
                case .remote: .popover
                case .history: .modal
                case .picker: .sheet
                }
            }
            var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit) }
        }

        var pending: [@MainActor () -> Void] = []
        let presenter = OverlayPresenter<Target>(transitions: OverlayTransitions { _, change, done in
            change()
            if let done { pending.append(done) }
        })
        presenter.syncLayout(pose: .closed, wide: false)

        var random = SeededGenerator(seed: 0x5EED_CAFE_BABE_1234)
        func nextInt(_ upper: Int) -> Int { Int.random(in: 0..<upper, using: &random) }

        let targets: [Target] = [.remote, .history, .picker]
        let poses: [(Pose, Bool)] = [(.closed, false), (.tall, false), (.wide, true), (.wide, false)]
        var expected: Target?

        /// What UIKit and SwiftUI do in the end: the sheet appears or goes,
        /// every animation finishes.
        func settleEverything() {
            for _ in 0..<8 {
                if presenter.sheetTarget != nil { presenter.sheetDidAppear() }
                if presenter.isDismissing { presenter.sheetDidDismiss() }
                let done = pending
                pending = []
                done.forEach { $0() }
            }
        }

        for step in 0..<400 {
            switch nextInt(6) {
            case 0, 1:
                let target = targets[nextInt(targets.count)]
                let toggle = nextInt(2) == 0
                if toggle, presenter.activeTarget == target {
                    expected = nil
                } else if presenter.activeTarget != target {
                    expected = target
                }
                presenter.open(target, toggle: toggle)
            case 2:
                presenter.close()
                expected = nil
            case 3:
                let (pose, wide) = poses[nextInt(poses.count)]
                presenter.syncLayout(pose: pose, wide: wide)
            case 4:
                if presenter.sheetTarget != nil { presenter.sheetDidAppear() }
                presenter.sheetDidDismiss()
            default:
                let done = pending
                pending = []
                done.forEach { $0() }
            }

            let forms = [presenter.sheetTarget, presenter.cardTarget, presenter.panelTarget].compactMap(\.self)
            #expect(forms.count <= 1, "step \(step): two forms up at once")

            if step % 25 == 24 {
                settleEverything()
                #expect(!presenter.isDismissing, "step \(step): a dismissal never finished")
                #expect(presenter.activeTarget == expected, "step \(step): \(String(describing: presenter.activeTarget)) up, \(String(describing: expected)) asked for")
                expected = presenter.activeTarget
            }
        }
    }

    // MARK: - Component #2: ProfileHandleText properties

    @Test func profileHandleFontSizeRespectsBoundsAndIsMonotonicWithWidth() {
        let usernames = ["a", "alex", "koen", "honorable-hummingbird-000", "mmmmmmmmmmmmmmmmmmmmmm"]
        let widths: [CGFloat] = [160, 240, 336, 420, 605, 821]

        for username in usernames {
            var previous: CGFloat = 0
            for width in widths {
                let size = ProfileHandleText.fittedFontSize(username: username, width: width)
                #expect(size >= 16 && size <= 32)
                #expect(size >= previous, "Font size shrunk as width grew for \(username) at \(width)")
                previous = size
            }
        }
    }

    // MARK: - 6ae97aa99: SeenBeforePrompt survives AX5 with long titles without clipping

    /// The question wraps: it was cut off at one line.
    @Test func seenBeforePromptFitsClosedWidthAtAccessibility5WithLongTitle() throws {
        // The question carries the title, the server's words.
        func size(_ title: String) throws -> CGSize {
            let stick = DemoRecordedSeries.stick.replacing("Seen Stick before?", with: "Seen \(title) before?")
            let series = try JSONDecoder().decode(Series.self, from: Data(stick.utf8))
            let prompt = try #require(series.prompt)
            try #require(prompt.question.contains(title))
            return UIHostingController(
                rootView: SeenBeforePrompt(seriesID: series.id, title: title, prompt: prompt, onStarting: {}, onUpTo: nil, onFinished: {}, onNotNow: {}, onOpenCircle: nil)
                    .environment(DemoServices.model(.signedOut))
                    .environment(\.kitWide, false)
                    .environment(\.dynamicTypeSize, .accessibility5)
            ).sizeThatFits(in: CGSize(width: 336, height: 10_000))
        }
        let long = try size("The Extraordinarily Long Fictional Television Series Title"), short = try size("Ted")
        #expect(long.width <= 336 + 0.5)
        #expect(long.height > short.height + 100, "the long title's question is \(long.height) tall, a short one's \(short.height)")
    }

    // MARK: - bdddd53ab & 8b1c038bd: Day zero's setup copy

    /// Finish setting up never offers a CSV or
    /// Trakt import, in its row or its empty states.
    @Test func dayZeroNeverOffersCsvOrTrakt() throws {
        let dayZero = try JSONDecoder().decode(ProfileOverview.self, from: Data(TestPictures.answer("profile-overview/day-zero").utf8))
        let setup = try #require(dayZero.owner?.setup)
        let empties = [setup.empty.thisWeek]
        let words = [setup.title, setup.line, setup.action] + empties.flatMap { [$0.title, $0.body, $0.action] }
        for haystack in words {
            #expect(!haystack.localizedStandardContains("csv"))
            #expect(!haystack.localizedStandardContains("trakt"))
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
        #expect(ProfileLibraryView.columnCount(for: .closed, sidebarBeside: false) == 2)
        #expect(ProfileLibraryView.columnCount(for: .tall, sidebarBeside: false) == 3)
        #expect(ProfileLibraryView.columnCount(for: .wide, sidebarBeside: true) == 3)
        #expect(ProfileLibraryView.columnCount(for: .wide, sidebarBeside: false) == 4)
    }

    @Test func calendarClosedDotMarksDeduplicatePerShowAndRespectOrder() throws {
        let json = #"""
        {
          "allHeld": false,
          "date": "2026-12-04",
          "episodeCount": 5,
          "hasFinale": true,
          "hasPremiere": true,
          "summary": "4 series · 5 episodes",
          "tickets": [
            {
              "code": "S03E01",
              "dateText": "Fri Dec 4",
              "episode": 1,
              "episodesCount": 1,
              "held": false,
              "kind": "premiere",
              "label": "Season 3 premiere",
              "note": null,
              "onWatchlist": true,
              "release": "weekly",
              "season": 3,
              "seriesId": 100
            },
            {
              "code": "S03E02",
              "dateText": "Fri Dec 4",
              "episode": 2,
              "episodesCount": 1,
              "held": false,
              "kind": "episode",
              "label": "Episode 2",
              "note": null,
              "onWatchlist": true,
              "release": "weekly",
              "season": 3,
              "seriesId": 100
            },
            {
              "code": "S01E10",
              "dateText": "Fri Dec 4",
              "episode": 10,
              "episodesCount": 1,
              "held": false,
              "kind": "finale",
              "label": "Season finale",
              "note": null,
              "onWatchlist": false,
              "release": "weekly",
              "season": 1,
              "seriesId": 200
            },
            {
              "code": "S02E03",
              "dateText": "Fri Dec 4",
              "episode": 3,
              "episodesCount": 1,
              "held": false,
              "kind": "episode",
              "label": "Episode 3",
              "note": null,
              "onWatchlist": false,
              "release": "weekly",
              "season": 2,
              "seriesId": 300
            },
            {
              "code": "S04E01",
              "dateText": "Fri Dec 4",
              "episode": 1,
              "episodesCount": 1,
              "held": true,
              "kind": "premiere",
              "label": "Season 4 premiere",
              "note": null,
              "onWatchlist": false,
              "release": "weekly",
              "season": 4,
              "seriesId": 400
            }
          ]
        }
        """#
        let day = try JSONDecoder().decode(ProfileCalendar.Day.self, from: Data(json.utf8))
        let marks = ProfileCalendarDayCell.dotMarks(for: day)
        // Series 100 has 2 tickets so deduplicates to its leading mark; held overrides kind -> .held.
        #expect(marks == [.premiere, .finale, .episode, .held])
        #expect(marks.prefix(3).count == 3)
        #expect(marks.count - 3 == 1)
    }

    @Test func thisWeekGhostMatchesLoadedTicketHeight() throws {
        let model = DemoServices.model(.signedIn)
        let sampleItem = HomeMe.placeholderFull.thisWeek[0]
        for width in [CGFloat(336), CGFloat(400)] {
            let loadedHost = UIHostingController(
                rootView: ScheduleTicketView(item: sampleItem)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(width: width)
                    .environment(model)
                    .environment(\.pose, width < 380 ? .closed : .wide)
            )
            let ghostHost = UIHostingController(
                rootView: ScheduleTicketGhost()
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(width: width)
            )
            let loadedSize = loadedHost.sizeThatFits(in: CGSize(width: width, height: 400))
            let ghostSize = ghostHost.sizeThatFits(in: CGSize(width: width, height: 400))
            #expect(ghostSize.height >= 100, "ScheduleTicketGhost collapsed at width \(width): \(ghostSize.height)")
            #expect(
                abs(ghostSize.height - loadedSize.height) <= 4,
                "Ticket ghost height \(ghostSize.height) diverged from loaded ticket \(loadedSize.height) at width \(width)"
            )
        }

        for (pose, width) in [(Pose.closed, CGFloat(336)), (.wide, CGFloat(887))] {
            let sectionHost = UIHostingController(
                rootView: ThisWeekGhost(count: 3, head: .sample)
                    .frame(width: width)
                    .environment(\.pose, pose)
            )
            let measured = sectionHost.sizeThatFits(in: CGSize(width: width, height: 600))
            #expect(measured.height >= 160, "ThisWeekGhost collapsed in \(pose): \(measured.height)")
            #expect(measured.width <= width + 0.5, "ThisWeekGhost overflowed width \(width) in \(pose)")
        }

        // On a phone the ghost holds as many tickets as last time and, past
        // three, the "N more this week" pill: the loaded week lands where it was.
        let week = HomeMe.placeholderFull.thisWeek
        #expect(week.count >= 4, "The placeholder week needs a fourth ticket for the 4+ hint")
        for count in [3, 4] {
            let width = CGFloat(336)
            // Each at its own height: the section stretches to a taller offer.
            let ghostHost = UIHostingController(
                rootView: ThisWeekGhost(count: count, head: .sample)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(width: width)
                    .environment(\.pose, .closed)
            )
            let loadedHost = UIHostingController(
                rootView: ThisWeekSection(items: Array(week.prefix(count)), head: .sample)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(width: width)
                    .environment(model)
                    .environment(\.pose, .closed)
            )
            let ghost = ghostHost.sizeThatFits(in: CGSize(width: width, height: 2000)).height
            let loaded = loadedHost.sizeThatFits(in: CGSize(width: width, height: 2000)).height
            // Each ticket ghost may differ from its ticket by 4 pt (above);
            // a missing pill would be 48 pt.
            #expect(abs(ghost - loaded) <= 12, "ThisWeekGhost(count: \(count)) is \(ghost) tall, the loaded week \(loaded)")
        }
    }

    @Test func closedCardDragSettlesOnTheRightDetent() {
        // Exhaustive detent + dismiss physics properties.
        for sizing in [ClosedBottomCardSizing.fit, .expandable, .large] {
            for expanded in [false, true] {
                #expect(
                    ClosedCardDragMath.outcome(dy: 250, predicted: 250, sizing: sizing, expanded: expanded) == .dismiss,
                    "Decisive downward drag must dismiss \(sizing) expanded=\(expanded)"
                )
                #expect(
                    ClosedCardDragMath.outcome(dy: 40, predicted: 450, sizing: sizing, expanded: expanded) == .dismiss,
                    "Fast downward flick must dismiss \(sizing) expanded=\(expanded)"
                )
                #expect(
                    ClosedCardDragMath.outcome(dy: 30, predicted: 40, sizing: sizing, expanded: expanded) == .snapBack,
                    "Small downward drag must snap back for \(sizing) expanded=\(expanded)"
                )
                #expect(
                    ClosedCardDragMath.liveOffset(dy: 42, sizing: sizing, expanded: expanded) == 42,
                    "Downward liveOffset must track 1:1"
                )
            }
        }

        #expect(ClosedCardDragMath.outcome(dy: 100, predicted: 140, sizing: .expandable, expanded: true) == .collapseToMedium)
        #expect(ClosedCardDragMath.outcome(dy: 100, predicted: 140, sizing: .expandable, expanded: false) == .dismiss)
        #expect(ClosedCardDragMath.outcome(dy: 100, predicted: 140, sizing: .fit, expanded: false) == .dismiss)
        #expect(ClosedCardDragMath.outcome(dy: 100, predicted: 140, sizing: .large, expanded: false) == .dismiss)
        #expect(ClosedCardDragMath.outcome(dy: -60, predicted: -130, sizing: .expandable, expanded: false) == .expandToLarge)
        #expect(ClosedCardDragMath.outcome(dy: -60, predicted: -130, sizing: .fit, expanded: false) == .snapBack)
        #expect(ClosedCardDragMath.outcome(dy: -60, predicted: -130, sizing: .large, expanded: false) == .snapBack)

        let rubber = ClosedCardDragMath.liveOffset(dy: -200, sizing: .expandable, expanded: false)
        #expect(rubber >= -18 && rubber < 0)
        #expect(ClosedCardDragMath.liveOffset(dy: -200, sizing: .expandable, expanded: true) == 0)
        #expect(ClosedCardDragMath.liveOffset(dy: -200, sizing: .fit, expanded: false) == 0)
        #expect(ClosedCardDragMath.liveOffset(dy: -200, sizing: .large, expanded: false) == 0)
    }

    @Test func calendarDayClosedCardContentFitsItsCap() throws {
        let model = DemoServices.model(.signedIn)
        let decoder = JSONDecoder()
        let baseCalendar = try decoder.decode(ProfileCalendar.self, from: Data(DemoProfileData.calendarOwner.utf8))
        let baseDay = try #require(baseCalendar.days.first { !$0.tickets.isEmpty })
        let baseTicket = try #require(baseDay.tickets.first)

        for count in [3, 8] {
            var day = baseDay
            day.tickets = (0..<count).map { index in
                var copy = baseTicket
                copy.seriesId = baseTicket.seriesId + index
                copy.episode = baseTicket.episode + index
                return copy
            }
            var calendar = baseCalendar
            calendar.days = [day] + Array(baseCalendar.days.dropFirst())

            let host = UIHostingController(
                rootView: ProfileCalendarDayContent(
                    calendar: calendar,
                    selectedDate: .constant(day.date),
                    showHeader: false,
                    asSheet: false,
                    maxScrollHeight: 480,
                    onNavigate: {}
                )
                .frame(width: 334)
                .environment(model)
                .environment(\.pose, .closed)
            )
            let measured = host.sizeThatFits(in: CGSize(width: 334, height: 600))
            #expect(measured.height >= 180, "Calendar Day content collapsed with \(count) tickets: \(measured.height)")
            #expect(measured.height <= 480.5, "Calendar Day content overflowed maxScrollHeight with \(count) tickets: \(measured.height)")
        }
    }
}

extension WindowSuites {
    @MainActor
    struct HistoricalBugWindowPropertyTests {
        // MARK: - Live UIWindow keyboard pin without double-offset

        @Test func searchOverlayPinsEightPointsAboveKeyboardAndCoversVerticalBarClosed() async throws {
            let pose = SnapshotWindow.closed
            let (image, bounds, keyboardTop) = try await renderSearchWindow(
                pose: pose,
                keyboard: true,
                trailingBarInset: 84,
                snapshotName: "search-closed-keyboard"
            )
            let expectedBottom = keyboardTop - Spacing.s8
            #expect(abs(bounds.maxY - expectedBottom) <= 2, "Search card bottom \(bounds.maxY) != \(expectedBottom)")
            #expect(bounds.minX <= 12, "Expected left edge near 8 pt in Closed keyboard pose, got \(bounds.minX)")
            #expect(bounds.maxX >= pose.size.width - 12, "Expected right edge near \(pose.size.width - 8) covering vertical bar, got \(bounds.maxX)")
            #expect(image.size.width == pose.size.width)
        }

        @Test func searchOverlayClearsVerticalBarAndPinsAboveBottomBezelWhenKeyboardDownClosed() async throws {
            let pose = SnapshotWindow.closed
            let (_, bounds, _) = try await renderSearchWindow(
                pose: pose,
                keyboard: false,
                trailingBarInset: 84,
                snapshotName: "search-closed-keyboard-down"
            )
            let expectedBottom = pose.size.height - Spacing.s8
            let expectedMaxX = pose.size.width - 84 - Spacing.s8
            #expect(abs(bounds.maxY - expectedBottom) <= 2, "Search card bottom \(bounds.maxY) != \(expectedBottom)")
            #expect(bounds.minX <= 12, "Expected left edge near 8 pt, got \(bounds.minX)")
            #expect(abs(bounds.maxX - expectedMaxX) <= 4, "Expected right edge near \(expectedMaxX) clearing vertical bar, got \(bounds.maxX)")
        }

        /// Open wide with the keyboard down: the test window is wider than
        /// the closed simulator's screen, so its keyboard isn't real there;
        /// the keyboard-up geometry is `SearchOverlayLayout`'s grid.
        @Test func searchOverlaySitsInRightPaneOpenWide() async throws {
            let pose = SnapshotWindow.wide
            let (_, bounds, _) = try await renderSearchWindow(
                pose: pose,
                keyboard: false,
                trailingBarInset: 84,
                snapshotName: "search-wide"
            )
            let expectedBottom = pose.size.height - Spacing.s8
            #expect(abs(bounds.maxY - expectedBottom) <= 2, "Wide search card bottom \(bounds.maxY) != \(expectedBottom)")
            #expect(bounds.minX >= 475, "Expected Open Wide card in right pane (>= 475), got \(bounds.minX)")
            #expect(bounds.maxX <= pose.size.width - 84, "Expected Open Wide card to clear trailing rail, got \(bounds.maxX)")
        }

        /// The card's foot 8 pt above the simulator's real keyboard with
        /// Recent and with results above the field (9 Dec: the card floated
        /// ~140 pt up with Recent, as SwiftUI's keyboard avoidance moved it on
        /// top of the overlay's own padding). Closed only: the simulator's
        /// screen is the closed pose's, so held tall and open wide test
        /// windows get no real keyboard; their geometry is
        /// `SearchOverlayLayout`'s grid and the `SearchKeyboardGapTests` UI
        /// test's.
        @Test func searchCardWithRecentOrResultsPinsEightPointsAboveTheKeyboard() async throws {
            for content in [SearchCardContent.recent, .results] {
                let (_, bounds, keyboardTop) = try await renderSearchWindow(
                    pose: SnapshotWindow.closed,
                    keyboard: true,
                    trailingBarInset: 84,
                    content: content,
                    snapshotName: "search-\(content)-closed-keyboard"
                )
                let expectedBottom = keyboardTop - Spacing.s8
                #expect(bounds.height > 120, "\(content): no body above the field (\(bounds.height) pt)")
                #expect(abs(bounds.maxY - expectedBottom) <= 2, "\(content): card bottom \(bounds.maxY) != \(expectedBottom)")
            }
        }

        enum SearchCardContent: CustomStringConvertible {
            case field, recent, results

            var description: String {
                switch self {
                case .field: "field"
                case .recent: "recent"
                case .results: "results"
                }
            }
        }

        /// Search over a window of `pose`; with `keyboard`, its field focused
        /// and the simulator's keyboard up, whose top (from the window's
        /// keyboard layout guide) comes back with the card's bounds.
        private func renderSearchWindow(
            pose: SnapshotWindow.Pose,
            keyboard: Bool,
            trailingBarInset: CGFloat,
            content: SearchCardContent = .field,
            snapshotName: String
        ) async throws -> (UIImage, CGRect, CGFloat) {
            let model = DemoServices.model(.signedOut)
            let search = try SearchState.fresh()
            switch content {
            case .field:
                break
            case .recent:
                search.session.recordRecent(id: 136_315, title: "The Bear", poster: "", year: "2022")
            case .results:
                search.session.query = "bear"
                search.session.submitImmediately(model: model)
            }
            if keyboard {
                try SimulatorKeyboard.allowFullHeight()
            }
            search.open(focus: keyboard)

            let root = ZStack {
                Color(.ground).ignoresSafeArea()
                SearchOverlay(
                    search: search,
                    // The Duo's closed and open-wide windows have no top
                    // inset: the clock tops the vertical bar. A top inset
                    // here would read as an upright iPhone, whose tab bar
                    // is at the foot (Pose.tabBarAtFoot).
                    insets: ShellTabInsets(trailing: trailingBarInset, top: 0, bottom: 34),
                    onOpen: { _ in }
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
            controller.additionalSafeAreaInsets = UIEdgeInsets(top: 0, left: 0, bottom: 0, right: trailingBarInset)
            controller.view.backgroundColor = UIColor(named: "Ground")

            let window = SnapshotWindow.window(in: scene)
            window.frame = CGRect(origin: .zero, size: pose.size)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            defer {
                search.close()
                window.endEditing(true)
                window.isHidden = true
            }

            let guide = UIView()
            guide.translatesAutoresizingMaskIntoConstraints = false
            guide.isUserInteractionEnabled = false
            controller.view.addSubview(guide)
            controller.view.keyboardLayoutGuide.usesBottomSafeArea = false
            NSLayoutConstraint.activate([
                guide.leadingAnchor.constraint(equalTo: controller.view.leadingAnchor),
                guide.widthAnchor.constraint(equalToConstant: 0),
                guide.heightAnchor.constraint(equalToConstant: 0),
                guide.topAnchor.constraint(equalTo: controller.view.keyboardLayoutGuide.topAnchor),
            ])

            window.layoutIfNeeded()
            try await Task.sleep(for: .milliseconds(150))
            if content == .results {
                await search.session.settle()
                #expect(search.session.results != nil, "no results for bear")
            }
            if keyboard {
                // A run's first keyboard can take a second or two to load.
                for _ in 0..<40 {
                    window.layoutIfNeeded()
                    if guide.frame.minY < pose.size.height - 120 { break }
                    try await Task.sleep(for: .milliseconds(100))
                }
                // The rise itself.
                await SnapshotWindow.frames(untilStill: { guide.frame.minY })
            } else {
                try await Task.sleep(for: .milliseconds(100))
            }

            window.layoutIfNeeded()
            let keyboardTop = guide.convert(guide.bounds, to: window).minY
            if keyboard {
                #expect(keyboardTop < pose.size.height - 120, "\(snapshotName): the keyboard never rose")
            }
            let image = SnapshotWindow.draw(window)
            SnapshotPNG.save(image, as: snapshotName)

            let bounds = try #require(SnapshotWindow.whiteCardBounds(in: image))
            return (image, bounds, keyboardTop)
        }

        // MARK: - 22bd084b1 + Component #2: Zero horizontal viewport overflow across Duo poses

        @Test(arguments: SnapshotWindow.all)
        func profileAndSignInScreensNeverOverflowViewportHorizontallyAcrossPoses(_ pose: SnapshotWindow.Pose) async throws {
            let signedOut = AppScenes.bundledFallback.signIn
            let scene = try #require(signedOut.scenes.first)
            let outWindow = try SnapshotWindow.show(
                SignedOutScreen(signIn: signedOut, scene: scene)
                    .environment(DemoServices.model(.signedOut)),
                in: pose
            )
            await SnapshotWindow.settle()
            assertNoHorizontalOverflow(in: outWindow, pose: pose, label: "SignedOutScreen")
            outWindow.isHidden = true

            let pages: [(String, [LibraryDestination])] = [
                ("alex", [.overview] + LibraryDestination.menu),
                ("nina", [.overview]),
                ("mara", [.overview, .favourites, .circle, .calendar, .history, .year]),
            ]
            for (username, destinations) in pages {
                for destination in destinations {
                    let label = "Profile.\(username).\(destination)"
                    let session = ProfileSession(username: username, region: "GB")
                    // Yours and a member's are the one Library.
                    let root = MemberLibrary(session: session, navigation: LibraryNavigation(selection: destination))
                        .environment(DemoServices.model(.signedIn))

                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    // The answer first: ghosts never overflowed.
                    let landed = await SnapshotWindow.frames(until: { Self.landed(destination, in: session) }, limit: 600)
                    #expect(landed, "\(label) in \(pose.name): no answer")
                    await SnapshotWindow.settle()
                    assertNoHorizontalOverflow(in: window, pose: pose, label: label)
                }
            }
        }

        private static func landed(_ destination: LibraryDestination, in session: ProfileSession) -> Bool {
            switch destination {
            case .overview: session.overview != nil
            case .calendar: session.calendar != nil
            case .history: session.history != nil
            case .circle: session.circle != nil
            case .year: session.stats != nil
            default: session.library?.shelf == destination.shelf
            }
        }

        private func assertNoHorizontalOverflow(in window: UIWindow, pose: SnapshotWindow.Pose, label: String) {
            let expectedMaxWidth = pose.size.width - pose.bar
            for scroll in window.descendants(UIScrollView.self) where scroll.bounds.width >= expectedMaxWidth - 10 {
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

        @Test func libraryTileSingleFactWithoutCodeAlignsLeadingNotTrailing() async throws {
            let json = #"""
            {
              "addedAt": 1733000000000,
              "airing": false,
              "code": null,
              "hasAired": true,
              "heart": false,
              "historySeason": 1,
              "id": 990101,
              "initial": "H",
              "line": null,
              "meta": [
                {
                  "bare": false,
                  "kind": "plain",
                  "narrowText": null,
                  "text": "8 to go"
                }
              ],
              "poster": "",
              "slug": "hijack",
              "snoozedUntil": null,
              "title": "Hijack",
              "undated": false,
              "visitorRelation": null
            }
            """#
            let tile = try JSONDecoder().decode(ProfileLibrary.Tile.self, from: Data(json.utf8))
            let tileWidth: CGFloat = 112
            let view = ProfileLibraryTile(
                tile: tile,
                isOwner: true,
                showHeart: true,
                isSelecting: false,
                isSelected: false,
                onToggleSelect: {},
                onOpenRemote: { _ in }
            )
            .frame(width: tileWidth, alignment: .topLeading)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color.black)
            .environment(DemoServices.model(.signedIn))

            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(150))

            let image = SnapshotWindow.draw(window)
            let pixels = try Pixels(image)

            // `ProfileLibraryTile` poster height at width 112 is 168 pt; split caption bands below y = 172 pt
            // into title (first band) and single-fact meta (second band).
            let scale = Int(image.scale)
            let maxTileX = Int(tileWidth) * scale
            let scanYStart = Int(172) * scale
            let scanYEnd = min(pixels.height - 1, Int(235) * scale)
            var bands: [[(x: Int, y: Int)]] = []
            var currentBand: [(x: Int, y: Int)] = []

            for y in scanYStart...scanYEnd {
                var rowPixels: [(x: Int, y: Int)] = []
                for x in 0..<maxTileX {
                    let (r, g, b) = pixels[x, y]
                    if max(r, g, b) >= 80 {
                        rowPixels.append((x, y))
                    }
                }
                if rowPixels.isEmpty {
                    if !currentBand.isEmpty {
                        bands.append(currentBand)
                        currentBand.removeAll(keepingCapacity: true)
                    }
                } else {
                    currentBand.append(contentsOf: rowPixels)
                }
            }
            if !currentBand.isEmpty {
                bands.append(currentBand)
            }

            let metaBand = try #require(bands.dropFirst().first, "Expected title band and single-fact meta band")
            let sumX = metaBand.reduce(0) { $0 + $1.x }
            let minLitX = metaBand.map(\.x).min() ?? maxTileX
            let maxLitX = metaBand.map(\.x).max() ?? 0
            let centroidFraction = CGFloat(sumX) / CGFloat(metaBand.count * maxTileX)
            let maxFraction = CGFloat(maxLitX) / CGFloat(maxTileX)
            #expect(minLitX < Int(16) * scale, "Expected meta text to start on leading edge, got minLitX=\(minLitX)")
            #expect(centroidFraction < 0.45, "Single-fact label should align leading, got centroid \(centroidFraction)")
            #expect(maxFraction < 0.65, "Single-fact label must not push to trailing edge, got max \(maxFraction)")
        }

        @Test func upNextCardGlassBarMatchesDarkWebFrostOverShadedBackdrop() async throws {
            let payload = """
            {
              "airedCount": 8,
              "airedPercent": 100,
              "backdrop": "",
              "backdropColor": "#c8ccd0",
              "code": "S02E08",
              "episode": 8,
              "episodeTitle": "Episode 8",
              "facts": [
                { "highlight": false, "icon": "clock", "kind": "runtime", "text": "59m", "wideOnly": false },
                { "highlight": false, "icon": "calendar", "kind": "next", "text": "Next season TBA", "wideOnly": false }
              ],
              "hasMoreAiredSeasons": false,
              "isLatest": false,
              "lastWatchedAt": 1733616000000,
              "lastWatchedCode": "S02E07",
              "logo": "",
              "nextAirDate": "",
              "nextSeasonTba": true,
              "poster": "",
              "runtime": 59,
              "season": 2,
              "seasonDone": 7,
              "seasonFinale": false,
              "seriesId": 1,
              "slug": "this-city-is-ours",
              "still": "",
              "title": "This City Is Ours",
              "totalCount": 8,
              "toWatch": 1,
              "watchedCount": 7
            }
            """
            let item = try JSONDecoder().decode(HomeMe.ContinueItem.self, from: Data(payload.utf8))
            let cardWidth: CGFloat = 400
            let cardHeight: CGFloat = 360
            let topOffset: CGFloat = 220

            let view = NavigationStack {
                UpNextCardView(item: item)
                    .frame(width: cardWidth, height: cardHeight)
                    .padding(.top, topOffset)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .background(Color.black)
                    .toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(DemoServices.model(.signedIn))

            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            // The bar's frost is baked off the main thread, then fades in.
            try await Task.sleep(for: .milliseconds(1500))

            let image = SnapshotWindow.draw(window)
            let pixels = try Pixels(image)

            let scale = Int(image.scale)
            func meanLuminance(yStartPt: Int, yEndPt: Int) -> Double {
                var sum = 0.0
                var count = 0
                for y in (yStartPt * scale)...(yEndPt * scale) {
                    for x in (270 * scale)...(340 * scale) {
                        let (r, g, b) = pixels[x, y]
                        sum += (0.2126 * Double(r) + 0.7152 * Double(g) + 0.0722 * Double(b)) / 255
                        count += 1
                    }
                }
                return sum / Double(max(1, count))
            }

            let yOffset = Int(topOffset)
            let barTopLuminance = meanLuminance(yStartPt: yOffset + 266, yEndPt: yOffset + 276)
            let barBotLuminance = meanLuminance(yStartPt: yOffset + 332, yEndPt: yOffset + 340)

            #expect(
                barTopLuminance > barBotLuminance + 0.04,
                "Expected blurred bar top (\(barTopLuminance)) to reflect brighter upper gradient than bottom (\(barBotLuminance))"
            )
            #expect(
                barBotLuminance < 0.28 && barTopLuminance < 0.50,
                "Expected smoky web BAR_GLASS luminance range (top=\(barTopLuminance), bot=\(barBotLuminance))"
            )
        }

        @Test func homePersonalLoadingGhostsNeverOverflowClosedDuoHorizontalWidth() async throws {
            let continueWatching = try #require(HomeMe.placeholderFull.continueWatching)
            let root = ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s24) {
                    ContinueWatchingGhost(data: continueWatching)
                    ThisWeekGhost(count: 3, head: .sample)
                }
            }
            .safeAreaInset(edge: .trailing, spacing: 0) {
                Color.clear
                    .frame(width: 84)
                    .allowsHitTesting(false)
            }
            .windowLayout()

            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(150))

            let scrollView = try #require(
                PageMotionProbe.largestScroll(in: window),
                "Could not locate ScrollView hosting Home loading ghosts"
            )
            #expect(
                scrollView.contentSize.width <= 382.5,
                "Home loading ghosts overflowed Closed Duo 382 pt column: contentSize.width=\(scrollView.contentSize.width)"
            )
        }

        /// What an `EdgeRow` holds: its own lazy stack of equal tiles, a wide
        /// first one (Premieres), tiles behind an `if` (a numbered row's), or
        /// content that lays itself out (Decade's).
        enum RowKind: CaseIterable { case equal, wideFirst, branching, arranged }

        /// A tile whose place can be read back.
        private struct TileMark: UIViewRepresentable {
            final class Mark: UIView {}
            func makeUIView(context _: Context) -> Mark { Mark() }
            func updateUIView(_: Mark, context _: Context) {}
        }

        /// From 10 to 24 Dec no row snapped: `scrollTargetLayout()` sat on an
        /// `if`/`else`, where SwiftUI ignores it without a word. A flick must
        /// also keep its reach and speed (owner, 9 Dec): the row gives way by
        /// less than a tile and never pages.
        @Test(arguments: SnapshotWindow.all, RowKind.allCases)
        func aRowLandsOnATileAsFarAsTheFlickGoes(_ pose: SnapshotWindow.Pose, _ kind: RowKind) async throws {
            let gap: CGFloat = 12
            let widths: [CGFloat] = (0..<30).map { kind == .wideFirst && $0 == 0 ? 360 : 140 }
            let tiles = ForEach(widths.indices, id: \.self) { index in
                if kind == .branching, index.isMultiple(of: 2) {
                    TileMark().frame(width: widths[index], height: 210).opacity(0.5)
                } else {
                    TileMark().frame(width: widths[index], height: 210)
                }
            }
            let root = EdgeRow(spacing: gap, arranged: kind == .arranged, pictures: .none) {
                if kind == .arranged {
                    HStack(spacing: gap) { tiles }
                } else {
                    tiles
                }
            }

            let window = try SnapshotWindow.show(root.windowLayout(), in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(150))

            let horizontal = window.descendants(UIScrollView.self).first { $0.contentSize.width > $0.bounds.width + 1 }
            let scroll = try #require(horizontal, "no horizontal scroll view in EdgeRow")
            #expect(scroll.decelerationRate == .normal, "decelerationRate: \(scroll.decelerationRate.rawValue)")
            #expect(!scroll.isPagingEnabled)

            // Read from the tiles drawn there: a lazy row only guesses where
            // its far tiles are until it gets to them (a hard flick's landing:
            // `RowLandingTests`).
            func tileEdges() -> [CGFloat] {
                scroll.descendants(TileMark.Mark.self).map { $0.convert($0.bounds, to: scroll).minX - scroll.contentOffset.x }
            }
            let margin = scroll.adjustedContentInset.left
            let delegate = try #require(scroll.delegate)
            let flicks: [(reach: CGFloat, velocity: CGFloat)] = [(900, 2.6), (430, 1.4), (100, 0), (60, 0)]
            for (reach, velocity) in flicks {
                scroll.contentOffset.x = -margin
                try await Task.sleep(for: .milliseconds(50))
                var target = CGPoint(x: reach - margin, y: 0)
                delegate.scrollViewWillBeginDragging?(scroll)
                delegate.scrollViewWillEndDragging?(scroll, withVelocity: CGPoint(x: velocity, y: 0), targetContentOffset: &target)
                scroll.contentOffset.x = target.x
                try await Task.sleep(for: .milliseconds(50))
                let off = tileEdges().map { $0 - margin }.min { abs($0) < abs($1) } ?? .infinity
                #expect(abs(off) < 1, "a flick to \(reach) stops \(off) off a tile")
                #expect(abs(target.x + margin - reach) < 360 + gap, "a flick to \(reach) is held at \(target.x + margin)")
            }
        }
    }
}
