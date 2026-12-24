import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The Favourites accordion's two forms as numbers: the web's desktop row
/// where the accordion gets 768 pt or more, stacked strips below it.
@MainActor
struct FavouritesFormTests {
    @Test func theRowTakesTheWidthTheAccordionGets() {
        // Open wide across the whole window (821 pt of page) and beside the sidebar (390).
        #expect(SliceAccordionForm.isRow(width: 821, windowWide: true, sidebarBeside: true))
        #expect(!SliceAccordionForm.isRow(width: 390, windowWide: true, sidebarBeside: false))
        #expect(!SliceAccordionForm.isRow(width: 767, windowWide: true, sidebarBeside: false))
        #expect(SliceAccordionForm.isRow(width: 768, windowWide: false, sidebarBeside: false))
    }

    @Test func beforeItsWidthTheWindowAndSidebarDecide() {
        #expect(SliceAccordionForm.isRow(width: nil, windowWide: true, sidebarBeside: false))
        #expect(!SliceAccordionForm.isRow(width: nil, windowWide: true, sidebarBeside: true))
        #expect(!SliceAccordionForm.isRow(width: nil, windowWide: false, sidebarBeside: false))
    }

    /// The web's `flex: 1 1 0` with the open slice growing 7, 8 apart.
    @Test func theOpenSliceTakesSevenShares() {
        let widths = SliceRowLayout.widths(total: 821, count: 5, open: 2)
        #expect(widths.count == 5)
        let total: CGFloat = widths.reduce(0, +) + 4 * Spacing.s8
        #expect(abs(total - 821) < 0.001)
        #expect(abs(widths[2] - widths[0] * 7) < 0.001)
        #expect(SliceRowLayout.widths(total: 400, count: 1, open: 0) == [400])
    }
}

extension WindowSuites {
    /// The web's one `SliceAccordion`, in its two places: a profile's
    /// Favourites and Stats' Finished in the year. Across the whole window
    /// open wide the slices sit side by side, the open one widest; in a
    /// column of less than 768 (the Library's detail: 390) they stack.
    @MainActor
    struct SliceAccordionLayoutTests {
        enum Accordion: String, CaseIterable {
            case favourites, finished
        }

        /// The demo owner's favourites, and the series their demo year
        /// finished: three each.
        private static let demoCount = 3

