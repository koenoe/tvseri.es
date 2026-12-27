import Observation
import SwiftUI

/// Where an overlay shows in the window's pose.
nonisolated enum DuoPresentationSurface: Equatable, Sendable {
    /// Where the tab bar is at the foot (held tall, an upright iPhone
    /// other than the Duo): the system `.sheet`, which covers it.
    case sheet
    /// The Duo closed: the `ClosedBottomCard`, clear of its vertical bar.
    case card
    /// Open wide: a panel in the page (popover, modal or inspector).
    case panel
}

/// How an overlay reads open wide.
nonisolated enum DuoWideForm: Equatable, Sendable {
    /// Anchored to the button that opened it: the Remote, a calendar day.
    case popover
    /// The full-width bar-clearing card over the page: an episode, watch
    /// history.
    case modal
    /// The pane right of the fold: cast, synopsis, your circle, I'm up to…
    case inspector
    /// A system sheet in every open pose: the profile's pickers.
    case sheet
    /// Shown by something else open wide (the season menu's popover), so
    /// it closes when the window turns wide.
    case none
}

/// An overlay a `DuoOverlayHost` can show: its form open wide and its card
/// closed. The app's overlay types conform on the main actor
/// (`@MainActor DuoOverlay`), as their `Equatable` conformances are.
protocol DuoOverlay: Identifiable, Equatable {
    var wideForm: DuoWideForm { get }
    var cardStyle: ClosedCardStyle { get }
}

extension DuoOverlay {
    /// The one pose-to-form rule every host follows. Wide by shape but not
    /// by width (the closed display on its side) is still a card. The card
    /// is only for the Duo's vertical bar: over a bar at the foot it floated
    /// above the tabs, the page showing between (owner's 16 Pro Max, 20 Dec).
    func surface(pose: Pose, wide: Bool, barAtFoot: Bool) -> DuoPresentationSurface? {
        if barAtFoot { return .sheet }
        return switch pose {
        case .tall: .sheet
        case .closed: .card
        case .wide:
            switch wideForm {
            case .sheet: .sheet
            case _ where !wide: .card
            case .none: nil
            case .popover, .modal, .inspector: .panel
            }
        }
    }
}

/// Runs a presenter's state change in an animated transaction and, when
/// asked, says when its animation is done (the removal's real completion).
struct OverlayTransitions {
    let run: @MainActor (_ animation: Animation?, _ change: () -> Void, _ done: (@MainActor () -> Void)?) -> Void

    static var swiftUI: OverlayTransitions {
        OverlayTransitions { animation, change, done in
            guard let done else {
                withAnimation(animation, change)
                return
            }
            withAnimation(animation, completionCriteria: .logicallyComplete, change) {
                done()
            }
        }
    }
}

/// One overlay at a time across the three Duo forms (sheet held tall, card
/// closed, panel open wide), handed from one to the next only when the one
/// before has really gone: a sheet on its `onDismiss`, a card or panel when
/// its removal's animation completes. A request that comes while one is
/// leaving waits for it (the latest wins); a pose change re-forms the open
/// overlay. The three slots are stored, never derived from the pose: a
/// sheet binding computed from the pose wedged UIKit's dismissal on a fold.
///
/// A dismissal always ends. Closed under a system sheet that is leaving too
/// (the web sign-in), SwiftUI dropped both signals, the card's completion and
/// the sheet's `onDismiss`, and every later request waited for good (owner,
/// 20 Dec). So each is given `leavingLimit`, well past its own animation.
@MainActor
@Observable
final class OverlayPresenter<Target: DuoOverlay> {
    private(set) var sheetTarget: Target?
    private(set) var cardTarget: Target?
    private(set) var panelTarget: Target?
    /// The request waiting for the overlay before it to finish leaving.
    private(set) var queued: Target?
    private(set) var pose = Pose.tall
    private(set) var wide = false
    /// The tab bar floats at the window's foot (`Pose.tabBarAtFoot`).
    private(set) var barAtFoot = false
    /// Reduce Motion: the same steps, without animation.
    @ObservationIgnored var reduceMotion = false

