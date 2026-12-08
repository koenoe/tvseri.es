import Foundation
import Observation

/// Which presentation host renders an overlay for the current iPhone Duo
/// layout (`pose` + `kitWide`).
nonisolated enum DuoPresentationSurface: Equatable, Sendable {
    /// Native SwiftUI `.sheet`.
    case sheet
    /// Bottom floating `ClosedBottomCard` inside the closed Duo layout.
    case card
    /// In-layout overlay/inspector inside Wide Duo (`RemotePopoverOverlay`,
    /// `WideModalOverlay`, or `SeriesInspector`).
    case panel
}

/// Delays governing `DuoPresentationCoordinator` handoffs and replacements.
nonisolated struct DuoPresentationTiming: Sendable, Equatable {
    /// Delay before presenting after leaving or entering `.tall` during
    /// rotation/fold handoffs (also acts as the UIKit `onDismiss`
    /// fallback timeout).
    var handoffDelay: Duration
    /// Short settle wait after UIKit fires `.sheet(onDismiss:)` so
    /// `@Environment(\.pose)` and layout finish updating before promoting
    /// `pendingTarget`.
    var dismissSettleDelay: Duration
    /// Delay when dismissing one in-page card/panel before presenting
    /// another (e.g. closing Remote before opening Watch History).
    var replaceDelay: Duration
    /// Timeout fallback if UIKit drops `onDismiss` while replacing one
    /// `.sheet` with another.
    var sheetReplaceFallbackDelay: Duration

    static let `default` = DuoPresentationTiming(
        handoffDelay: .milliseconds(380),
        dismissSettleDelay: .milliseconds(60),
        replaceDelay: .milliseconds(150),
        sheetReplaceFallbackDelay: .milliseconds(450)
    )

    static let immediate = DuoPresentationTiming(
        handoffDelay: .zero,
        dismissSettleDelay: .zero,
        replaceDelay: .zero,
        sheetReplaceFallbackDelay: .zero
    )
}

/// Shared state machine governing modal, bottom-card, and wide-panel
/// presentation across iPhone Duo screens (`HomeScreen`, `SeriesScreen`,
/// `ShellView`).
///
/// Native `.sheet` stays narrow in Open Landscape and covers the right
/// vertical bar in Closed Duo, so screens hand off between `.sheet`,
/// `ClosedBottomCard`, and wide overlays. Storing the three presentation slots
/// explicitly (instead of deriving a computed `.sheet` binding from `pose`)
/// prevents UIKit's `UIViewController` dismissal state from wedging across
/// orientation and fold changes.
@Observable
final class DuoPresentationCoordinator<Target: Identifiable & Equatable> {
    typealias Timing = DuoPresentationTiming

    var sheetTarget: Target?
    var cardTarget: Target?
    var panelTarget: Target?
    private(set) var pendingTarget: Target?

    private(set) var currentPose: Pose
    private(set) var currentWide: Bool

    private let timing: Timing
    private let surfaceForTarget: @MainActor (Target, Pose, Bool) -> DuoPresentationSurface?
    private let asyncTransition: @MainActor (@escaping () -> Void) -> Void
    private var hasSyncedLayout = false
    private var handoffTask: Task<Void, Never>?
    private var replaceTask: Task<Void, Never>?

    init(
        pose: Pose = .tall,
        wide: Bool = false,
        timing: Timing = .default,
        surface: (@MainActor (Target, Pose, Bool) -> DuoPresentationSurface?)? = nil,
        asyncTransition: @escaping @MainActor (@escaping () -> Void) -> Void = { $0() }
    ) {
        self.currentPose = pose
        self.currentWide = wide
        self.timing = timing
        self.surfaceForTarget = surface ?? { target, pose, wide in
            DuoPresentationCoordinator<Target>.defaultSurface(for: target, pose: pose, wide: wide)
        }
        self.asyncTransition = asyncTransition
    }

    /// Any non-sheet target currently rendered (`cardTarget` or `panelTarget`).
    var inPageTarget: Target? {
        cardTarget ?? panelTarget
    }

    /// Any active or queued target across all surfaces.
    var activeTarget: Target? {
        sheetTarget ?? cardTarget ?? panelTarget ?? pendingTarget
    }

    /// Default pose-to-surface mapping used by `HomeScreen` and `SeriesScreen`.
    static func defaultSurface(for _: Target, pose: Pose, wide _: Bool) -> DuoPresentationSurface? {
        switch pose {
        case .tall: .sheet
        case .closed: .card
        case .wide: .panel
        }
    }

