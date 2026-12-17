import CoreFoundation
import Foundation
import Testing
@testable import tvseries

/// Structural guardrails preventing recurring visual/icon/sizing regressions
/// across tabs, modals, and floating chrome.
@MainActor
struct DesignSystemGuardrailTests {
    @Test func everyTabUsesA22ptOutlineGlyph() {
        for tab in AppTab.allCases {
            let asset = tab.glyph.assetName(bold: false)
            #expect(asset.hasSuffix(".22"), "Tab \(tab) must use a 22 pt Glyph asset, got \(asset)")
        }
        #expect(AppTab.search.glyph == .search22)
        #expect(AppTab.discover.glyph == .layoutGrid22)
        #expect(AppTab.library.glyph == .library22)
    }

    @Test func sheetCloseAndMoreCircleSizesMatchSpec() {
        #expect(SheetClose.diameter == 44)
        #expect(SheetClose.iconPointSize == 16)
        #expect(MoreCircleButton.defaultDiameter == 40)
        // Poster tiles only; rows and cards take the default (LB17).
        #expect(MoreCircleButton.compactDiameter == 32)
    }

    /// Every "icon + words" line goes through `IconLine` (owner, 12 Dec: the
    /// rows were wonky). An `HStack` that opens with a `GlyphIcon` and then
    /// `Text` is a hand-rolled one, except the places below: controls and
    /// badges that hug their label, and marks that aren't a line's icon.
    @Test func iconAndWordsLinesUseIconLine() throws {
        let allowed: [String: Int] = [
            // Buttons, links and fields that hug their label.
            "Series/EpisodeWall.swift": 1,
            "Series/SeasonPanel.swift": 1,
            "Series/WatchHistory/HistoryScopeLabels.swift": 1,
            "Settings/RegionCard.swift": 1,
            "Home/Personal/ContinueSyncNote.swift": 1,
            "Discover/EssentialsCard.swift": 1,
            "Discover/WherePair.swift": 1,
            "Kit/CapsuleLabel.swift": 1,
            "Kit/TryAgainButton.swift": 1,
            "Search/SearchOverlay.swift": 1,
            "Profile/Calendar/ProfileCalendarDayContent.swift": 1,
            "Profile/History/ProfileHistoryJumpList.swift": 2,
            "Profile/Circle/ProfileCirclePersonRow.swift": 1,
            "Profile/Overview/ProfileFavouritesSection.swift": 1,
            "Profile/Overview/ProfilePickOneSection.swift": 2,
            "Profile/Library/ProfileLibraryFindField.swift": 1, // the find field's search glyph
            "SignIn/OtherWaysLine.swift": 1,
            "Welcome/Cover/WelcomeBottomBar.swift": 1, // finish without connecting
            "Welcome/FinishSettingUpRow.swift": 1, // its capsule's arrow
            "Welcome/WelcomeCardPickerPage.swift": 1, // Back
            // Pills, chips and badges.
            "Home/RankPill.swift": 1,
            "Home/Toy/PlaceDetail.swift": 1,
            "Kit/UpNextCardView.swift": 2,
            "Profile/Blocks/NewToYouTag.swift": 1,
            "Profile/Blocks/RelationPill.swift": 1,
            "Profile/History/ProfileHistoryRowCard.swift": 1,
            "Profile/Overview/ProfileOwnerUpNextSection.swift": 1,
            "Profile/Overview/ProfileRecentlyWatchedSection.swift": 1,
            "Profile/Stats/ProfileStatsFirstAndLastSection.swift": 1,
            "Welcome/WelcomePosterTile.swift": 1, // a series' premiere on its poster
            "Welcome/Cover/WelcomeOfflineBanner.swift": 1, // a glass capsule
            // Not a line's icon: the circle's mark beside faces and its
            // trailing chevron, the crumb's chevron, a face, the filter
            // menu's own 20 pt slot, the Gantt's direction arrows.
            "Series/CircleRow.swift": 2,
            "Landing/LandingHeroView.swift": 1,
            "Search/SearchResultsBody.swift": 1,
            "Library/Filter/LibraryFilterRow.swift": 1,
            "Profile/Stats/ProfileStatsShowsGanttSection.swift": 1,
            // The failed services card's × beside its line and Try again.
            "Welcome/WelcomeServicesFailedCard.swift": 1,
            // Connected apps: a mark's row (the eye's column, then the series,
            // its episode pill and the time) and the review group's turning
            // chevron.
            "Passes/PassMarks.swift": 1,
            "Settings/ConnectedApps/Review/ConnectionReviewSection.swift": 1,
            // A pass capsule's glyph and words (Show, Copy, New URL)
            "Passes/PassCapsule.swift": 1,
            // How it works' row: its lock and words, then the trailing
            // chevron of a row that pushes a page
            "Passes/ConnectionRows.swift": 1,
            // How far back's row on a pass page: its words, then the
            // chevron that folds the month open
            "Passes/PassScopeRow.swift": 1,
        ]
        let app = URL(filePath: #filePath)
            .deletingLastPathComponent() // AppTests
            .deletingLastPathComponent() // ios
            .appending(path: "App")
        let files = try #require(FileManager.default.enumerator(at: app, includingPropertiesForKeys: nil))
        var found: [String: Int] = [:]
        for case let url as URL in files where url.pathExtension == "swift" {
            let lines = try String(contentsOf: url, encoding: .utf8).components(separatedBy: "\n")
            // Both resolved: the enumerator may hand back /private/tmp for a checkout under /tmp
            let name = url.resolvingSymlinksInPath().path()
                .replacingOccurrences(of: app.resolvingSymlinksInPath().path(), with: "")
                .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            for (index, line) in lines.enumerated() where line.contains("HStack(") {
                // A `GlyphIcon` in the stack's first lines, then words.
                for at in (index + 1)..<min(lines.count, index + 5) {
                    if lines[at].contains("HStack(") { break }
                    guard lines[at].contains("GlyphIcon(") else { continue }
                    if lines[(at + 1)..<min(lines.count, at + 9)].contains(where: { $0.contains("Text(") }) {
                        found[name, default: 0] += 1
                    }
                    break
                }
            }
        }
        for (name, count) in found.sorted(by: { $0.key < $1.key }) {
            #expect(count <= allowed[name] ?? 0, "\(name): \(count) icon + words rows outside IconLine")
        }
    }
}