    @ObservationIgnored private let transitions: OverlayTransitions
    @ObservationIgnored private let leavingLimit: Duration
    /// The dismissal under way; its token keeps a late completion from
    /// ending a later one.
    @ObservationIgnored private var leaving: (surface: DuoPresentationSurface, token: Int)?
    @ObservationIgnored private var token = 0
    /// What opens elsewhere once the one leaving has gone (`close(then:)`).
    @ObservationIgnored private var afterLeaving: (@MainActor () -> Void)?
    /// Whether UIKit put the sheet on screen: one it never presented gets
    /// no `onDismiss`.
    @ObservationIgnored private var sheetOnScreen = false
    @ObservationIgnored private var hasLayout = false

    init(transitions: OverlayTransitions = .swiftUI, leavingLimit: Duration = .seconds(1)) {
        self.transitions = transitions
        self.leavingLimit = leavingLimit
    }

    /// The card or panel in the page, if one is up.
    var inPageTarget: Target? {
        cardTarget ?? panelTarget
    }

    /// What is up or about to be.
    var activeTarget: Target? {
        sheetTarget ?? cardTarget ?? panelTarget ?? queued
    }

    var isDismissing: Bool {
        leaving != nil
    }

    /// The `.sheet(item:)` binding: SwiftUI writes nil when the viewer
    /// swipes the sheet away or it calls `dismiss()`.
    var presentedSheet: Target? {
        get { sheetTarget }
        set {
            guard newValue == nil, sheetTarget != nil else { return }
            startLeaving(.sheet)
            sheetTarget = nil
        }
    }

    /// Opens `target` in the pose's form; with `toggle`, the button that
    /// opened it closes it again (the bar's ⋯).
    func open(_ target: Target, toggle: Bool = false) {
        if toggle, activeTarget == target {
            close()
            return
        }
        guard let surface = target.surface(pose: pose, wide: wide, barAtFoot: barAtFoot) else { return }
        if leaving != nil {
            queued = target
            return
        }
        if let shown {
            guard shown.target != target else { return }
            queued = target
            dismiss(shown, animation: motion(shown.target, on: shown.surface, opening: false))
            return
        }
        present(target, on: surface)
    }

    func close() {
        queued = nil
        guard leaving == nil, let shown else { return }
        dismiss(shown, animation: motion(shown.target, on: shown.surface, opening: false))
    }

    /// Closes what's up and runs `action` once it has really gone, at once
    /// when nothing is up: another host's sheet or a full-screen cover can't
    /// open over a sheet still sliding away. It goes before a request queued
    /// in the meantime.
    func close(then action: @escaping @MainActor () -> Void) {
        close()
        guard leaving != nil else {
            action()
            return
        }
        afterLeaving = action
    }

    /// Re-forms the open overlay for a new pose: a card and a panel swap in
    /// one move; a sheet and an in-page form hand over once the one leaving
    /// has gone. `carry` maps the overlay to its live state (the episode
    /// the viewer stepped to).
    func syncLayout(pose: Pose, wide: Bool, barAtFoot: Bool = false, carry: ((Target) -> Target)? = nil) {
        if hasLayout, pose == self.pose, wide == self.wide, barAtFoot == self.barAtFoot { return }
        hasLayout = true
        self.pose = pose
        self.wide = wide
        self.barAtFoot = barAtFoot

        if leaving != nil {
            queued = queued.map { carry?($0) ?? $0 }
            return
        }
        guard let shown else { return }
        let next = carry?(shown.target) ?? shown.target
        guard let surface = next.surface(pose: pose, wide: wide, barAtFoot: barAtFoot) else {
            queued = nil
            dismiss(shown, animation: layoutMotion)
            return
        }
        switch (shown.surface, surface) {
        case (.sheet, .sheet):
            break
        case (.card, .card), (.panel, .panel), (.card, .panel), (.panel, .card):
            transitions.run(layoutMotion, {
                cardTarget = surface == .card ? next : nil
                panelTarget = surface == .panel ? next : nil
            }, nil)
        case (.sheet, _), (_, .sheet):
            queued = next
            dismiss(shown, animation: layoutMotion)
        }
    }

    /// From the sheet's content: UIKit has it on screen.
    func sheetDidAppear() {
        sheetOnScreen = true
    }

