import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct ProfileViewsTests {
        @Test func allDemoProfilePayloadsDecodeCleanly() throws {
            let decoder = JSONDecoder()

            _ = try decoder.decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
            let dayZero = try decoder.decode(ProfileOverview.self, from: Data(DemoProfileData.overviewDayZero.utf8))
            _ = try decoder.decode(ProfileOverview.self, from: Data(DemoProfileData.overviewVisitor.utf8))
            _ = try decoder.decode(ProfileLibrary.self, from: Data(DemoProfileData.libraryOwner.utf8))
            _ = try decoder.decode(ProfileLibrary.self, from: Data(DemoProfileData.libraryVisitor.utf8))
            _ = try decoder.decode(ProfileLibrary.self, from: Data(DemoProfileData.libraryEmpty.utf8))
            _ = try decoder.decode(ProfileCalendar.self, from: Data(DemoProfileData.calendarOwner.utf8))
            _ = try decoder.decode(ProfileHistory.self, from: Data(DemoProfileData.historyOwner.utf8))
            _ = try decoder.decode(ProfileCircle.self, from: Data(DemoProfileData.circleOwner.utf8))
            _ = try decoder.decode(ProfileCircle.self, from: Data(DemoProfileData.circleVisitor.utf8))
            _ = try decoder.decode(ProfileSocialPage.self, from: Data(DemoProfileData.socialFollowing.utf8))
            _ = try decoder.decode(ProfileSocialPage.self, from: Data(DemoProfileData.socialFollowers.utf8))
            _ = try decoder.decode(ProfileLedger.self, from: Data(DemoProfileData.ledgerShow.utf8))
            _ = try decoder.decode(ProfileStats.self, from: Data(DemoProfileData.statsCurrent.utf8))
            _ = try decoder.decode(ProfileFollowResult.self, from: Data(DemoProfileData.followResult(following: true).utf8))
            _ = try decoder.decode(ProfileFollowResult.self, from: Data(DemoProfileData.followResult(following: false).utf8))
            let kept = try decoder.decode(ProfileWatchProvidersResult.self, from: DemoSettingsData.saved(Data(#"{"providerIds":[8,350]}"#.utf8)))
            #expect(kept.services.map(\.id) == [8, 350])
            _ = try decoder.decode(SettingsServices.self, from: DemoSettingsData.services())
            _ = try decoder.decode(SettingsCounts.self, from: Data(DemoSettingsData.counts.utf8))
            _ = try decoder.decode(UsernameCheck.self, from: DemoSettingsData.usernameCheck(URL(string: "https://www.tvseri.es/api/app/me/username-check?username=avery")!))
            _ = try decoder.decode(ProfileBulkResult.self, from: Data(DemoProfileData.bulkResult.utf8))

            let steps = try #require(dayZero.owner?.getStarted?.steps)
            #expect(steps.contains { $0.kind == .history })
            #expect(steps.filter { $0.kind != .history }.count == 2)
        }

        @Test func profileSectionsRenderAcrossClosedAndWidePoses() async throws {
            let poses = [SnapshotWindow.closed, SnapshotWindow.wide]

            for section in YouSection.allCases {
                for pose in poses {
                    let model = DemoServices.model(.signedIn)
                    let session = ProfileSession(username: "alex", region: "GB")
                    let root = NavigationStack {
                        ProfileShellView(session: session, section: .constant(section))
                            .seriesNavigation()
                            .memberNavigation(path: .constant(NavigationPath()))
                    }
                    .environment(model)

                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(350))

                    let image = SnapshotWindow.draw(window)
                    #expect(image.size == pose.size)
                    #expect(image.pngData()?.isEmpty == false)
                }
            }
        }

        @Test func profileShellRendersAllThreePosesAndExportsSnapshots() async throws {
            let snapDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
                .map { URL(fileURLWithPath: $0, isDirectory: true) }
            if let snapDir {
                try FileManager.default.createDirectory(at: snapDir, withIntermediateDirectories: true)
            }

            let scenarios: [(String, String, YouSection)] = [
                ("shell-owner-overview", "alex", .overview),
                ("shell-dayzero-overview", "nina", .overview),
                ("shell-visitor-overview", "mara", .overview),
                ("shell-owner-library", "alex", .library),
                ("shell-visitor-library", "mara", .library),
                ("shell-owner-calendar", "alex", .calendar),
                ("shell-owner-history", "alex", .history),
                ("shell-owner-circle", "alex", .circle),
                ("shell-visitor-circle", "mara", .circle),
                ("shell-owner-stats", "alex", .stats),
            ]
            for (name, username, section) in scenarios {
                for pose in SnapshotWindow.all {
                    let model = DemoServices.model(.signedIn)
                    let session = ProfileSession(username: username, region: "GB")
                    let root = NavigationStack {
                        ProfileShellView(session: session, section: .constant(section))
                            .seriesNavigation()
                            .memberNavigation(path: .constant(NavigationPath()))
                    }
                    .environment(model)

                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(350))

                    let image = SnapshotWindow.draw(window)
                    let png = try #require(image.pngData())
                    #expect(image.size == pose.size)
                    #expect(!png.isEmpty)
                    if let snapDir {
                        try png.write(to: snapDir.appendingPathComponent("\(name)-\(pose.name).png"))
                    }

                    // Also export scrolled Overview, Calendar, History, and Stats slices.
                    if let snapDir, let scroll = SnapshotWindow.primaryScroll(in: window) {
                        let maxY = max(0, scroll.contentSize.height - scroll.bounds.height)
                        let slices: [Int] = switch section {
                        case .overview: [1, 2, 3, 4]
                        case .stats: [1, 2, 3, 4, 5, 6, 7]
                        case .calendar, .history: [1]
                        case .library, .circle: []
                        }
                        for sliceIndex in slices where maxY > CGFloat(sliceIndex - 1) * pose.size.height * 0.7 {
                            let targetY = min(maxY, CGFloat(sliceIndex) * (pose.size.height * 0.85))
                            scroll.setContentOffset(CGPoint(x: 0, y: targetY), animated: false)
                            try await Task.sleep(for: .milliseconds(180))
                            let scrolled = SnapshotWindow.draw(window)
                            if let scrolledPng = scrolled.pngData() {
                                try scrolledPng.write(to: snapDir.appendingPathComponent("\(name)-\(pose.name)-s\(sliceIndex).png"))
                            }
                        }
                    }
                }
            }

            if let snapDir {
                try await exportCalendarDayOverlays(to: snapDir)
            }
        }

        private func exportCalendarDayOverlays(to snapDir: URL) async throws {
            let decoder = JSONDecoder()
            let calendar = try decoder.decode(ProfileCalendar.self, from: Data(DemoProfileData.calendarOwner.utf8))
            let target = ProfileCalendarDayTarget(
                date: "2026-12-04",
                anchorFrame: CGRect(x: 520, y: 260, width: 114, height: 112)
            )
            let day = calendar.days.first { $0.date == target.date }

            // Open Wide 380 pt floating popover over Calendar screen
            let wideSession = ProfileSession(username: "alex", region: "GB")
            let wideModel = DemoServices.model(.signedIn)
            let wideRoot = NavigationStack {
                ZStack {
                    ProfileShellView(session: wideSession, section: .constant(.calendar))
                    ProfileCalendarDayPopoverOverlay(
                        target: target,
                        calendar: calendar,
                        selectedDate: .constant(target.date),
                        onNavigate: {},
                        onClose: {}
                    )
                }
                .seriesNavigation()
                .memberNavigation(path: .constant(NavigationPath()))
            }
            .environment(wideModel)
            let wideWindow = try SnapshotWindow.show(wideRoot, in: SnapshotWindow.wide)
            defer { wideWindow.isHidden = true }
            try await Task.sleep(for: .milliseconds(350))
            if let png = SnapshotWindow.draw(wideWindow).pngData() {
                try png.write(to: snapDir.appendingPathComponent("calendar-day-overlay-wide.png"))
            }

            // Closed bottom card
            let closedRoot = NavigationStack {
                ZStack {
                    Color(.ground).ignoresSafeArea()
                    ClosedBottomCard(
                        item: Optional(target),
                        style: { _ in ClosedCardStyle(sizing: .expandable) },
                        onClose: {}
                    ) { _ in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(ProfileCalendarDayContent.longHeading(target.date))
                                .kitFont(.body, weight: .semibold)
                                .foregroundStyle(.white)
                            Text(day?.summary ?? "")
                                .kitFont(.caption)
                                .foregroundStyle(.white.opacity(0.6))
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, Spacing.s20)
                        .padding(.vertical, Spacing.s12)
                    } content: { _, _ in
                        ProfileCalendarDayContent(
                            calendar: calendar,
                            selectedDate: .constant(target.date),
                            showHeader: false,
                            asSheet: false,
                            onNavigate: {},
                            onDismiss: {}
                        )
                        .padding(.horizontal, Spacing.s16)
                        .padding(.bottom, Spacing.s16)
                    } background: { _, _ in
                        CardLiquidGlassFill()
                    }
                }
                .seriesNavigation()
            }
            .environment(DemoServices.model(.signedIn))
            let closedWindow = try SnapshotWindow.show(closedRoot, in: SnapshotWindow.closed)
            defer { closedWindow.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            if let png = SnapshotWindow.draw(closedWindow).pngData() {
                try png.write(to: snapDir.appendingPathComponent("calendar-day-overlay-closed.png"))
            }

            // Held Tall sheet body preview
            let tallRoot = NavigationStack {
                ProfileCalendarDayContent(
                    calendar: calendar,
                    selectedDate: .constant(target.date),
                    showHeader: true,
                    asSheet: true,
                    onNavigate: {},
                    onDismiss: {}
                )
                .padding(.horizontal, Spacing.s20)
                .padding(.top, Spacing.s16)
                .background(Color(.groundDeep))
                .seriesNavigation()
            }
            .environment(DemoServices.model(.signedIn))
            let tallWindow = try SnapshotWindow.show(tallRoot, in: SnapshotWindow.tall)
            defer { tallWindow.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            if let png = SnapshotWindow.draw(tallWindow).pngData() {
                try png.write(to: snapDir.appendingPathComponent("calendar-day-overlay-tall.png"))
            }
        }

        @Test func dayZeroAndVisitorProfilesRenderAcrossPoses() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide] {
                let dayZeroModel = DemoServices.model(.signedIn)
                let dayZeroSession = ProfileSession(username: "nina", region: "GB")
                let dayZeroRoot = NavigationStack {
                    ProfileShellView(session: dayZeroSession, section: .constant(.overview))
                        .seriesNavigation()
                        .memberNavigation(path: .constant(NavigationPath()))
                }
                .environment(dayZeroModel)

                let dayZeroWindow = try SnapshotWindow.show(dayZeroRoot, in: pose)
                try await Task.sleep(for: .milliseconds(350))
                #expect(SnapshotWindow.draw(dayZeroWindow).pngData()?.isEmpty == false)
                dayZeroWindow.isHidden = true

                let visitorModel = DemoServices.model(.signedIn)
                let visitorRoot = NavigationStack {
                    MemberProfileScreen(username: "mara")
                        .seriesNavigation()
                        .memberNavigation(path: .constant(NavigationPath()))
                }
                .environment(visitorModel)

                let visitorWindow = try SnapshotWindow.show(visitorRoot, in: pose)
                try await Task.sleep(for: .milliseconds(350))
                #expect(SnapshotWindow.draw(visitorWindow).pngData()?.isEmpty == false)
                visitorWindow.isHidden = true
            }
        }

        @Test func foldingProfileShellDoesNotReloadOverview() async throws {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedIn, log: log))
            let session = ProfileSession(username: "alex", region: "GB")
            let root = NavigationStack {
                ProfileShellView(session: session, section: .constant(.overview))
                    .seriesNavigation()
                    .memberNavigation(path: .constant(NavigationPath()))
            }
            .environment(model)

            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(500))

            let overviewBeforeFold = log.all.filter { $0.contains("/overview") }
            #expect(overviewBeforeFold.count == 1)

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed] {
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Task.sleep(for: .milliseconds(250))
            }

            let overviewAfterFold = log.all.filter { $0.contains("/overview") }
            #expect(overviewAfterFold.count == 1, "folding asked for /overview again: \(overviewAfterFold)")
        }
    }
}

