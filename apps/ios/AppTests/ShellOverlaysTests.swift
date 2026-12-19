import Core
import SwiftUI
import Testing
@testable import tvseries

/// A tab tap closes whatever hangs over the tabs (owner, 12 Dec: with a card
/// open, a tap on Home left it open over Home).
@MainActor
struct ShellOverlaysTests {
    /// Every pose and form, half the time with Search open beside it: after
    /// the tap and the overlay's own close, nothing is up.
    @Test func aTabTapClosesEveryOverlay() throws {
        let model = DemoServices.model(.signedIn)
        var random = SeededGenerator(seed: 0x7AB5_0001)
        for (pose, wide) in [(Pose.closed, false), (.tall, false), (.wide, false), (.wide, true)] {
            for _ in 0..<60 {
                let finishing = Finishing()
                let overlays = OverlayPresenter<ShellSheet>(transitions: finishing.transitions)
                overlays.syncLayout(pose: pose, wide: wide)
                let search = SearchState(defaults: try #require(UserDefaults(suiteName: "shell-overlays-\(UUID().uuidString)")))
                let target = ShellSheet.series(.history(SeriesOverlayTarget(
                    page: SeriesPage(id: 1, region: "US", model: model),
                    fallbackSeries: Series.placeholder(ground: "", id: 1)
                )))
                overlays.open(target)
                let label = "\(pose) wide \(wide)"
                try #require(overlays.activeTarget == target, "\(label): didn't open")
                if overlays.sheetTarget != nil, Bool.random(using: &random) { overlays.sheetDidAppear() }
                if Bool.random(using: &random) { search.open(focus: false) }

                ShellOverlays.tabTapped(search: search, overlays: overlays)
                overlays.sheetDidDismiss()
                finishing.finish()

                #expect(overlays.activeTarget == nil, "\(label): \(String(describing: overlays.activeTarget)) still up after the tap")
                #expect(!search.isOpen, "\(label): Search still open")
            }
        }
    }

    /// Holds each close's completion until `finish()`, as SwiftUI does until
    /// the removal's animation is done.
    @MainActor
    private final class Finishing {
        var pending: [@MainActor () -> Void] = []

        var transitions: OverlayTransitions {
            OverlayTransitions { _, change, done in
                change()
                if let done { self.pending.append(done) }
            }
        }

        func finish() {
            while !pending.isEmpty {
                let done = pending
                pending = []
                done.forEach { $0() }
            }
        }
    }
}
