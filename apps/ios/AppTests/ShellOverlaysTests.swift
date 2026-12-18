import Core
import SwiftUI
import Testing
@testable import tvseries

/// A tab tap closes whatever hangs over the tabs (owner, 12 Dec: with
/// Settings open, a tap on Home left Settings open over Home).
@MainActor
struct ShellOverlaysTests {
    /// Every pose and form, every tab, tapped while on show or not, and every
    /// overlay the shell holds, half the time with Search open beside it
    /// and Settings deep in a section: after the tap and the overlay's own
    /// close, nothing is up, and Settings opens next at its list.
    @Test func aTabTapClosesEveryOverlayAndSettingsOpensAfreshAfter() throws {
        let model = DemoServices.model(.signedIn)
        var random = SeededGenerator(seed: 0x7AB5_0001)
        let forms: [(Pose, Bool)] = [(.closed, false), (.tall, false), (.wide, false), (.wide, true)]
        for (pose, wide) in forms {
            for tab in [AppTab.home, .discover, .library] {
                for overlay in ["settings", "history"] {
                    for _ in 0..<20 {
                        let finishing = Finishing()
                        let overlays = OverlayPresenter<ShellSheet>(transitions: finishing.transitions)
                        overlays.syncLayout(pose: pose, wide: wide)
                        let search = SearchState(defaults: try #require(UserDefaults(suiteName: "shell-overlays-\(UUID().uuidString)")))
                        let place = SettingsPlace()
                        let target: ShellSheet = if overlay == "settings" {
                            .settings
                        } else {
                            .series(.history(SeriesOverlayTarget(
                                page: SeriesPage(id: 1, region: "US", model: model),
                                fallbackSeries: Series.placeholder(ground: "", id: 1)
                            )))
                        }
                        overlays.open(target)
                        let label = "\(pose) wide \(wide) \(tab) \(overlay)"
                        try #require(overlays.activeTarget == target, "\(label): didn't open")
                        if overlays.sheetTarget != nil, Bool.random(using: &random) { overlays.sheetDidAppear() }
                        if overlay == "settings" {
                            place.navigation.open(SettingsSection.allCases.randomElement(using: &random) ?? .profile)
                        }
                        if Bool.random(using: &random) { search.open(focus: false) }

                        ShellOverlays.tabTapped(search: search, overlays: overlays)
                        overlays.sheetDidDismiss()
                        finishing.finish()

                        #expect(overlays.activeTarget == nil, "\(label): \(String(describing: overlays.activeTarget)) still up after the tap")
                        #expect(!search.isOpen, "\(label): Search still open")
                        ShellOverlays.openSettings(at: nil, place: place, search: search, overlays: overlays, reduceMotion: false)
                        #expect(overlays.activeTarget == .settings, "\(label): Settings didn't open after the tap")
                        #expect(place.navigation == SettingsNavigation(), "\(label): Settings opened at \(place.navigation), not its list")
                    }
                }
            }
        }
    }

    /// Home's sync note asks for a card: Settings opens on Connected apps
    /// with that card asked for, Search closed first, and the next plain
    /// opening asks for none.
    @Test func aCardAskedForOpensSettingsOnItAndOnlyOnce() throws {
        let overlays = OverlayPresenter<ShellSheet>(transitions: Finishing().transitions)
        overlays.syncLayout(pose: .closed, wide: false)
        let search = SearchState(defaults: try #require(UserDefaults(suiteName: "shell-overlays-\(UUID().uuidString)")))
        search.open(focus: false)
        let place = SettingsPlace()

        ShellOverlays.openSettings(at: .connectedApps, connectedApp: "netflix", place: place, search: search, overlays: overlays, reduceMotion: false)
        #expect(overlays.activeTarget == .settings)
        #expect(!search.isOpen)
        #expect(place.navigation.page(split: false) == .section(.connectedApps))
        #expect(place.navigation.askedApp == "netflix")

        ShellOverlays.openSettings(at: .connectedApps, place: place, search: search, overlays: overlays, reduceMotion: false)
        #expect(place.navigation.askedApp == nil)
    }

    /// iOS can draw the card in the very moment it's asked for, and the card
    /// reads Settings' place: nothing holds that open meanwhile (1.0 (78),
    /// 18 Dec, open wide: an exclusivity abort at every tap on Settings).
    @Test(arguments: [(Pose.closed, false), (.tall, false), (.wide, true)])
    func theCardMayReadSettingsPlaceAsItOpens(_ pose: Pose, _ wide: Bool) throws {
        let overlays = OverlayPresenter<ShellSheet>(transitions: Finishing().transitions)
        overlays.syncLayout(pose: pose, wide: wide)
        let search = SearchState(defaults: try #require(UserDefaults(suiteName: "shell-overlays-\(UUID().uuidString)")))
        let place = SettingsPlace()
        var read: SettingsNavigation?
        withObservationTracking {
            _ = overlays.activeTarget
        } onChange: {
            MainActor.assumeIsolated { read = place.navigation }
        }
        ShellOverlays.openSettings(at: .passkeys, place: place, search: search, overlays: overlays, reduceMotion: false)
        #expect(read?.page(split: false) == .section(.passkeys), "the card drew before its place was set")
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
