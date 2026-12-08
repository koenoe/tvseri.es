import Testing
@testable import tvseries

@MainActor
struct DuoPresentationCoordinatorTests {
    private enum TestTarget: String, Identifiable, Equatable {
        case remote
        case history
        case season
        case episode1
        case episode2

        var id: String { rawValue }
    }

    private let fastTiming = DuoPresentationCoordinator<TestTarget>.Timing(
        handoffDelay: .milliseconds(25),
        dismissSettleDelay: .zero,
        replaceDelay: .milliseconds(20),
        sheetReplaceFallbackDelay: .milliseconds(25)
    )

    @Test func opensCorrectSurfacePerPose() {
        let tall = DuoPresentationCoordinator<TestTarget>(pose: .tall, wide: false, timing: .immediate)
        tall.open(.remote)
        #expect(tall.sheetTarget == .remote)
        #expect(tall.cardTarget == nil)
        #expect(tall.panelTarget == nil)

        let closed = DuoPresentationCoordinator<TestTarget>(pose: .closed, wide: false, timing: .immediate)
        closed.open(.remote)
        #expect(closed.cardTarget == .remote)
        #expect(closed.sheetTarget == nil)
        #expect(closed.panelTarget == nil)

        let wide = DuoPresentationCoordinator<TestTarget>(pose: .wide, wide: true, timing: .immediate)
        wide.open(.remote)
        #expect(wide.panelTarget == .remote)
        #expect(wide.sheetTarget == nil)
        #expect(wide.cardTarget == nil)
    }

    @Test func toggleIfActiveClosesExistingTarget() {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .wide, wide: true, timing: .immediate)
        coordinator.open(.remote, toggleIfActive: true)
        #expect(coordinator.panelTarget == .remote)