/// The compact identity (a profile tab's header, the Library menu's head)
/// is one height whoever it shows: the placeholder lands on it before the
/// identity is known, so a count that takes one line where the ghost took
/// two would move the whole page (owner on the Duo, 10 Dec: Stats' blocks
/// 20 pt off their ghosts in the shell). The web's compact counts are one
/// fixed 20 px line (`CompactIdentityMeta`, `h-5`); here they keep two lines
/// rather than cut a count off, so both lines are always held.
@MainActor
struct CompactIdentityHeightTests {
    @Test(arguments: [280, 318, 360, 420] as [CGFloat])
    func oneHeightWhateverTheIdentity(_ width: CGFloat) {
        let owner = ProfileHeaderPlaceholder.identity(username: "alex", owner: true)
        let visitor = ProfileHeaderPlaceholder.identity(username: "lena", owner: false)
        let identities: [(String, ProfileIdentity)] = [
            ("owner", owner),
            ("visitor", visitor),
            ("owner, no episodes", with(owner) { $0.episodesCount = 0; $0.finishedCount = 0 }),
            ("visitor, no episodes", with(visitor) { $0.episodesCount = 0; $0.finishedCount = 0 }),
            ("owner, few", with(owner) { $0.episodesCount = 12; $0.finishedCount = 1 }),
            ("visitor, few", with(visitor) { $0.episodesCount = 12; $0.finishedCount = 1 }),
            ("owner, many", with(owner) { $0.episodesCount = 123_456; $0.finishedCount = 12_345 }),
            ("visitor, many", with(visitor) { $0.episodesCount = 123_456; $0.finishedCount = 12_345 }),
            ("following", with(visitor) { $0.following = true }),
            ("not following", with(visitor) { $0.following = false }),
        ]
        var heights: [String: CGFloat] = [:]
        for (name, identity) in identities {
            for ghost in [false, true] {
                heights["\(name)\(ghost ? ", ghost" : "")"] = height(identity, ghost: ghost, width: width)
            }
        }
        let reference = heights["owner, ghost"] ?? 0
        let off = heights.filter { abs($0.value - reference) > 0.5 }.sorted { $0.key < $1.key }
        #expect(off.isEmpty, "\(Int(width)) pt: the owner's ghost is \(reference) pt; \(off.map { "\($0.key) \($0.value)" })")
    }

    private func with(_ identity: ProfileIdentity, _ change: (inout ProfileIdentity) -> Void) -> ProfileIdentity {
        var copy = identity
        change(&copy)
        return copy
    }

    private func height(_ identity: ProfileIdentity, ghost: Bool, width: CGFloat) -> CGFloat {
        let header = ProfileHeaderView(
            identity: identity,
            watchesOn: identity.watchesOn,
            watchesOnExtra: identity.watchesOnExtra,
            compact: true,
            isTogglingFollow: false,
            shareURL: URL(string: "https://www.tvseri.es/u/\(identity.username)")
        )
        .placeholderState(ghost)
        .frame(width: width)
        return UIHostingController(rootView: header).sizeThatFits(in: CGSize(width: width, height: .infinity)).height
    }
}