        @Test(arguments: Accordion.allCases)
        func acrossTheWholeWindowTheSlicesSitSideBySide(_ accordion: Accordion) async throws {
            let slices = try await draw(accordion, column: nil, name: "wide-row").slices
            try #require(slices.count == Self.demoCount)
            for (index, frame) in slices.enumerated() {
                #expect(abs(frame.height - SliceRowLayout.height) < 1, "slice \(index) is \(frame.height) high")
                #expect(abs(frame.minY - slices[0].minY) < 1, "slice \(index) isn't in the row")
                if index > 0 { #expect(frame.minX > slices[index - 1].maxX, "slice \(index) overlaps") }
            }
            #expect(slices[0].width > slices[1].width * 6, "the open slice leads")
        }

        @Test(arguments: Accordion.allCases)
        func inANarrowColumnTheSlicesStack(_ accordion: Accordion) async throws {
            let slices = try await draw(accordion, column: 390, name: "wide-column").slices
            try #require(slices.count == Self.demoCount)
            #expect(abs(slices[0].height - 300) < 1)
            for (index, frame) in slices.enumerated() where index > 0 {
                #expect(abs(frame.height - 56) < 1)
                #expect(abs(frame.minX - slices[0].minX) < 1)
                #expect(frame.minY > slices[index - 1].maxY, "slice \(index) isn't under the one before")
            }
        }

        /// One slice is always open: with a later one open, an answer with
        /// fewer series (a suggestion that became the first favourite) opens
        /// its last.
        @Test(arguments: [nil, 390] as [CGFloat?])
        func fewerSlicesStillHaveOneOpen(_ column: CGFloat?) async throws {
            AccessibilityTree.enable()
            let overview = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
            let shown = Shown(try #require(overview.favourites))
            let root = NavigationStack {
                ScrollView {
                    ShrinkingFavourites(shown: shown)
                        .frame(width: column)
                        .environment(\.librarySidebarBeside, column != nil)
                        .padding(.horizontal, Spacing.page)
                }
            }
            .environment(DemoServices.model(.signedIn))
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(30)
            let last = try #require(AccessibilityTree.element(labelled: "Show \(shown.favourites.items[2].title)", in: window))
            #expect(last.accessibilityActivate())
            await SnapshotWindow.frames(40)

            SnapshotFrames.frames = [:]
            shown.favourites.items = Array(shown.favourites.items.prefix(1))
            await SnapshotWindow.frames(40)
            let slice = try #require(SnapshotFrames.frames["favourites-slice-0"])
            if let column {
                #expect(abs(slice.height - 300) < 1, "stacked, the only slice is closed: \(slice)")
                #expect(slice.width <= column)
            } else {
                #expect(slice.width > 600, "in the row, the only slice is closed: \(slice)")
            }
        }

        @Observable
        final class Shown {
            var favourites: ProfileOverview.Favourites
            init(_ favourites: ProfileOverview.Favourites) { self.favourites = favourites }
        }

        private struct ShrinkingFavourites: View {
            let shown: Shown

            var body: some View {
                ProfileFavouritesSection(favourites: shown.favourites, isOwner: true, isDayZero: false, username: "alex")
            }
        }

        /// The row is 340 high whatever the count, so the ghost's five slices
        /// are the loaded section's height; stacked they stand for up to five
        /// favourites (`ProfileLoadingParityTests`: unsized height).
        @Test func theFavouritesGhostStandsForTheLoadedSection() async throws {
            let loaded = try await draw(.favourites, column: nil, name: "wide-row").height
            let ghost = try await draw(.favourites, column: nil, loading: true, name: "wide-row-ghost").height
            #expect(abs(ghost - loaded) < 1, "ghost \(ghost) vs \(loaded)")
            let stacked = try await draw(.favourites, column: 390, loading: true, name: "wide-column-ghost").slices
            #expect(stacked.count == 5)
        }

        /// The phone's card strip (`kitWide` is off there).
        @Test func closedAndHeldTallFinishedIsTheCardStrip() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall] {
                let slices = try await draw(.finished, in: pose, column: nil, name: pose.name).slices
                #expect(slices.isEmpty, "\(pose.name) drew the accordion")
            }
        }

        /// Draws the section in a column `column` wide (nil: the whole
        /// window), and returns the slices' frames and its height.
        private func draw(
            _ accordion: Accordion, in pose: SnapshotWindow.Pose = SnapshotWindow.wide, column: CGFloat?, loading: Bool = false, name: String
        ) async throws -> (slices: [CGRect], height: CGFloat) {
            let section = try section(accordion, loading: loading)
            let root = NavigationStack {
                ScrollView {
                    section
                        .recordsSnapshotFrame("accordion")
                        .frame(width: column)
                        .environment(\.librarySidebarBeside, column != nil)
                        .padding(.horizontal, Spacing.page)
                        .padding(.vertical, Spacing.s32)
                }
                .background(Color(.ground))
            }
            .environment(DemoServices.model(.signedIn))
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(60)
            SnapshotPNG.save(window, as: "\(accordion.rawValue)-\(name)")
            let slices = (0..<6).compactMap { SnapshotFrames.frames["\(accordion.rawValue)-slice-\($0)"] }
            return (slices, try #require(SnapshotFrames.frames["accordion"]).height)
        }

        @ViewBuilder private func section(_ accordion: Accordion, loading: Bool) throws -> some View {
            switch accordion {
            case .favourites:
                let overview: ProfileOverview = try loading
                    ? ProfileOverview.placeholder(owner: true)
                    : JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
                ProfileFavouritesSection(
                    favourites: try #require(overview.favourites),
                    isOwner: true,
                    isDayZero: false,
                    username: "alex"
                )
                .ghostPulse(loading)
                .placeholderPage(loading)
            case .finished:
                let stats = try JSONDecoder().decode(ProfileStats.self, from: Data(DemoProfileData.statsCurrent.utf8))
                ProfileStatsFinishedSection(finished: try #require(stats.finished), year: stats.year)
            }
        }
    }
}
