import Core
import SwiftUI

/// The full-screen welcome (Final · D · Stage): a full-bleed opening styled
/// like `SignedOutScreen`, then the server's steps one at a time, each saving
/// as it goes (`WelcomeCoverStage`). The top row and the foot are the steps'
/// bars (`safeAreaBar`, each holding its controls), so their scroll views
/// fade under both with the system's soft edge, and one horizontal grid runs
/// through the row, the step and the foot in every pose.
///
/// Its state lives in the run (`WelcomeRun`), made once where the cover is
/// presented; the search lives in its own model, so typing never redraws
/// this view. The cover holds what the stage and the overlays over it share:
/// the art the ground follows, the offline state and the rails' scroll guard.
struct WelcomeCover: View {
    let run: WelcomeRun
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var focusArt: WelcomeArt?
    @State private var railScrollGuard = WelcomeRailScrollGuard()
    @State private var isOffline = false

    private var session: WelcomeSession { run.session }

    var body: some View {
        WelcomeCoverStage(run: run, art: activeArt, isOffline: isOffline, onArt: setArt, onClose: onClose)
            .ignoresSafeArea(.container, edges: ignoredSides)
            .overlay(alignment: .topLeading) {
                if session.flow.isOpening, session.welcome != nil || (!session.failed && run.startPart == nil) {
                    FloatingWordmark()
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        .ignoresSafeArea(.container, edges: .top)
                        .transition(.opacity)
                }
            }
            .welcomeCardOverlays(run: run, onArt: setArt)
            .overlay {
                ToastOverlay(
                    center: run.toast,
                    horizontalPadding: WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide),
                    wideAlignment: .trailing,
                    fillsClosedWidth: true
                )
                .ignoresSafeArea(.container, edges: ignoredSides)
            }
            .environment(\.toastCenter, run.toast)
            .environment(\.pageGroundSource, PageGroundSource(pageInk))
            .environment(\.welcomeRailScrollGuard, railScrollGuard)
            // A full-screen cover over the tabs: no vertical bar to clear.
            .environment(\.drawsSideBar, false)
            .preferredColorScheme(.dark)
            .onChange(of: session.flow.part) { run.search.reset() }
            .task {
                async let opened: Void = model.welcomeOpened()
                async let loaded: Void = session.load(model: model)
                async let services: Void = run.settings.loadServices(model)
                _ = await (opened, loaded, services)
            }
            .task {
                for await offline in WelcomeOfflineBanner.offlineStream() {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                        isOffline = offline
                    }
                }
            }
    }

    /// Open wide and closed upright the stage runs under the side bars,
    /// full bleed; held tall the bars are at the top and foot, and closed on
    /// its side the safe area keeps the step off the camera.
    private var ignoredSides: Edge.Set {
        switch pose {
        case .tall: []
        case .wide: kitWide ? .horizontal : []
        case .closed: .horizontal
        }
    }

    // MARK: Ground

    private var activeArt: WelcomeArt {
        let top = WelcomeArt(backdrop: session.top?.backdrop ?? "", color: session.top?.backdropColor)
        if session.flow.isOpening || session.flow.part == .services { return top }
        return focusArt ?? top
    }

    private var pageInk: Color {
        let hex = activeArt.color ?? ""
        return hex.isEmpty ? Color(.ground) : Color(ink: hex)
    }

    private func setArt(_ art: WelcomeArt) {
        focusArt = art
    }
}