        coordinator.open(.remote, toggleIfActive: true)
        #expect(coordinator.panelTarget == nil)
        #expect(coordinator.activeTarget == nil)
    }

    private func waitUntil(
        timeout: Duration = .seconds(2),
        condition: @MainActor () -> Bool
    ) async throws {
        let clock = ContinuousClock()
        let deadline = clock.now + timeout
        while !condition(), clock.now < deadline {
            try await Task.sleep(for: .milliseconds(5))
        }
    }

    @Test func dismissFirstReplacesInPageTargetAfterDelay() async throws {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .wide, wide: true, timing: fastTiming)
        coordinator.open(.remote)
        #expect(coordinator.panelTarget == .remote)

        coordinator.open(.history, dismissFirst: true)
        #expect(coordinator.panelTarget == nil)

        try await waitUntil { coordinator.panelTarget == .history }
        #expect(coordinator.panelTarget == .history)
    }

    @Test func replacingSheetWaitsForDismissAndPromotesViaOnDismiss() {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .tall, wide: false, timing: fastTiming)
        coordinator.open(.remote)
        #expect(coordinator.sheetTarget == .remote)

        coordinator.open(.history)
        #expect(coordinator.sheetTarget == nil)
        #expect(coordinator.pendingTarget == .history)

        coordinator.onSheetDismissed()
        #expect(coordinator.pendingTarget == nil)
        #expect(coordinator.sheetTarget == .history)
    }

    @Test func tallToWideHandoffCarriesMappedEpisodeViaOnDismiss() {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .tall, wide: false, timing: fastTiming)
        coordinator.open(.episode1)

        var stepped: TestTarget = .episode1
        stepped = .episode2

        coordinator.syncLayout(pose: .wide, wide: true) { target in
            target == .episode1 ? stepped : target
        }

        #expect(coordinator.sheetTarget == nil)
        #expect(coordinator.pendingTarget == .episode2)

        coordinator.onSheetDismissed()
        #expect(coordinator.panelTarget == .episode2)
        #expect(coordinator.pendingTarget == nil)
    }

    @Test func cancelTasksClearsPendingTargetSoSamePoseLayoutNeverWedges() {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .tall, wide: false, timing: fastTiming)
        coordinator.open(.remote)
        coordinator.syncLayout(pose: .closed, wide: false)
        #expect(coordinator.pendingTarget == .remote)
        #expect(coordinator.activeTarget == .remote)

        coordinator.cancelTasks()
        #expect(coordinator.pendingTarget == nil)
        #expect(coordinator.activeTarget == nil)

        coordinator.syncLayout(pose: .closed, wide: false)
        coordinator.open(.remote, toggleIfActive: true)
        #expect(coordinator.cardTarget == .remote)
    }

    @Test func tallToWidePromotesViaFallbackTimerIfOnDismissDropped() async throws {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .tall, wide: false, timing: fastTiming)
        coordinator.open(.history)

        coordinator.syncLayout(pose: .wide, wide: true)
        #expect(coordinator.sheetTarget == nil)
        #expect(coordinator.panelTarget == nil)

        try await waitUntil { coordinator.panelTarget == .history }
        #expect(coordinator.panelTarget == .history)
        #expect(coordinator.pendingTarget == nil)
    }

    @Test func rapidTallToWideToTallReversalRestoresSheetCleanly() async throws {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .tall, wide: false, timing: fastTiming)
        coordinator.open(.history)

        coordinator.syncLayout(pose: .wide, wide: true)
        coordinator.syncLayout(pose: .tall, wide: false)
        coordinator.onSheetDismissed()

        try await waitUntil { coordinator.sheetTarget == .history }
        #expect(coordinator.sheetTarget == .history)
        #expect(coordinator.panelTarget == nil)
        #expect(coordinator.cardTarget == nil)
    }

    @Test func closedAndWideHandOffSynchronouslyWithoutDelay() {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .closed, wide: false, timing: fastTiming)
        coordinator.open(.history)
        #expect(coordinator.cardTarget == .history)

        coordinator.syncLayout(pose: .wide, wide: true)
        #expect(coordinator.cardTarget == nil)
        #expect(coordinator.panelTarget == .history)

        coordinator.syncLayout(pose: .closed, wide: false)
        #expect(coordinator.panelTarget == nil)
        #expect(coordinator.cardTarget == .history)
    }

    @Test func wideToTallPromotesSheetAfterSettleDelay() async throws {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .wide, wide: true, timing: fastTiming)
        coordinator.open(.history)
        #expect(coordinator.panelTarget == .history)

        coordinator.syncLayout(pose: .tall, wide: false)
        #expect(coordinator.panelTarget == nil)
        #expect(coordinator.pendingTarget == .history)

        try await waitUntil { coordinator.sheetTarget == .history }
        #expect(coordinator.sheetTarget == .history)
        #expect(coordinator.pendingTarget == nil)
    }

    @Test func unsupportedSurfaceInDestinationLayoutClosesTarget() {
        let coordinator = DuoPresentationCoordinator<TestTarget>(
            pose: .closed,
            wide: false,
            timing: .immediate
        ) { target, pose, wide in
            if target == .season, pose == .wide, wide { return nil }
            return DuoPresentationCoordinator<TestTarget>.defaultSurface(for: target, pose: pose, wide: wide)
        }

        coordinator.open(.season)
        #expect(coordinator.cardTarget == .season)

        coordinator.syncLayout(pose: .wide, wide: true)
        #expect(coordinator.activeTarget == nil)
    }

    @Test func settingsMappingKeepsSheetAcrossTallAndWideAndHandsOffToClosed() {
        let coordinator = DuoPresentationCoordinator<TestTarget>(
            pose: .tall,
            wide: false,
            timing: fastTiming
        ) { _, pose, _ in
            pose == .closed ? .card : .sheet
        }

        coordinator.open(.remote)
        #expect(coordinator.sheetTarget == .remote)

        // Rotating Open Portrait <-> Open Landscape keeps Settings in `.sheet` untouched.
        coordinator.syncLayout(pose: .wide, wide: true)
        #expect(coordinator.sheetTarget == .remote)
        #expect(coordinator.pendingTarget == nil)

        // Folding into Closed Duo hands off to `ClosedBottomCard`.
        coordinator.syncLayout(pose: .closed, wide: false)
        #expect(coordinator.sheetTarget == nil)
        coordinator.onSheetDismissed()
        #expect(coordinator.cardTarget == .remote)
    }

    @Test func closeCancelsInFlightHandoffs() async throws {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .wide, wide: true, timing: fastTiming)
        coordinator.open(.history)
        coordinator.syncLayout(pose: .tall, wide: false)
        #expect(coordinator.pendingTarget == .history)

        coordinator.close()
        try await Task.sleep(for: .milliseconds(70))
        #expect(coordinator.activeTarget == nil)
    }

    @Test func duplicateSyncLayoutWithSamePoseAndWideDoesNotResetPendingHandoff() async throws {
        let coordinator = DuoPresentationCoordinator<TestTarget>(pose: .tall, wide: false, timing: fastTiming)
        coordinator.open(.history)
        coordinator.syncLayout(pose: .wide, wide: true)
        #expect(coordinator.pendingTarget == .history)

        try await Task.sleep(for: .milliseconds(15))
        // Duplicate same-frame callback with unchanged (pose, wide) should be a no-op
        // and let the original handoff timer finish.
        coordinator.syncLayout(pose: .wide, wide: true)
        try await waitUntil { coordinator.panelTarget == .history }
        #expect(coordinator.panelTarget == .history)
        #expect(coordinator.pendingTarget == nil)
    }
}
