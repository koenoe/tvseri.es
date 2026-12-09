import Artwork
import Core
import Foundation
import SwiftUI

/// Cold-launch splash overlay ("Simple Fade", `tvseries-ios-splash-explorations.html`;
/// DESIGN.md, Cold launch & splash): solid `Ground` (`#1c2223`), staggered
/// elliptical cyan `(28%, 34%)` and pink `(74%, 70%)` washes blooming
/// part-way (the fade carries them out), and the centred `BrandWordmark` scaling
/// in (`0.97 → 1.0` over `280 ms`) while Home prewarms above-the-fold artwork
/// into Kingfisher's memory cache (`660 ms` min beat, `920 ms` ceiling), then
/// fading straight out (`220 ms`; `150 ms` under Reduce Motion) into Home.
/// Never re-triggers on warm resumes.
struct LaunchSplashOverlay: View {
    let onFinished: () -> Void

    @Environment(AppModel.self) private var model: AppModel?
    @Environment(\.displayScale) private var displayScale
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var cyanOpacity: Double = 0
    @State private var cyanScale: CGFloat = 0.90
    @State private var pinkOpacity: Double = 0
    @State private var pinkScale: CGFloat = 0.90
    @State private var wordmarkOpacity: Double = 0
    @State private var wordmarkScale: CGFloat = 0.97
    @State private var overlayOpacity: Double = 1
    @State private var isDismissing = false

    static var shouldShowOnLaunch: Bool {
        let env = ProcessInfo.processInfo.environment
        let args = ProcessInfo.processInfo.arguments
        let automationFlags = ["-TVSDemo", "-TVSOpenSeries", "-TVSOpenSheet", "-TVSOpenEpisode"]
        return env["XCTestConfigurationFilePath"] == nil && !automationFlags.contains { args.contains($0) }
    }

