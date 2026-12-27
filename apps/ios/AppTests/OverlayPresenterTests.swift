import SwiftUI
import Testing
@testable import tvseries

/// The overlay host's state machine, driven by hand: a dismissal finishes
/// when the test says its animation (or the sheet's `onDismiss`) has, so
/// every hand-off below runs without a clock.
@MainActor
struct OverlayPresenterTests {
    private enum Target: String, @MainActor DuoOverlay {
        case remote, history, picker, season, episode1, episode2

        var id: String { rawValue }

        var wideForm: DuoWideForm {
            switch self {
            case .remote: .popover
            case .history, .episode1, .episode2: .modal
            case .picker: .sheet
            case .season: .none
            }
        }

        var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit) }
    }

    /// Holds every dismissal's completion until `finish()`, as SwiftUI does
    /// until the removal's animation is done.
    @MainActor
    private final class Animations {
        var pending: [@MainActor () -> Void] = []

        var transitions: OverlayTransitions {
            OverlayTransitions { _, change, done in
                change()
                if let done { self.pending.append(done) }
            }
        }

        func finish() {
            let done = pending
            pending = []
            done.forEach { $0() }
        }
    }

    private func presenter(_ pose: Pose, wide: Bool = false, _ animations: Animations) -> OverlayPresenter<Target> {
        let presenter = OverlayPresenter<Target>(transitions: animations.transitions)
        presenter.syncLayout(pose: pose, wide: wide)
        return presenter
    }

    // MARK: - Forms

    @Test func eachPoseHasItsForm() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.remote)
        #expect(tall.sheetTarget == .remote && tall.inPageTarget == nil)

        let closed = presenter(.closed, animations)
        closed.open(.remote)
        #expect(closed.cardTarget == .remote && closed.sheetTarget == nil && closed.panelTarget == nil)

        let wide = presenter(.wide, wide: true, animations)
        wide.open(.remote)
        #expect(wide.panelTarget == .remote && wide.sheetTarget == nil && wide.cardTarget == nil)

        // The closed display on its side: wide by shape, a card by width.
        let sideways = presenter(.wide, wide: false, animations)
        sideways.open(.remote)
        #expect(sideways.cardTarget == .remote)

        // The pickers stay sheets in every open pose.
        let pickerWide = presenter(.wide, wide: true, animations)
        pickerWide.open(.picker)
        #expect(pickerWide.sheetTarget == .picker)
    }

    @Test func anOverlayShownElsewhereOpenWideDoesNotOpen() {
        let animations = Animations()
        let wide = presenter(.wide, wide: true, animations)
        wide.open(.season)
        #expect(wide.activeTarget == nil)
    }

    @Test func theSameButtonTogglesItsOverlay() {
        let animations = Animations()
        let wide = presenter(.wide, wide: true, animations)
        wide.open(.remote, toggle: true)
        #expect(wide.panelTarget == .remote)
        wide.open(.remote, toggle: true)
        #expect(wide.panelTarget == nil)
        animations.finish()
        #expect(wide.activeTarget == nil && !wide.isDismissing)
    }

    // MARK: - Present → dismiss → present, no timer

    /// Asked for over the first, or in the middle of its dismissal: queued,
    /// never dropped, and nothing up until the first has gone.
    @Test(arguments: [(Pose.tall, false), (.closed, false), (.wide, true)], [true, false])
    func theFirstLeavesBeforeTheNextOneComes(form: (pose: Pose, wide: Bool), closedFirst: Bool) {
        let animations = Animations()
        let presenter = presenter(form.pose, wide: form.wide, animations)
        presenter.open(.remote)
        let isSheet = presenter.sheetTarget == .remote
        if isSheet { presenter.sheetDidAppear() }
        if closedFirst {
            presenter.close()
            #expect(presenter.isDismissing)
        }
        presenter.open(.history)
        #expect(presenter.queued == .history)
        #expect(presenter.sheetTarget == nil && presenter.inPageTarget == nil, "the Remote leaves first")

        animations.finish()
        if isSheet {
            // Only UIKit's dismissal ends it, never an animation of ours.
            #expect(presenter.sheetTarget == nil)
            presenter.sheetDidDismiss()
        }
        #expect((isSheet ? presenter.sheetTarget : presenter.inPageTarget) == .history)
        #expect(presenter.queued == nil && !presenter.isDismissing)
    }

    /// What opens elsewhere (another host's sheet, the welcome's cover) waits
    /// for the one leaving, once, also when its host goes first; with nothing
    /// up it goes at once.
    @Test(arguments: [(Pose.tall, false), (.closed, false), (.wide, true)], [false, true])
    func whatOpensElsewhereWaitsForTheOneLeaving(form: (pose: Pose, wide: Bool), hostGoes: Bool) {
        let animations = Animations()
        let presenter = presenter(form.pose, wide: form.wide, animations)
        var opened = 0
        presenter.close { opened += 1 }
        #expect(opened == 1, "nothing was up")

        presenter.open(.remote)
        let isSheet = presenter.sheetTarget == .remote
        if isSheet { presenter.sheetDidAppear() }
        // Sign in closes itself as the session starts, the welcome after it
        presenter.close()
        presenter.close { opened += 1 }
        presenter.close()
        #expect(opened == 1, "opened over the Remote still leaving")

        if hostGoes { presenter.settle() }
        animations.finish()
        if isSheet { presenter.sheetDidDismiss() }
        #expect(opened == 2)
        #expect(presenter.activeTarget == nil && !presenter.isDismissing)
    }

    @Test func aSheetSwipedAwayHoldsTheNextUntilItHasGone() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.remote)
        tall.sheetDidAppear()

        tall.presentedSheet = nil
        tall.open(.history)
        #expect(tall.sheetTarget == nil, "UIKit is still taking the Remote down")

        tall.sheetDidDismiss()
        #expect(tall.sheetTarget == .history)
    }

    @Test func aSheetThatNeverReachedTheScreenNeedsNoDismissal() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.history)
        // Folded in the same moment: UIKit never presented it, so no
        // `onDismiss` will come.
        tall.syncLayout(pose: .closed, wide: false)
        #expect(tall.cardTarget == nil, "the clearing change settles first")

        animations.finish()
        #expect(tall.cardTarget == .history)
        #expect(!tall.isDismissing)
    }

    @Test func aSheetUIKitHadBegunEndsOnItsDismissal() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.remote)
        tall.open(.history)
        // UIKit was already presenting the Remote: it appears, then goes.
        tall.sheetDidAppear()
        animations.finish()
        #expect(tall.sheetTarget == nil, "the Remote is still coming down")

        tall.sheetDidDismiss()
        #expect(tall.sheetTarget == .history)
    }

    // MARK: - Mid-dismiss requests queue

    /// Closed under a system sheet that's leaving too, SwiftUI drops the
    /// card's completion and the sheet's `onDismiss` (the web sign-in, owner,
    /// 20 Dec): the overlay still ends, and the next one opens.
    @Test(arguments: [(Pose.tall, false), (.closed, false), (.wide, true)])
    func aDismissalWhoseEndNeverComesStillEnds(pose: Pose, wide: Bool) async throws {
        let presenter = OverlayPresenter<Target>(transitions: Animations().transitions, leavingLimit: .milliseconds(20))
        presenter.syncLayout(pose: pose, wide: wide)
        presenter.open(.remote)
        presenter.sheetDidAppear()
        presenter.close()
        presenter.open(.history)
        #expect(presenter.queued == .history, "it waits its turn first")

        for _ in 0..<200 where presenter.isDismissing {
            try await Task.sleep(for: .milliseconds(10))
        }
        #expect((presenter.sheetTarget ?? presenter.inPageTarget) == .history)
        #expect(presenter.queued == nil && !presenter.isDismissing)
    }

    @Test func theLatestRequestMidDismissWins() {
        let animations = Animations()
        let closed = presenter(.closed, animations)
        closed.open(.remote)
        closed.close()
        closed.open(.history)
        closed.open(.picker)

        animations.finish()
        #expect(closed.cardTarget == .picker)
    }

    @Test func closingMidDismissDropsTheQueue() {
        let animations = Animations()
        let closed = presenter(.closed, animations)
        closed.open(.remote)
        closed.open(.history)
        closed.close()

        animations.finish()
        #expect(closed.activeTarget == nil)
    }

    @Test func aStaleCompletionDoesNotEndALaterDismissal() {
        let animations = Animations()
        let closed = presenter(.closed, animations)
        closed.open(.remote)
        closed.close()
        let first = animations.pending
        animations.pending = []
        // Settled (the host left the screen), then a new round.
        closed.settle()
        closed.open(.history)
        closed.open(.picker)
        #expect(closed.isDismissing)

        first.forEach { $0() }
        #expect(closed.isDismissing, "the Remote's late completion is not the history's")
        animations.finish()
        #expect(closed.cardTarget == .picker)
    }

    // MARK: - Folding keeps the overlay, in the right form

    @Test func foldingASheetMakesItACard() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.history)
        tall.sheetDidAppear()

        tall.syncLayout(pose: .closed, wide: false)
        #expect(tall.sheetTarget == nil && tall.cardTarget == nil)

        tall.sheetDidDismiss()
        #expect(tall.cardTarget == .history)
    }

    @Test func turningASheetWideMakesItAPanelCarryingTheSteppedEpisode() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.episode1)
        tall.sheetDidAppear()

        tall.syncLayout(pose: .wide, wide: true) { $0 == .episode1 ? .episode2 : $0 }
        tall.sheetDidDismiss()
        #expect(tall.panelTarget == .episode2)
    }

    @Test func turningAPanelTallMakesItASheetOnceThePanelHasGone() {
        let animations = Animations()
        let wide = presenter(.wide, wide: true, animations)
        wide.open(.history)

        wide.syncLayout(pose: .tall, wide: false)
        #expect(wide.panelTarget == nil && wide.sheetTarget == nil)

        animations.finish()
        #expect(wide.sheetTarget == .history)
    }

    @Test func aCardAndAPanelSwapInOneMove() {
        let animations = Animations()
        let closed = presenter(.closed, animations)
        closed.open(.history)

        closed.syncLayout(pose: .wide, wide: true)
        #expect(closed.cardTarget == nil && closed.panelTarget == .history)

        closed.syncLayout(pose: .closed, wide: false)
        #expect(closed.panelTarget == nil && closed.cardTarget == .history)
        #expect(!closed.isDismissing)
    }

    @Test func aSheetInEveryOpenPoseStaysPutAcrossTallAndWide() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.picker)
        tall.sheetDidAppear()

        tall.syncLayout(pose: .wide, wide: true)
        #expect(tall.sheetTarget == .picker && !tall.isDismissing)

        tall.syncLayout(pose: .closed, wide: false)
        tall.sheetDidDismiss()
        #expect(tall.cardTarget == .picker)
    }

    @Test func foldingMidHandOffLandsInTheLatestPose() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.history)
        tall.sheetDidAppear()

        tall.syncLayout(pose: .wide, wide: true)
        tall.syncLayout(pose: .tall, wide: false)
        tall.sheetDidDismiss()
        #expect(tall.sheetTarget == .history)
        #expect(tall.inPageTarget == nil)
    }

    @Test func anOverlayWithNoWideFormClosesWhenTheWindowTurnsWide() {
        let animations = Animations()
        let closed = presenter(.closed, animations)
        closed.open(.season)
        closed.syncLayout(pose: .wide, wide: true)
        animations.finish()
        #expect(closed.activeTarget == nil)
    }

    @Test func aRepeatedLayoutChangesNothing() {
        let animations = Animations()
        let tall = presenter(.tall, animations)
        tall.open(.history)
        tall.sheetDidAppear()
        tall.syncLayout(pose: .wide, wide: true)
        tall.syncLayout(pose: .wide, wide: true)
        tall.sheetDidDismiss()
        #expect(tall.panelTarget == .history)
    }
}
