import CoreFoundation
import Foundation
import Testing
@testable import tvseries

/// Structural guardrails preventing recurring visual/icon/sizing regressions
/// across tabs, modals, and floating chrome.
@MainActor
struct DesignSystemGuardrailTests {
    @Test func contentHeightDetentsGoThroughFittedSheet() throws {
        var sheets: [String] = []
        try forEachSource { name, source in
            // Count each use of the synopsis wrapper as a presentation.
            let fitted = source.matches(of: /\.fittedSheet\b/).count
            if name == "Series/SynopsisSheet.swift" {
                #expect(fitted == 1)
            } else {
                sheets += Array(repeating: name, count: fitted)
            }
            sheets += Array(repeating: name, count: source.matches(of: /\bSynopsisSheet\s*\(/).count)
            // The profile's fixed 410 pt stop is independent of its content.
            if name != "Kit/FittedSheet.swift", name != "Profile/Shell/ProfileOverlayHost.swift" {
                #expect(!source.contains(/\.presentationDetents\([^)]*\.height\(/), "\(name) should use fittedSheet")
            }
        }
        #expect(sheets.sorted() == WindowSuites.FittedSheetTests.Presentation.allCases.map(\.rawValue).sorted())
    }

    @Test func platformSignInUsesTheSharedPresenter() throws {
        try forEachSource { name, source in
            if name != "SignIn/BrowserSheet.swift" {
                #expect(!source.contains(/ASWebAuthenticationSession\s*\(/), "\(name) should use BrowserSheet")
            }
            if name != "SignIn/AuthorizationSheet.swift" {
                #expect(!source.contains(/ASAuthorizationController\s*\(/), "\(name) should use AuthorizationSheet")
            }
            #expect(!source.contains(/\\\.webAuthenticationSession\b/), "\(name) ties sign-in to a view")
        }
    }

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
            "Discover/HubSectionHead.swift": 1, // a section's "All" row
            "Kit/TryAgainButton.swift": 1,
            "Search/SearchOverlay.swift": 1,
            "Profile/Calendar/ProfileCalendarDayContent.swift": 1,
            "Profile/History/ProfileHistoryJumpList.swift": 2,
            "Profile/Circle/ProfileCirclePersonRow.swift": 1,
            "Profile/Overview/ProfileFavouritesSection.swift": 1,
            "Profile/Overview/ProfilePickOneSection.swift": 2,
            "Profile/Library/ProfileLibraryFindField.swift": 1, // the find field's search glyph
            "SignIn/OtherWaysLine.swift": 1,
            "Welcome/FinishSettingUpRow.swift": 1, // its capsule's arrow
            "Welcome/WelcomeCardPickerPage.swift": 1, // Back
            // Pills, chips and badges.
            "Home/RankPill.swift": 1,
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
            // Connected apps: the review group's turning chevron.
            "Settings/ConnectedApps/Review/ReviewItemView.swift": 1,
            // A pass capsule's glyph and words (Show, Copy, New URL)
            "Passes/PassCapsule.swift": 1,
            // How it works' row: its lock and words, then the trailing
            // chevron of a row that pushes a page
            "Passes/ConnectionRows.swift": 1,
        ]
        var found: [String: Int] = [:]
        try forEachSource { name, source in
            let lines = source.components(separatedBy: "\n")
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
        for name in Set(found.keys).union(allowed.keys).sorted() {
            // Equal, not at most: an exception whose row has gone would let a new one in.
            #expect(found[name] ?? 0 == allowed[name] ?? 0, "\(name): icon + words rows outside IconLine, and those allowed here")
        }
    }

    private func forEachSource(_ check: (String, String) -> Void) throws {
        let app = URL(filePath: #filePath)
            .deletingLastPathComponent() // AppTests
            .deletingLastPathComponent() // ios
            .appending(path: "App")
        let files = try #require(FileManager.default.enumerator(at: app, includingPropertiesForKeys: nil))
        for case let url as URL in files where url.pathExtension == "swift" {
            // Both resolved: the enumerator may hand back /private/tmp for a checkout under /tmp
            let name = url.resolvingSymlinksInPath().path()
                .replacingOccurrences(of: app.resolvingSymlinksInPath().path(), with: "")
                .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            check(name, try String(contentsOf: url, encoding: .utf8))
        }
    }
}

