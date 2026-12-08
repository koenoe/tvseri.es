import Foundation
import SwiftUI

/// Cold-launch splash overlay ("Simple Fade"): solid `Ground` (`#1c2223`),
/// soft brand cyan/pink radial wash, and the centred `BrandWordmark` fading
/// gently in and cleanly out straight into Home without waiting on network
/// requests. Never re-triggers on warm foreground resumes.
struct LaunchSplashOverlay: View {
    let onFinished: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var wordmarkOpacity: Double = 0
    @State private var overlayOpacity: Double = 1
    @State private var isDismissing = false

    static var shouldShowOnLaunch: Bool {
        let env = ProcessInfo.processInfo.environment
        let args = ProcessInfo.processInfo.arguments
        let automationFlags = ["-TVSDemo", "-TVSOpenSeries", "-TVSOpenSheet", "-TVSOpenEpisode"]
        return env["XCTestConfigurationFilePath"] == nil && !automationFlags.contains { args.contains($0) }
    }

    var body: some View {
        ZStack {
            Color(.ground)

            RadialGradient(
                colors: [Color.cyan.opacity(0.11), .clear],
                center: .topLeading,
                startRadius: 0,
                endRadius: pose == .wide ? 620 : 420
            )
            .opacity(wordmarkOpacity)

            RadialGradient(
                colors: [Color.pink.opacity(0.11), .clear],
                center: .bottomTrailing,
                startRadius: 0,
                endRadius: pose == .wide ? 620 : 420
            )
            .opacity(wordmarkOpacity)

            Image("BrandWordmark")
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(height: pose == .wide ? 34 : 28)
                .foregroundStyle(.white)
                .opacity(wordmarkOpacity)
        }
        .ignoresSafeArea(.all)
        .opacity(overlayOpacity)
        .allowsHitTesting(!isDismissing)
        .accessibilityHidden(true)
        .task {
            await runSequence()
        }
    }

    private func runSequence() async {
        if reduceMotion {
            wordmarkOpacity = 1
            try? await Task.sleep(for: .milliseconds(100))
            guard !Task.isCancelled else { return }
            isDismissing = true
            withAnimation(.easeOut(duration: 0.15)) {
                overlayOpacity = 0
            }
            try? await Task.sleep(for: .milliseconds(160))
            guard !Task.isCancelled else { return }
            onFinished()
            return
        }

        withAnimation(.easeOut(duration: 0.24)) {
            wordmarkOpacity = 1
        }
        try? await Task.sleep(for: .milliseconds(480))
        guard !Task.isCancelled else { return }
        isDismissing = true
        withAnimation(.easeOut(duration: 0.26)) {
            overlayOpacity = 0
        }
        try? await Task.sleep(for: .milliseconds(270))
        guard !Task.isCancelled else { return }
        onFinished()
    }
}