    /// From `.sheet(onDismiss:)`: the sheet has gone.
    func sheetDidDismiss() {
        sheetOnScreen = false
        guard let leaving, leaving.surface == .sheet else { return }
        finishLeaving(leaving.token)
    }

    /// The host left the screen: a dismissal in flight and the request
    /// behind it are dropped, what's up stays. What opens elsewhere has
    /// nothing left to wait for.
    func settle() {
        leaving = nil
        queued = nil
        runAfterLeaving()
    }

    // MARK: - Steps

    private var shown: (target: Target, surface: DuoPresentationSurface)? {
        if let sheetTarget { return (sheetTarget, .sheet) }
        if let cardTarget { return (cardTarget, .card) }
        if let panelTarget { return (panelTarget, .panel) }
        return nil
    }

    private func present(_ target: Target, on surface: DuoPresentationSurface) {
        transitions.run(motion(target, on: surface, opening: true), {
            switch surface {
            case .sheet:
                sheetOnScreen = false
                sheetTarget = target
            case .card:
                cardTarget = target
            case .panel:
                panelTarget = target
            }
        }, nil)
    }

    private func dismiss(_ shown: (target: Target, surface: DuoPresentationSurface), animation: Animation?) {
        let mine = startLeaving(shown.surface)
        switch shown.surface {
        case .sheet:
            // A sheet UIKit never showed gets no `onDismiss`: once the
            // change that clears it has settled, if it still hasn't
            // appeared, it's gone. One that appeared in the meantime (UIKit
            // had begun) still ends on its `onDismiss`.
            var settled: (@MainActor () -> Void)?
            if !sheetOnScreen {
                settled = { @MainActor [weak self] in
                    guard let self, !self.sheetOnScreen else { return }
                    self.finishLeaving(mine)
                }
            }
            transitions.run(animation, { sheetTarget = nil }, settled)
        case .card, .panel:
            transitions.run(animation, {
                cardTarget = nil
                panelTarget = nil
            }, { [weak self] in
                self?.finishLeaving(mine)
            })
        }
    }

    @discardableResult
    private func startLeaving(_ surface: DuoPresentationSurface) -> Int {
        token &+= 1
        let mine = token
        leaving = (surface, mine)
        Task { [weak self, leavingLimit] in
            try? await Task.sleep(for: leavingLimit)
            self?.finishLeaving(mine)
        }
        return mine
    }

    private func finishLeaving(_ mine: Int) {
        guard leaving?.token == mine else { return }
        leaving = nil
        if runAfterLeaving() { return }
        guard let next = queued else { return }
        queued = nil
        guard let surface = next.surface(pose: pose, wide: wide, barAtFoot: barAtFoot) else { return }
        present(next, on: surface)
    }

    @discardableResult
    private func runAfterLeaving() -> Bool {
        guard let action = afterLeaving else { return false }
        afterLeaving = nil
        queued = nil
        action()
        return true
    }

    // MARK: - Motion

    private var layoutMotion: Animation? {
        reduceMotion ? nil : DuoOverlayMotion.layout
    }

    private func motion(_ target: Target, on surface: DuoPresentationSurface, opening: Bool) -> Animation? {
        reduceMotion ? nil : DuoOverlayMotion.animation(target.wideForm, on: surface, opening: opening)
    }
}

/// Every overlay's curves, in one place: the Remote's popover springs out
/// of its button and back, a modal settles in, the rest move on the sheet's
/// snappy curve (the card's own `ClosedBottomCard` curve leads in the page).
nonisolated enum DuoOverlayMotion {
    static let layout = Animation.snappy(duration: 0.25)

    static func animation(_ form: DuoWideForm, on surface: DuoPresentationSurface, opening: Bool) -> Animation {
        switch (surface, form) {
        case (.panel, .popover):
            opening ? .spring(response: 0.34, dampingFraction: 0.80) : .spring(response: 0.25, dampingFraction: 0.88)
        case (.panel, .modal):
            opening ? .spring(response: 0.30, dampingFraction: 0.86) : .snappy(duration: 0.25)
        default:
            opening ? .snappy(duration: 0.28) : .snappy(duration: 0.25)
        }
    }
}
