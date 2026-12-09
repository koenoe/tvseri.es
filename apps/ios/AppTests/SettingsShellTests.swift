import Core
import SwiftUI
import Testing
@testable import tvseries

/// Settings as the shell presents it: a modal in every pose (the bar-clearing
/// card closed, the sheet held tall, the full-width card open wide), and ×
/// closing it back to whatever it was opened over.
@MainActor
struct SettingsShellTests {
    @Test(arguments: [
        (Pose.closed, false, DuoPresentationSurface.card),
        (.tall, false, .sheet),
        (.wide, true, .panel),
    ])
    func settingsIsAModalInEveryPose(_ pose: Pose, _ wide: Bool, _ surface: DuoPresentationSurface) {
        #expect(ShellSheet.settings.surface(pose: pose, wide: wide) == surface)
        #expect(ShellSheet.settings.wideForm == .modal)
    }

    @Test(arguments: [(Pose.closed, false), (.tall, false), (.wide, true)])
    func closeLeavesNothingOverTheScreenItOpenedFrom(_ pose: Pose, _ wide: Bool) {
        var finishes: [@MainActor () -> Void] = []
        let presenter = OverlayPresenter<ShellSheet>(transitions: OverlayTransitions { _, change, done in
            change()
            if let done { finishes.append(done) }
        })
        presenter.syncLayout(pose: pose, wide: wide)
        presenter.open(.settings)
        if pose == .tall { presenter.sheetDidAppear() }
        #expect(presenter.activeTarget == .settings)

        presenter.close()
        if pose == .tall { presenter.sheetDidDismiss() }
        finishes.forEach { $0() }

        #expect(presenter.activeTarget == nil)
        #expect(!presenter.isDismissing)
    }

    /// Each opening starts at the list, wherever the last one was left.
    @Test func everyOpeningStartsAtTheList() {
        var navigation = SettingsNavigation()
        navigation.open(.yourData)
        navigation = SettingsNavigation()

        #expect(navigation.page(split: false) == nil)
        #expect(navigation.leading(split: false) == .close)
    }
}
