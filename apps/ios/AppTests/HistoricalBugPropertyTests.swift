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

        var state: UInt64 = 0x5EED_CAFE_BABE_1234
        func nextInt(_ upper: Int) -> Int {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return Int((state >> 32) % UInt64(upper))
        }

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
            (.wide, 887, 56),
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

    // MARK: - bdddd53ab & 8b1c038bd: Day zero's Get started copy

    @Test func demoDayZeroNeverOffersCsvOrTrakt() throws {
        let dayZero = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewDayZero.utf8))
        let steps = try #require(dayZero.owner?.getStarted?.steps.filter { $0.kind != .history })
        #expect(steps.count == 2)
        for step in steps {
            let haystack = "\(step.title) \(step.body)"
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
        #expect(ProfileLibraryView.columnCount(for: .closed) == 3)
        #expect(ProfileLibraryView.columnCount(for: .tall) == 4)
        #expect(ProfileLibraryView.columnCount(for: .wide) == 4)
    }

    @Test func calendarClosedDotMarksDeduplicatePerShowAndRespectOrder() throws {
        let json = #"""
        {
          "allHeld": false,
          "date": "2026-12-04",
          "daysToGo": -4,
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

    /// The splash's beat and ceiling (DESIGN.md, Cold launch & splash): the
    /// washes bloom part-way inside them and the fade carries them out.
    @Test func splashHoldsItsBeatAndItsCeiling() {
        #expect(LaunchSplashOverlay.minBeat == .milliseconds(660))
        #expect(LaunchSplashOverlay.ceiling == .milliseconds(920))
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
                rootView: ThisWeekGhost(count: 2)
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
                rootView: ThisWeekGhost(count: count)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(width: width)
                    .environment(\.pose, .closed)
            )
            let loadedHost = UIHostingController(
                rootView: ThisWeekSection(items: Array(week.prefix(count)))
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
                    onNavigate: {},
                    onDismiss: {}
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

        /// The card's foot 8 pt above the keyboard in every pose with Recent
        /// and with results above the field (9 Dec: the card floated ~140 pt
        /// up with Recent). Keyboard heights: closed as the Duo simulator
        /// logged it, held tall measured on the owner's Duo screenshot, wide
        /// the harness's own. The keyboard here is a stand-in inset, so this
        /// pins the poses' geometry; the real keyboard's avoidance is pinned
        /// by `SearchWindowHostTests` and the `SearchKeyboardGapTests` UI test.
        @Test func searchCardWithRecentOrResultsPinsEightPointsAboveKeyboardInEveryPose() async throws {
            let poses: [(SnapshotWindow.Pose, keyboard: CGFloat, bar: CGFloat)] = [
                (SnapshotWindow.closed, 304, 84),
                (SnapshotWindow.tall, 366, 0),
                (SnapshotWindow.wide, 288, 84),
            ]
            for (pose, keyboard, bar) in poses {
                for content in [SearchCardContent.recent, .results] {
                    let (_, bounds) = try await renderSearchWindow(
                        pose: pose,
                        keyboardHeight: keyboard,
                        trailingBarInset: bar,
                        content: content,
                        snapshotName: "search-\(content)-\(pose.name)-keyboard.png"
                    )
                    let expectedBottom = pose.size.height - keyboard - Spacing.s8
                    #expect(bounds.height > 120, "\(content) \(pose.name): no body above the field (\(bounds.height) pt)")
                    #expect(abs(bounds.maxY - expectedBottom) <= 2, "\(content) \(pose.name): card bottom \(bounds.maxY) != \(expectedBottom)")
                }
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

        private func renderSearchWindow(
            pose: SnapshotWindow.Pose,
            keyboardHeight: CGFloat,
            trailingBarInset: CGFloat,
            content: SearchCardContent = .field,
            snapshotName: String
        ) async throws -> (UIImage, CGRect) {
            let model = DemoServices.model(.signedOut)
            let search = SearchState(defaults: try #require(UserDefaults(suiteName: "search-window-\(UUID().uuidString)")))
            switch content {
            case .field:
                break
            case .recent:
                search.session.recordRecent(id: 136_315, title: "The Bear", poster: "", year: "2022")
            case .results:
                search.query = "bear"
                search.submitImmediately(model: model)
            }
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
            if content == .results {
                await search.session.settle()
                #expect(search.results != nil, "no results for bear")
            }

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
                onToggleWatchlist: { _ in },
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
            let cg = try #require(image.cgImage)
            let bytesPerRow = cg.width * 4
            var rgba = [UInt8](repeating: 0, count: cg.height * bytesPerRow)
            let ctx = try #require(
                CGContext(
                    data: &rgba,
                    width: cg.width,
                    height: cg.height,
                    bitsPerComponent: 8,
                    bytesPerRow: bytesPerRow,
                    space: CGColorSpaceCreateDeviceRGB(),
                    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
                )
            )
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: cg.width, height: cg.height))

            // `ProfileLibraryTile` poster height at width 112 is 168 pt; split caption bands below y = 172 pt
            // into title (first band) and single-fact meta (second band).
            let scale = Int(image.scale)
            let maxTileX = Int(tileWidth) * scale
            let scanYStart = Int(172) * scale
            let scanYEnd = min(cg.height - 1, Int(235) * scale)
            var bands: [[(x: Int, y: Int)]] = []
            var currentBand: [(x: Int, y: Int)] = []

            for y in scanYStart...scanYEnd {
                var rowPixels: [(x: Int, y: Int)] = []
                for x in 0..<maxTileX {
                    let offset = y * bytesPerRow + x * 4
                    if rgba[offset] >= 80 || rgba[offset + 1] >= 80 || rgba[offset + 2] >= 80 {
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

        @Test func closedDuoTabContentAndWindowLayoutStayFixedWhenKeyboardHidesBar() async throws {
            let pose = SnapshotWindow.closed
            let normalMetrics = try await measureFrozenBarAndKeyboardMetrics(
                pose: pose,
                simulatedBarInset: 84,
                freezeActive: false,
                trailingBarInset: 84
            )
            let keyboardHiddenBarMetrics = try await measureFrozenBarAndKeyboardMetrics(
                pose: pose,
                simulatedBarInset: 0,
                freezeActive: true,
                trailingBarInset: 84
            )

            #expect(abs(normalMetrics.safeContentWidth - 382) <= 0.5, "Baseline safe width \(normalMetrics.safeContentWidth) != 382")
            #expect(
                abs(keyboardHiddenBarMetrics.safeContentWidth - normalMetrics.safeContentWidth) <= 0.5,
                "Safe content width jumped from \(normalMetrics.safeContentWidth) to \(keyboardHiddenBarMetrics.safeContentWidth)"
            )
            #expect(
                abs(normalMetrics.fullBleedWidth - pose.size.width) <= 0.5,
                "Baseline full-bleed width \(normalMetrics.fullBleedWidth) != \(pose.size.width)"
            )
            #expect(
                abs(keyboardHiddenBarMetrics.fullBleedWidth - pose.size.width) <= 0.5,
                "Full-bleed width \(keyboardHiddenBarMetrics.fullBleedWidth) != \(pose.size.width)"
            )
            #expect(
                abs(keyboardHiddenBarMetrics.safeTrailingInset - 84) <= 0.5,
                "Frozen safe trailing inset dropped to \(keyboardHiddenBarMetrics.safeTrailingInset)"
            )
            #expect(
                abs(keyboardHiddenBarMetrics.safeContentHeight - normalMetrics.safeContentHeight) <= 0.5,
                "Content height changed from \(normalMetrics.safeContentHeight) to \(keyboardHiddenBarMetrics.safeContentHeight)"
            )
        }

        private struct FrozenBarMetrics {
            var safeContentWidth: CGFloat = 0
            var safeTrailingInset: CGFloat = 0
            var fullBleedWidth: CGFloat = 0
            var safeContentHeight: CGFloat = 0
        }

        private func measureFrozenBarAndKeyboardMetrics(
            pose: SnapshotWindow.Pose,
            simulatedBarInset: CGFloat,
            freezeActive: Bool,
            trailingBarInset: CGFloat
        ) async throws -> FrozenBarMetrics {
            guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else {
                throw SnapshotWindow.SnapshotError.noScene
            }

            var metrics = FrozenBarMetrics()
            let probe = VStack(spacing: 0) {
                Color.clear
                    .frame(height: 20)
                    .onGeometryChange(for: CGFloat.self) { $0.size.width } action: {
                        metrics.safeContentWidth = $0
                    }
                Color.clear
                    .frame(height: 20)
                    .onGeometryChange(for: CGFloat.self) { $0.size.width } action: {
                        metrics.fullBleedWidth = $0
                    }
                    .ignoresSafeArea(.container, edges: .horizontal)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.trailing } action: {
                metrics.safeTrailingInset = $0
            }
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: {
                metrics.safeContentHeight = $0
            }
            .modifier(
                FrozenHorizontalBarSafeArea(
                    active: freezeActive,
                    leading: 0,
                    trailing: trailingBarInset
                )
            )
            .safeAreaInset(edge: .trailing, spacing: 0) {
                Color.clear
                    .frame(width: simulatedBarInset)
                    .allowsHitTesting(false)
            }
            .windowLayout()

            let controller = UIHostingController(rootView: probe)
            controller.safeAreaRegions = []

            let window = UIWindow(windowScene: scene)
            window.frame = CGRect(origin: .zero, size: pose.size)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            defer { window.isHidden = true }

            window.layoutIfNeeded()
            try await Task.sleep(for: .milliseconds(100))
            return metrics
        }

        private struct ScrollViewSnapshot {
            let windowFrame: CGRect
            let boundsSize: CGSize
            let adjustedContentInset: UIEdgeInsets
            let contentOffset: CGPoint
            let safeAreaInsets: UIEdgeInsets

            var summary: String {
                "frame=\(windowFrame) bounds=\(boundsSize) inset=\(adjustedContentInset) offset=\(contentOffset) safe=\(safeAreaInsets)"
            }
        }

        @Test func liveShellViewBackgroundScrollViewNeverJumpsWhenSearchOpensClosedDuo() async throws {
            guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else {
                throw SnapshotWindow.SnapshotError.noScene
            }

            let scenarios: [(String, AppTab, YouSection, Bool, Bool)] = [
                ("Home", AppTab.home, YouSection.overview, true, false),
                ("Home-scrolled", AppTab.home, YouSection.overview, true, true),
                ("Calendar", AppTab.you, YouSection.calendar, true, false),
                ("Calendar-scrolled", AppTab.you, YouSection.calendar, true, true),
                ("Discover", AppTab.discover, YouSection.overview, true, false),
                ("You-placeholder", AppTab.you, YouSection.calendar, false, false),
            ]

            for (label, tab, section, refreshMe, scrollDown) in scenarios {
                let model = DemoServices.model(.signedIn)
                if refreshMe {
                    await model.refresh()
                }
                let search = SearchState()
                let root = ShellView(initialTab: tab, initialYouSection: section, search: search)
                    .environment(model)
                    .windowLayout()
                    .tint(.white)

                let controller = UIHostingController(rootView: root)
                let window = UIWindow(windowScene: scene)
                window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
                window.rootViewController = controller
                window.makeKeyAndVisible()
                defer {
                    search.close()
                    window.isHidden = true
                }

                window.layoutIfNeeded()
                try await Task.sleep(for: .milliseconds(350))

                let pageScrollView = try #require(
                    findBackgroundScrollView(in: window),
                    "Could not locate primary background UIScrollView for \(label)"
                )
                if scrollDown {
                    let maxY = max(0, pageScrollView.contentSize.height - pageScrollView.bounds.height)
                    let targetY = min(260, maxY)
                    if targetY > 1 {
                        pageScrollView.setContentOffset(CGPoint(x: 0, y: targetY), animated: false)
                        window.layoutIfNeeded()
                        try await Task.sleep(for: .milliseconds(100))
                    }
                }
                let baseline = snapshotScrollView(pageScrollView, in: window)

                final class KeyboardFlag: @unchecked Sendable {
                    var value = false
                }
                let keyboardShown = KeyboardFlag()
                let showObserver = NotificationCenter.default.addObserver(
                    forName: UIResponder.keyboardWillShowNotification,
                    object: nil,
                    queue: .main
                ) { _ in
                    keyboardShown.value = true
                }
                defer { NotificationCenter.default.removeObserver(showObserver) }

                search.open(focus: true)
                for _ in 0..<30 where !keyboardShown.value {
                    try await Task.sleep(for: .milliseconds(50))
                }
                #expect(keyboardShown.value, "[\(label)] Expected simulator keyboard to appear when opening Search")

                for delay in [60, 120, 180] {
                    try await Task.sleep(for: .milliseconds(delay))
                    window.layoutIfNeeded()
                    let sample = snapshotScrollView(pageScrollView, in: window)
                    assertScrollViewUnchanged(label: "\(label)-open-\(delay)ms", baseline: baseline, sample: sample)
                }

                search.close()
                for delay in [60, 120, 270] {
                    try await Task.sleep(for: .milliseconds(delay))
                    window.layoutIfNeeded()
                    let sample = snapshotScrollView(pageScrollView, in: window)
                    assertScrollViewUnchanged(label: "\(label)-close-\(delay)ms", baseline: baseline, sample: sample)
                }
            }
        }

        private func findBackgroundScrollView(in window: UIWindow) -> UIScrollView? {
            var matches: [UIScrollView] = []
            func collect(_ view: UIView) {
                if let sv = view as? UIScrollView, sv.bounds.height > 300 {
                    matches.append(sv)
                }
                for child in view.subviews {
                    collect(child)
                }
            }
            collect(window)
            return matches.max {
                ($0.bounds.height, $0.contentSize.height) < ($1.bounds.height, $1.contentSize.height)
            }
        }

        private func snapshotScrollView(_ scrollView: UIScrollView, in window: UIWindow) -> ScrollViewSnapshot {
            ScrollViewSnapshot(
                windowFrame: scrollView.convert(scrollView.bounds, to: window),
                boundsSize: scrollView.bounds.size,
                adjustedContentInset: scrollView.adjustedContentInset,
                contentOffset: scrollView.contentOffset,
                safeAreaInsets: scrollView.safeAreaInsets
            )
        }

        private func assertScrollViewUnchanged(
            label: String,
            baseline: ScrollViewSnapshot,
            sample: ScrollViewSnapshot
        ) {
            #expect(
                abs(sample.windowFrame.minY - baseline.windowFrame.minY) <= 1.0,
                "[\(label)] windowFrame.minY jumped: baseline=(\(baseline.summary)) sample=(\(sample.summary))"
            )
            #expect(
                abs(sample.windowFrame.height - baseline.windowFrame.height) <= 1.0,
                "[\(label)] windowFrame.height jumped: baseline=(\(baseline.summary)) sample=(\(sample.summary))"
            )
            #expect(
                abs(sample.windowFrame.width - baseline.windowFrame.width) <= 1.0,
                "[\(label)] windowFrame.width jumped: baseline=(\(baseline.summary)) sample=(\(sample.summary))"
            )
            #expect(
                abs(sample.contentOffset.y - baseline.contentOffset.y) <= 1.0,
                "[\(label)] contentOffset.y jumped: baseline=(\(baseline.summary)) sample=(\(sample.summary))"
            )
            #expect(
                abs(sample.adjustedContentInset.top - baseline.adjustedContentInset.top) <= 1.0,
                "[\(label)] adjustedContentInset.top jumped: baseline=(\(baseline.summary)) sample=(\(sample.summary))"
            )
            #expect(
                abs(sample.adjustedContentInset.bottom - baseline.adjustedContentInset.bottom) <= 1.0,
                "[\(label)] adjustedContentInset.bottom jumped: baseline=(\(baseline.summary)) sample=(\(sample.summary))"
            )
            #expect(
                abs(sample.safeAreaInsets.right - baseline.safeAreaInsets.right) <= 1.0,
                "[\(label)] safeAreaInsets.right jumped: baseline=(\(baseline.summary)) sample=(\(sample.summary))"
            )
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
            let cg = try #require(image.cgImage)
            let bytesPerRow = cg.width * 4
            var rgba = [UInt8](repeating: 0, count: cg.height * bytesPerRow)
            let ctx = try #require(
                CGContext(
                    data: &rgba,
                    width: cg.width,
                    height: cg.height,
                    bitsPerComponent: 8,
                    bytesPerRow: bytesPerRow,
                    space: CGColorSpaceCreateDeviceRGB(),
                    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
                )
            )
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: cg.width, height: cg.height))

            let scale = Int(image.scale)
            func meanLuminance(yStartPt: Int, yEndPt: Int) -> Double {
                var sum = 0.0
                var count = 0
                for y in (yStartPt * scale)...(yEndPt * scale) {
                    for x in (270 * scale)...(340 * scale) {
                        let offset = y * bytesPerRow + x * 4
                        let r = Double(rgba[offset]) / 255.0
                        let g = Double(rgba[offset + 1]) / 255.0
                        let b = Double(rgba[offset + 2]) / 255.0
                        sum += (0.2126 * r + 0.7152 * g + 0.0722 * b)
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
                    ThisWeekGhost(count: 3)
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
                findBackgroundScrollView(in: window),
                "Could not locate ScrollView hosting Home loading ghosts"
            )
            #expect(
                scrollView.contentSize.width <= 382.5,
                "Home loading ghosts overflowed Closed Duo 382 pt column: contentSize.width=\(scrollView.contentSize.width)"
            )
        }

        @Test func edgeRowUsesNormalNativeHorizontalDecelerationRate() async throws {
            let root = EdgeRow {
                ForEach(0..<12, id: \.self) { _ in
                    Color.white.frame(width: 140, height: 210)
                }
            }
            .windowLayout()

            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(150))

            func findHorizontalScrollView(in view: UIView) -> UIScrollView? {
                if let sv = view as? UIScrollView, sv.contentSize.width > sv.bounds.width + 1 {
                    return sv
                }
                for child in view.subviews {
                    if let match = findHorizontalScrollView(in: child) {
                        return match
                    }
                }
                return nil
            }

            let scrollView = try #require(
                findHorizontalScrollView(in: window),
                "Could not locate horizontal UIScrollView in EdgeRow"
            )
            #expect(scrollView.decelerationRate == .normal, "decelerationRate: \(scrollView.decelerationRate.rawValue)")
            #expect(!scrollView.isPagingEnabled)
        }
    }
}
