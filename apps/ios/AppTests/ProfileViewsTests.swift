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

            let setup = try #require(dayZero.owner?.setup)
            #expect(setup.bars.map(\.part) == [.services, .watching, .watched, .username, .history])
        }

        @Test func foldingTheLibraryDoesNotReloadOverview() async throws {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedIn, log: log))
            let root = MemberLibrary(session: ProfileSession(username: "alex", region: "GB"), navigation: LibraryNavigation(selection: .overview))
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
/// fixed 20 px line (`CompactIdentityMeta`, `h-5`), and so are these since
/// Edit and Share moved to the toolbar (owner, 10 Dec): the finished count
/// gives way before a number is cut, so no second line is held. A member's
/// Follow beside the counts keeps the same height as your identity alone.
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
        let header = ProfileHeaderView(identity: identity)
        .placeholderState(ghost)
        .frame(width: width)
        return UIHostingController(rootView: header).sizeThatFits(in: CGSize(width: width, height: .infinity)).height
    }
}
