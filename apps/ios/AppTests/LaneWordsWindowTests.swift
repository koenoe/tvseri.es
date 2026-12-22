import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// e10e8ca36: closed, a season ledger gap row's answers read "W…" and
    /// "Sk…". At every lane width from the narrowest card to open wide's,
    /// each gap row's Watched and Skipped are drawn at their full width and
    /// inside the lane: the episode code's side gives way, never the words.
    @MainActor
    struct LaneWordsWindowTests {
        @Test func aGapRowsAnswersKeepTheirWordsAtEveryLaneWidth() async throws {
            let overview = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
            let ledger = try #require(overview.owner?.seasonLedger, "the demo owner has no season ledger")
            AccessibilityTree.enable()
            let ideal = [
                "Watched": Self.idealWidth(Button("Watched") {}.buttonStyle(.borderedCapsule(.xs, leadingIcon: false, active: true, label: .bodySm))),
                "Skipped": Self.idealWidth(Button("Skipped") {}.buttonStyle(.borderedCapsule(.xs, leadingIcon: false, label: .bodySm))),
            ]
            for width in [CGFloat(260), 282, 300, 318, 336, 380, 423] {
                let model = DemoServices.model(.signedIn)
                let lane = ProfileSeasonLedgerLane(session: ProfileSession(username: "alex"), ledger: ledger, isDayZero: false, toast: ToastCenter())
                    .frame(width: width)
                    .recordsSnapshotFrame("ledger-lane")
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .background(Color(.ground))
                    .environment(model)
                SnapshotFrames.frames = [:]
                let window = try SnapshotWindow.show(lane, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Skipped", in: window) != nil })
                await SnapshotWindow.frames(10)
                let laneFrame = try #require(SnapshotFrames.frames["ledger-lane"])
                var answers = 0
                for (word, full) in ideal {
                    for element in AccessibilityTree.elements(in: window, where: { $0 == word }) {
                        let frame = AccessibilityTree.frame(of: element, in: window)
                        answers += 1
                        #expect(frame.width >= full - 0.5, "\(width): \(word) is \(frame.width) wide of its \(full)")
                        #expect(frame.maxX <= laneFrame.maxX + 0.5, "\(width): \(word) ends at \(frame.maxX), past the lane's \(laneFrame.maxX)")
                    }
                }
                #expect(answers >= 2, "\(width): \(answers) answers drawn; the demo ledger needs a gap row")
            }
        }

        private static func idealWidth(_ view: some View) -> CGFloat {
            UIHostingController(rootView: view).sizeThatFits(in: CGSize(width: CGFloat.infinity, height: 200)).width
        }
    }
}
