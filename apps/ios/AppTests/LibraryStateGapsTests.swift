import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library's failure, empty and edge states, as the web draws them
    /// (STATE-GAPS 10 Dec, Library and profile rows), each reached through
    /// the demo's outages (`DemoOutages`).
    @MainActor
    struct LibraryStateGapsTests {
        /// On screen now: for a view that should have gone (a window of an
        /// earlier test can still take its count down late).
        private static func shown(_ name: String) -> Bool {
            (SnapshotFrames.mounted[name] ?? 0) > 0
        }

        /// Drawn since the frames were last cleared: for a view that should
        /// show (a placeholder that turns real in place keeps one count).
        private static func drawn(_ name: String) -> Bool {
            SnapshotFrames.frames[name] != nil
        }

        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        /// The state as drawn, for a look (`SNAPSHOT_DIR`).
        private static func save(_ window: UIWindow, _ name: String) throws {
            guard let folder = snapshotDir.map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try SnapshotWindow.draw(window).pngData()?.write(to: folder.appending(path: "state-gaps-\(name).png"))
        }

        /// The App API's answer from the contract (`contract/app/`).
        private static func contract(_ fixture: String) throws -> String {
            let url = URL(filePath: #filePath)
                .deletingLastPathComponent() // AppTests
                .deletingLastPathComponent() // ios
                .deletingLastPathComponent() // apps
                .deletingLastPathComponent() // repo root
                .appending(path: "contract/app/\(fixture).json")
            return try String(contentsOf: url, encoding: .utf8)
        }

        private static func settle(until done: () -> Bool) async -> Bool {
            await SnapshotWindow.frames(until: done, limit: 300)
        }

        private static func library(
            _ username: String,
            at destination: LibraryDestination,
            model: AppModel
        ) -> (ProfileSession, some View) {
            let session = ProfileSession(username: username)
            let view = MemberLibrary(session: session, navigation: LibraryNavigation(selection: destination))
                .environment(model)
            return (session, view)
        }

        // MARK: Row 1

        /// The Library draws the signed-in member's own session, and a new
        /// one the moment it changes: never a frame of the last member's.
        @Test func yourLibraryFollowsTheMembersOwnSession() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let presenters = OwnerPresenter()
            let yours = presenters.presenter(for: model.ownerProfile)
            #expect(yours.session.username == "alex")
            #expect(presenters.presenter(for: model.ownerProfile) === yours)

            await model.signOut()

            #expect(model.ownerProfile.isUnnamed)
            #expect(presenters.presenter(for: model.ownerProfile) !== yours)
        }

        // MARK: Rows 2 and 3

        @Test func aMemberWhoIsNotThereIsTheNotFoundPage() async throws {
            for pose in SnapshotWindow.all {
                SnapshotFrames.mounted = [:]
                SnapshotFrames.frames = [:]
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let (session, view) = Self.library(DemoOutages.ghost, at: .overview, model: model)
                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }

                #expect(await Self.settle { Self.drawn("member-library-not-found") }, "\(pose.name): no not-found page")
                try Self.save(window, "not-found-\(pose.name)")
                #expect(session.memberGone)
                #expect(session.overviewError == nil)
                #expect(!Self.shown("library-sidebar"))
            }
        }

        /// Signed out a member's Library is their year alone: its 404 is
        /// the member gone too.
        @Test func signedOutAMemberWhoIsNotThereIsTheNotFoundPage() async throws {
            let model = DemoServices.model(.signedOut)
            let session = ProfileSession(username: DemoOutages.ghost)

            await session.loadStats(model: model)

            #expect(session.memberGone)
            #expect(session.statsError == nil)
        }

        // MARK: Row 12

        @Test func theYearIsUTCsAndAYearStillToComeIsItsOwnFailure() async throws {
            #expect(ProfileSession(username: "mara").currentYear == ProfileSession.utcYear())

            let model = DemoServices.model(.signedIn, outages: DemoOutages([.futureStats]))
            let session = ProfileSession(username: "mara", currentYear: 2026)
            await session.loadStats(year: 2027, model: model)

            #expect(!session.memberGone)
            #expect(session.statsError == .api(.notFound))
        }

        // MARK: Row 30

        @Test func aProfileThatFailsToLoadSaysSoInTheIdentitysPlace() async throws {
            for compact in [false, true] {
                SnapshotFrames.mounted = [:]
                SnapshotFrames.frames = [:]
                let model = DemoServices.model(.signedIn, outages: DemoOutages([.overview]))
                await model.refresh()
                let session = ProfileSession(username: "mara")
                let header = ProfileSessionHeader(session: session, toast: ToastCenter(), compact: compact)
                    .environment(model)
                    .task { await session.loadOverview(model: model) }
                let window = try SnapshotWindow.show(header, in: SnapshotWindow.closed)
                defer { window.isHidden = true }

                #expect(await Self.settle { Self.drawn("profile-header-failed") }, "compact \(compact): still the placeholder")
                #expect(session.overviewError != nil)
            }
        }

        // MARK: Row 37

        @Test func aMembersMatchAndYearThatFailSaySo() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            let model = DemoServices.model(.signedIn, outages: DemoOutages([.visitorBlocks]))
            await model.refresh()
            let (session, view) = Self.library("mara", at: .overview, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.tall)
            defer { window.isHidden = true }

            #expect(await Self.settle { session.overview != nil && Self.drawn("overview-match-failed") })
            // The year so far closes the page: scroll on down (the page
            // grows as its lazy rows draw) until it's there.
            let scroll = try #require(SnapshotWindow.primaryScroll(in: window))
            #expect(await Self.settle {
                scroll.setContentOffset(CGPoint(x: 0, y: max(0, scroll.contentSize.height - scroll.bounds.height)), animated: false)
                return Self.drawn("overview-year-failed")
            })
        }

        // MARK: Row 8

        @Test func aJumpThatFailsSaysSoAndTryAgainReadsIt() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            let model = DemoServices.model(.signedIn, outages: DemoOutages([.historyPickOnce]))
            await model.refresh()
            let (session, view) = Self.library("alex", at: .history, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await Self.settle { session.history != nil && Self.drawn("history-month-0") })

            await session.jumpHistory(to: "2026-10", model: model)

            #expect(session.historyMonth == "2026-10")
            #expect(session.historyError != nil)
            #expect(await Self.settle { Self.drawn("history-failed") })
            try Self.save(window, "history-pick-failed")

            SnapshotFrames.frames = [:]
            await session.loadHistory(model: model)
            #expect(session.historyError == nil)
            #expect(await Self.settle { !Self.shown("history-failed") && Self.drawn("history-month-0") })
        }

        // MARK: Row 29

        @Test func aPickFadesTheDiaryShownUntilItsOwnLands() async throws {
            let model = DemoServices.model(.signedIn, latency: .milliseconds(400))
            await model.refresh()
            let session = ProfileSession(username: "alex")
            await session.loadHistory(model: model)
            #expect(!session.historyPickPending)

            let pick = Task { await session.showHistory(from: .netflixSync, model: model) }
            await SnapshotWindow.frames(2)
            #expect(session.historyPickPending)
            await pick.value
            #expect(!session.historyPickPending)

            // A refresh of the diary shown never fades it.
            let refresh = Task { await session.loadHistory(model: model, joining: false) }
            await SnapshotWindow.frames(2)
            #expect(!session.historyPickPending)
            await refresh.value
        }

        // MARK: Row 27

        @Test func nothingInTheMonthJumpedToStillShowsTheOlderMonths() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            var history = try #require(
                try JSONSerialization.jsonObject(with: Data(DemoProfileData.historyOwner.utf8)) as? [String: Any]
            )
            history["filterZero"] = [
                "body": "The next month with some is October 2026.",
                "nextMonthKey": "2026-10",
                "nextMonthTitle": "October 2026",
                "title": "Nothing from Netflix sync in November 2026",
            ]
            let body = String(decoding: try JSONSerialization.data(withJSONObject: history), as: UTF8.self)
            let model = DemoServices.model(.signedIn, answers: ["/api/app/u/alex/history": body])
            await model.refresh()
            let (session, view) = Self.library("alex", at: .history, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            #expect(await Self.settle { session.history != nil && Self.drawn("history-filter-zero") })
            #expect(await Self.settle { Self.drawn("history-month-0") })
        }

        // MARK: Row 28

        @Test func theFilterSheetsJumpToIsThePanelsList() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex")
            await session.loadHistory(model: model)
            let sheet = LibraryHistoryFilterSheet(session: session, asSheet: false, onClose: {})
                .environment(model)
            let window = try SnapshotWindow.show(sheet, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            #expect(await Self.settle { Self.drawn("history-filter-jump") })
            try Self.save(window, "history-filter")
        }

        // MARK: Row 9

        @Test func aShelfThatFailsSaysSoWhileAnotherWasLoaded() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            let model = DemoServices.model(.signedIn, outages: DemoOutages([.stoppedShelf]))
            await model.refresh()
            let (session, view) = Self.library("alex", at: .stopped, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            #expect(await Self.settle { Self.drawn("library-failed") }, "the Stopped grid never said it failed")
            #expect(session.libraryShelf == .stopped)
            #expect(session.libraryError != nil)
        }

        // MARK: Row 24

        @Test func anOlderPageThatFailsSaysSoUntilTryAgainLands() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            let outages = DemoOutages([.nextPage])
            let model = DemoServices.model(.signedIn, outages: outages)
            await model.refresh()
            let (session, view) = Self.library("alex", at: .history, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await Self.settle { session.history?.nextCursor != nil })

            await session.loadMoreHistory(model: model)
            #expect(session.historyMoreFailed)
            #expect(await Self.settle { Self.drawn("page-failed") })

            outages.heal()
            await session.loadMoreHistory(model: model)
            #expect(!session.historyMoreFailed)
            #expect(await Self.settle { !Self.shown("page-failed") })
        }

        @Test func aMembersCirclePageThatFailsSaysSo() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            let model = DemoServices.model(.signedIn, outages: DemoOutages([.nextPage]))
            await model.refresh()
            let (session, view) = Self.library("mara", at: .circle, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await Self.settle { session.socialPages[.following]?.nextCursor != nil })

            await session.loadMoreSocial(kind: .following, model: model)

            #expect(session.socialMoreFailed == .following)
            #expect(await Self.settle { Self.drawn("page-failed") })
        }

        // MARK: Row 36

        enum FirstStep: String, CaseIterable, CustomTestStringConvertible {
            case popular, seen, favourites, pickHero = "pick-hero"

            var testDescription: String { rawValue }

            var shelf: (destination: LibraryDestination, raw: String) {
                switch self {
                case .popular: (.watchlist, "watchlist")
                case .seen: (.finished, "finished")
                case .favourites: (.favourites, "favourites")
                case .pickHero: (.watching, "watching")
                }
            }

            var frame: String {
                switch self {
                case .popular: "library-suggestions-Popular this week"
                case .seen: "library-suggestions-Seen any of these?"
                case .favourites: "library-suggestions-favourites"
                case .pickHero: "library-suggestions-pick"
                }
            }
        }

        /// Each owner shelf's first step on the App API's answers: the
        /// contract's empty shelf as that shelf, day zero's Up next picks.
        @Test(arguments: FirstStep.allCases)
        func anEmptyShelfOffersItsFirstStep(_ step: FirstStep) async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            var library = try #require(
                try JSONSerialization.jsonObject(with: Data(Self.contract("profile-library/empty").utf8)) as? [String: Any]
            )
            var empty = try #require(library["empty"] as? [String: Any])
            empty["suggestionsKind"] = step.rawValue
            if step == .pickHero { empty["suggestions"] = [Any]() }
            library["empty"] = empty
            library["shelf"] = step.shelf.raw
            let body = String(decoding: try JSONSerialization.data(withJSONObject: library), as: UTF8.self)
            let model = DemoServices.model(.signedIn, answers: [
                "/api/app/u/nina/library": body,
                "/api/app/u/nina/overview": try Self.contract("profile-overview/day-zero"),
            ])
            await model.refresh()
            let (session, view) = Self.library("nina", at: step.shelf.destination, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            #expect(await Self.settle { Self.drawn(step.frame) }, "\(step.rawValue): no first step")
            #expect(session.library?.empty?.suggestionsKind?.rawValue == step.rawValue)
            try await Task.sleep(for: .milliseconds(600))
            try Self.save(window, "empty-\(step.rawValue)")
        }

        @Test func emptyShelvesSayWhatTheirSuggestionsAre() throws {
            let pick = #"{"backdropColor":"","inFavourites":false,"onWatchlist":false,"poster":"","seriesId":1,"slug":"a","title":"A"}"#
            func empty(_ suggestions: String) throws -> ProfileLibrary.EmptyState {
                let json = #"{"body":"Heart a series and it leads your profile.","suggestions":[\#(suggestions)],"suggestionsKind":"favourites","title":"No favourites yet"}"#
                return try JSONDecoder().decode(ProfileLibrary.EmptyState.self, from: Data(json.utf8))
            }
            #expect(ProfileLibrarySuggestions.sub(for: try empty(pick)) == "Favourites lead your profile. Here are a few series you’ve finished.")
            #expect(ProfileLibrarySuggestions.sub(for: try empty("")) == "Heart a series and it leads your profile.")
        }

        // MARK: Rows 4, 5 and 6: the App API's null parts

        /// A member's overview as the App API answers it.
        private static func overview(_ fixture: String) throws -> String {
            try contract("profile-overview/\(fixture)")
        }

        @Test func aFollowStateTheAPICouldntReadIsUnavailableNotFollow() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            let model = DemoServices.model(.signedIn, answers: ["/api/app/u/mara/overview": try Self.overview("visitor-follow-failed")])
            await model.refresh()
            let (session, view) = Self.library("mara", at: .overview, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.tall)
            defer { window.isHidden = true }

            #expect(await Self.settle { session.identity != nil && Self.drawn("follow-unavailable") })
            #expect(session.identity?.following == nil)
        }

        @Test func countsTheAPICouldntReadSayTheyreUnavailable() async throws {
            for pose in [SnapshotWindow.tall, SnapshotWindow.wide] {
                SnapshotFrames.mounted = [:]
                SnapshotFrames.frames = [:]
                let model = DemoServices.model(.signedIn, answers: ["/api/app/u/mara/overview": try Self.overview("visitor-counts-failed")])
                await model.refresh()
                let (session, view) = Self.library("mara", at: .overview, model: model)
                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }

                // The identity's line, or open wide the menu's compact one.
                #expect(
                    await Self.settle {
                        session.identity?.countsFailed == true
                            && (Self.drawn("counts-unavailable") || Self.drawn("counts-unavailable-compact"))
                    },
                    "\(pose.name): counts not said unavailable"
                )
            }
        }

        @Test func everyOwnerLaneThatFailedSaysSoAndTheRestShows() async throws {
            SnapshotFrames.mounted = [:]
            SnapshotFrames.frames = [:]
            let model = DemoServices.model(.signedIn, answers: ["/api/app/u/alex/overview": try Self.overview("owner-outage")])
            await model.refresh()
            let (session, view) = Self.library("alex", at: .overview, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.tall)
            defer { window.isHidden = true }

            #expect(await Self.settle { session.overview?.owner != nil && Self.drawn("owner-lane-almostDone") })
            let owner = try #require(session.overview?.owner)
            #expect(owner.upNext == nil && owner.almostDone == nil && owner.circle == nil)
            #expect(session.overview?.favourites == nil)
            #expect(session.overviewError == nil)
            // Each lane's own failed block, in the lane's place.
            for title in ["Up next", "Almost done", "Season ledger", "Paused", "Out now", "Catching up", "Coming up"] {
                #expect(await Self.settle { Self.drawn("failed-\(title)") }, "\(title): no failed block")
            }
        }
    }
}