    var body: some View {
        let wordmarkHeight: CGFloat = switch pose {
        case .wide: 50
        case .tall: 45
        case .closed: 42
        }

        ZStack {
            Color(.ground)

            GeometryReader { proxy in
                ZStack {
                    ellipticalGlow(
                        color: .cyan,
                        center: UnitPoint(x: 0.28, y: 0.34),
                        radiusXFraction: 0.60,
                        radiusYFraction: 0.55,
                        pulseScale: cyanScale,
                        in: proxy.size
                    )
                    .opacity(cyanOpacity)

                    ellipticalGlow(
                        color: .pink,
                        center: UnitPoint(x: 0.74, y: 0.70),
                        radiusXFraction: 0.55,
                        radiusYFraction: 0.55,
                        pulseScale: pinkScale,
                        in: proxy.size
                    )
                    .opacity(pinkOpacity)
                }
                .frame(width: proxy.size.width, height: proxy.size.height)
            }

            Image("BrandWordmark")
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(height: wordmarkHeight)
                .foregroundStyle(.white)
                .shadow(color: .black.opacity(0.25), radius: 8, y: 2)
                .scaleEffect(wordmarkScale)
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

    private func ellipticalGlow(
        color: Color,
        center: UnitPoint,
        radiusXFraction: CGFloat,
        radiusYFraction: CGFloat,
        peakOpacity: Double = 0.17,
        pulseScale: CGFloat,
        in size: CGSize
    ) -> some View {
        let rx = size.width * radiusXFraction
        let ry = size.height * radiusYFraction
        let base = max(rx, ry, 1)
        return Circle()
            .fill(
                RadialGradient(
                    stops: [
                        .init(color: color.opacity(peakOpacity), location: 0),
                        .init(color: color.opacity(0), location: 0.70),
                    ],
                    center: .center,
                    startRadius: 0,
                    endRadius: base
                )
            )
            .frame(width: base * 2, height: base * 2)
            .scaleEffect(x: (rx / base) * pulseScale, y: (ry / base) * pulseScale)
            .position(x: size.width * center.x, y: size.height * center.y)
    }

    private func runSequence() async {
        let clock = ContinuousClock()
        let started = clock.now
        let minHold = Self.minBeat
        let maxDeadline = started.advanced(by: Self.ceiling)

        let prewarmTask = Task { @MainActor in
            await prewarm(until: maxDeadline, clock: clock)
        }
        defer { prewarmTask.cancel() }

        if reduceMotion {
            cyanOpacity = 1
            cyanScale = 1
            pinkOpacity = 1
            pinkScale = 1
            wordmarkOpacity = 1
            wordmarkScale = 1

            await prewarmTask.value
            let minRemaining = clock.now.duration(to: started.advanced(by: minHold))
            if minRemaining > .zero {
                try? await Task.sleep(for: minRemaining)
            }
            guard !Task.isCancelled else { return }

            isDismissing = true
            withAnimation(.easeOut(duration: 0.15)) {
                overlayOpacity = 0
            }
            try? await Task.sleep(for: .milliseconds(150))
            guard !Task.isCancelled else { return }
            onFinished()
            return
        }

        // Let iOS hand off UILaunchScreen onto frame 1 before starting pulses.
        try? await Task.sleep(for: .milliseconds(60))
        guard !Task.isCancelled else { return }

        withAnimation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.28)) {
            wordmarkOpacity = 1
            wordmarkScale = 1
        }
        // The washes keep their slow curves; within the beat they bloom part
        // way and turn back, and the overlay's fade carries them out.
        withAnimation(.easeInOut(duration: 0.90)) {
            cyanOpacity = 1
            cyanScale = 1.05
        }

        try? await Task.sleep(for: .milliseconds(160))
        guard !Task.isCancelled else { return }

        withAnimation(.easeInOut(duration: 0.90)) {
            pinkOpacity = 1
            pinkScale = 1.05
        }

        try? await Task.sleep(for: .milliseconds(300))
        guard !Task.isCancelled else { return }

        withAnimation(.easeInOut(duration: 1.15)) {
            cyanOpacity = 0
            cyanScale = 1.10
        }

        try? await Task.sleep(for: .milliseconds(100))
        guard !Task.isCancelled else { return }

        withAnimation(.easeInOut(duration: 1.15)) {
            pinkOpacity = 0
            pinkScale = 1.10
        }

        await prewarmTask.value
        let minRemaining = clock.now.duration(to: started.advanced(by: minHold))
        if minRemaining > .zero {
            try? await Task.sleep(for: minRemaining)
        }
        guard !Task.isCancelled else { return }

        isDismissing = true
        withAnimation(.easeOut(duration: 0.22)) {
            overlayOpacity = 0
        }
        try? await Task.sleep(for: .milliseconds(220))
        guard !Task.isCancelled else { return }
        onFinished()
    }

    /// The shortest the splash holds, so it never flickers (DESIGN.md).
    static let minBeat: Duration = .milliseconds(660)
    /// The longest it waits for Home's answer and artwork (DESIGN.md).
    static let ceiling: Duration = .milliseconds(920)

    private func prewarm(until deadline: ContinuousClock.Instant, clock: ContinuousClock) async {
        guard let model else { return }

        var home = await model.restore(.home)
        var me = model.phase == .signedIn ? model.homeViewer.resolvedHomeMe(model: model) : nil

        let needsHome = home == nil
        let needsMe = model.phase == .signedIn && me == nil
        if needsHome || needsMe {
            let budget = clock.now.duration(to: deadline)
            if budget > .zero {
                await waitUpTo(budget) {
                    async let homeFetch: Void = {
                        if needsHome { _ = try? await model.load(.home) }
                    }()
                    async let meFetch: Void = {
                        if needsMe { await model.homeViewer.load(model: model) }
                    }()
                    _ = await (homeFetch, meFetch)
                }
                home = model.cached(.home)
                if model.phase == .signedIn {
                    me = model.homeViewer.resolvedHomeMe(model: model)
                }
            }
        }

        let critical = LaunchSplashPrewarm.criticalItems(home: home, me: me, pose: pose, displayScale: displayScale)
        let background = LaunchSplashPrewarm.backgroundItems(home: home, me: me, pose: pose, displayScale: displayScale)
        if !background.isEmpty {
            let scale = displayScale
            Task(priority: .utility) {
                await ArtworkCache.warm(background, displayScale: scale, timeout: .seconds(4))
            }
        }

        let warmBudget = clock.now.duration(to: deadline)
        if !critical.isEmpty, warmBudget > .zero {
            await ArtworkCache.warm(critical, displayScale: displayScale, timeout: warmBudget)
        }
    }