    /// Open `target` in the surface appropriate for the current `(pose, wide)`.
    ///
    /// - Parameters:
    ///   - toggleIfActive: Closes instead if `target` is already active (e.g. `⋯` toolbar toggle).
    ///   - dismissFirst: When an in-page card/panel is already visible, closes
    ///     it and waits `timing.replaceDelay` before opening `target`.
    ///   - delay: Optional wait before presenting (e.g. letting a UIKit context
    ///     menu finish dismissing before presenting a sheet/modal).
    func open(
        _ target: Target,
        toggleIfActive: Bool = false,
        dismissFirst: Bool = false,
        after delay: Duration = .zero
    ) {
        if toggleIfActive, activeTarget == target {
            close()
            return
        }

        cancelTasks()
        pendingTarget = nil

        guard let destination = surfaceForTarget(target, currentPose, currentWide) else {
            return
        }

        if delay > .zero, timing != .immediate, sheetTarget == nil, !(dismissFirst && inPageTarget != nil) {
            let expectedPose = currentPose
            let expectedWide = currentWide
            replaceTask = Task { @MainActor [weak self] in
                try? await Task.sleep(for: delay)
                guard let self, !Task.isCancelled else { return }
                guard self.currentPose == expectedPose, self.currentWide == expectedWide else { return }
                self.asyncTransition {
                    self.open(target, toggleIfActive: false, dismissFirst: false, after: .zero)
                }
            }
            return
        }

        switch destination {
        case .sheet:
            cardTarget = nil
            panelTarget = nil
            if let existing = sheetTarget {
                guard existing != target else { return }
                pendingTarget = target
                sheetTarget = nil
                scheduleHandoff(after: timing.sheetReplaceFallbackDelay)
            } else {
                sheetTarget = target
            }

        case .card, .panel:
            if sheetTarget != nil {
                pendingTarget = target
                sheetTarget = nil
                cardTarget = nil
                panelTarget = nil
                scheduleHandoff(after: timing.handoffDelay)
                return
            }

            if dismissFirst, (cardTarget != nil || panelTarget != nil) {
                cardTarget = nil
                panelTarget = nil
                if timing.replaceDelay == .zero {
                    presentInPage(target, on: destination)
                } else {
                    let expectedPose = currentPose
                    let expectedWide = currentWide
                    replaceTask = Task { @MainActor [weak self] in
                        try? await Task.sleep(for: self?.timing.replaceDelay ?? .zero)
                        guard let self, !Task.isCancelled else { return }
                        guard self.currentPose == expectedPose, self.currentWide == expectedWide else { return }
                        self.asyncTransition {
                            self.presentInPage(target, on: destination)
                        }
                    }
                }
            } else {
                presentInPage(target, on: destination)
            }
        }
    }

    /// Close all active and queued presentations cleanly.
    func close() {
        cancelTasks()
        pendingTarget = nil
        sheetTarget = nil
        cardTarget = nil
        panelTarget = nil
    }

    /// Called from SwiftUI's `.sheet(item:onDismiss:)`.
    func onSheetDismissed() {
        guard pendingTarget != nil else { return }
        cancelHandoffTask()
        if timing.dismissSettleDelay == .zero {
            promotePending()
        } else {
            scheduleHandoff(after: timing.dismissSettleDelay)
        }
    }

    /// Hand off active presentations when `pose` or `kitWide` changes.
    ///
    /// Pass `mapTarget` when live modal state (such as a stepped episode ref)
    /// should carry into the destination surface.
    func syncLayout(pose: Pose, wide: Bool, mapTarget: ((Target) -> Target)? = nil) {
        if hasSyncedLayout, currentPose == pose, currentWide == wide {
            return
        }
        hasSyncedLayout = true
        currentPose = pose
        currentWide = wide

        guard let candidate = activeTarget else {
            cancelTasks()
            return
        }

        let mapped = mapTarget?(candidate) ?? candidate
        guard let destination = surfaceForTarget(mapped, pose, wide) else {
            close()
            return
        }

        cancelTasks()

        switch destination {
        case .sheet:
            if sheetTarget != nil {
                if sheetTarget != mapped {
                    sheetTarget = mapped
                }
                cardTarget = nil
                panelTarget = nil
                pendingTarget = nil
            } else {
                cardTarget = nil
                panelTarget = nil
                pendingTarget = mapped
                scheduleHandoff(after: timing.handoffDelay)
            }

        case .card, .panel:
            if sheetTarget != nil {
                pendingTarget = mapped
                sheetTarget = nil
                cardTarget = nil
                panelTarget = nil
                scheduleHandoff(after: timing.handoffDelay)
            } else if pendingTarget != nil {
                pendingTarget = mapped
                scheduleHandoff(after: timing.handoffDelay)
            } else {
                presentInPage(mapped, on: destination)
            }
        }
    }

    /// Cancel any scheduled handoff or replacement tasks (call from `.onDisappear`).
    func cancelTasks() {
        cancelHandoffTask()
        replaceTask?.cancel()
        replaceTask = nil
        pendingTarget = nil
    }

    private func cancelHandoffTask() {
        handoffTask?.cancel()
        handoffTask = nil
    }

    private func scheduleHandoff(after delay: Duration) {
        cancelHandoffTask()
        handoffTask = Task { @MainActor [weak self] in
            if delay > .zero {
                try? await Task.sleep(for: delay)
            }
            guard let self, !Task.isCancelled else { return }
            self.promotePending()
        }
    }

    private func promotePending() {
        cancelHandoffTask()
        guard let target = pendingTarget else { return }
        pendingTarget = nil

        guard let destination = surfaceForTarget(target, currentPose, currentWide) else {
            return
        }

        switch destination {
        case .sheet:
            guard sheetTarget == nil, cardTarget == nil, panelTarget == nil else { return }
            sheetTarget = target
        case .card:
            guard sheetTarget == nil, cardTarget == nil else { return }
            asyncTransition {
                self.panelTarget = nil
                self.cardTarget = target
            }
        case .panel:
            guard sheetTarget == nil, panelTarget == nil else { return }
            asyncTransition {
                self.cardTarget = nil
                self.panelTarget = target
            }
        }
    }

    private func presentInPage(_ target: Target, on surface: DuoPresentationSurface) {
        switch surface {
        case .sheet:
            break
        case .card:
            panelTarget = nil
            cardTarget = target
        case .panel:
            cardTarget = nil
            panelTarget = target
        }
    }
}
