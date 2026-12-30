import Core
import SwiftUI

extension View {
    /// The offline page in place of this one while it has nothing to draw
    /// and the phone has no connection. It tries again by itself, and the
    /// page comes in under it as it fades.
    func offlinePage(
        _ isOffline: Bool,
        needing page: LocalizedStringResource,
        wordmark: Bool = false,
        retry: @escaping () async -> Void
    ) -> some View {
        modifier(OfflineCover(isOffline: isOffline, page: page, wordmark: wordmark, retry: retry))
    }
}

extension EnvironmentValues {
    /// The answer has landed and the offline page is leaving.
    @Entry var backOnline = false
}

private struct OfflineCover: ViewModifier {
    let isOffline: Bool
    let page: LocalizedStringResource
    let wordmark: Bool
    let retry: () async -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The cover is up, a moment longer than `isOffline`: it leaves in two
    /// steps, and a view on its way out takes no more changes.
    @State private var covered = false
    @State private var leaving = false

    func body(content: Content) -> some View {
        // Never a Group: it hands the overlay to each branch, so the page
        // landing made the cover anew, on another still.
        ZStack {
            if isOffline {
                Color(.ground).ignoresSafeArea()
            } else {
                content
            }
        }
        // Over the page, never beside it: the page that lands lays out as
        // if the cover weren't there.
        .overlay {
            ZStack {
                if isOffline || covered {
                    OfflinePage(page: page, wordmark: wordmark, retry: retry)
                        // One picture as it fades: layer by layer, the
                        // scrims went before the still.
                        .compositingGroup()
                        .environment(\.backOnline, leaving)
                        .allowsHitTesting(!leaving)
                        .accessibilityHidden(leaving)
                        .transition(.asymmetric(insertion: .identity, removal: .opacity))
                }
            }
        }
        .onChange(of: isOffline, initial: true) { wasOffline, isOffline in
            if isOffline {
                covered = true
                leaving = false
            } else if wasOffline {
                leave()
            }
        }
    }

    /// The words go and the lights come up, then the page shows through;
    /// with Reduce Motion it's the one fade.
    private func leave() {
        AccessibilityNotification.ScreenChanged().post()
        AccessibilityNotification.Announcement(String(localized: .backOnline)).post()
        withAnimation(reduceMotion ? nil : .easeOut(duration: 0.3)) {
            leaving = true
        } completion: {
            // The connection went again meanwhile: the cover stays.
            guard leaving else { return }
            withAnimation(.easeOut(duration: 0.35)) { covered = false }
        }
    }
}

/// Picks the still and tries again: when the network changes, when the app
/// comes back to the front, and every 30 seconds while there's a connection
/// that doesn't answer yet.
private struct OfflinePage: View {
    let page: LocalizedStringResource
    let wordmark: Bool
    let retry: () async -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scenePhase
    @State private var turn = SceneDeck.next(.offline, count: AppScenes.bundledFallback.offline.stills.count, defaults: AppLaunch.defaults)
    @State private var busy = false

    var body: some View {
        let scene = model.scenes.offline
        let stills = scene.stills.isEmpty ? AppScenes.bundledFallback.offline.stills : scene.stills
        Group {
            let screen = OfflineScreen(scene: scene, still: stills[turn % stills.count], page: page, busy: busy) {
                Task { await tryAgain() }
            }
            if wordmark {
                screen.floatingWordmark()
            } else {
                screen
            }
        }
        .task { await tryWhenTheNetworkChanges() }
        .task { await tryEveryHalfMinute() }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { Task { await tryAgain() } }
        }
    }

    private func tryWhenTheNetworkChanges() async {
        for await usable in Connection.changes() where usable {
            await tryAgain()
        }
    }

    private func tryEveryHalfMinute() async {
        while (try? await Task.sleep(for: .seconds(30))) != nil {
            // Without a path it can only fail at once, and flash the button.
            if Connection.isUsable { await tryAgain() }
        }
    }

    private func tryAgain() async {
        guard !busy else { return }
        busy = true
        // Its own task: the answer takes this page away, and the rest of the
        // load (the member's rows) must outlive it.
        await Task { await retry() }.value
        busy = false
    }
}