    @MainActor
    private func waitUpTo(_ budget: Duration, work: @escaping @MainActor () async -> Void) async {
        await withCheckedContinuation { continuation in
            var resumed = false
            let resumeOnce: @MainActor () -> Void = {
                guard !resumed else { return }
                resumed = true
                continuation.resume()
            }
            let timer = Task { @MainActor in
                try? await Task.sleep(for: budget)
                resumeOnce()
            }
            Task { @MainActor in
                await work()
                timer.cancel()
                resumeOnce()
            }
        }
    }
}

/// Selects above-the-fold Home hero artwork to warm during the cold-launch
/// splash so memory-hit rendering bypasses the 600 ms fade-in on reveal.
enum LaunchSplashPrewarm {
    static func criticalItems(home: Home?, me: HomeMe?, pose: Pose, displayScale: CGFloat) -> [ArtworkWarmItem] {
        var items: [ArtworkWarmItem] = []

        if let slide = home?.sections(for: me).first(where: { $0.kind == .spotlight })?.items.first {
            appendSlideArtwork(slide, pose: pose, displayScale: displayScale, into: &items)
        }

        if let head = me?.continueWatching?.items.first {
            let backdropURL = !head.backdrop.isEmpty ? head.backdrop : head.poster
            append(backdropURL, slot: .card, pose: pose, displayScale: displayScale, into: &items)
            append(head.logo, slot: .logo, pose: pose, displayScale: displayScale, into: &items)
        }

        return items
    }

    static func backgroundItems(home: Home?, me: HomeMe?, pose: Pose, displayScale: CGFloat) -> [ArtworkWarmItem] {
        var items: [ArtworkWarmItem] = []

        if let slide1 = home?.sections(for: me).first(where: { $0.kind == .spotlight })?.items.dropFirst().first {
            appendSlideArtwork(slide1, pose: pose, displayScale: displayScale, into: &items)
        }

        if let continueItems = me?.continueWatching?.items {
            for item in continueItems.dropFirst().prefix(3) {
                append(item.poster, slot: .poster, pose: pose, displayScale: displayScale, into: &items)
            }
        }

        if let topPicks = home?.sections(for: me).first(where: { $0.kind == .topPicks })?.items.prefix(6) {
            for tile in topPicks {
                append(tile.poster, slot: .poster, pose: pose, displayScale: displayScale, into: &items)
            }
        }

        return items
    }

    private static func appendSlideArtwork(
        _ slide: Home.Tile,
        pose: Pose,
        displayScale: CGFloat,
        into items: inout [ArtworkWarmItem]
    ) {
        append(slide.backdrop, slot: .hero, pose: pose, displayScale: displayScale, into: &items)
        if !slide.backdrop.isEmpty {
            append(HeroShade.ambientSource(slide.backdrop), slot: .ambient, pose: pose, displayScale: displayScale, into: &items)
        }
        append(slide.logo, slot: .logo, pose: pose, displayScale: displayScale, into: &items)
    }

    private static func append(
        _ urlString: String,
        slot: DecodeSlot,
        pose: Pose,
        displayScale: CGFloat,
        into items: inout [ArtworkWarmItem]
    ) {
        guard let url = Picture.address(urlString, slot: slot, pose: pose, displayScale: displayScale) else { return }
        items.append(ArtworkWarmItem(url: url, slot: slot))
    }
}
