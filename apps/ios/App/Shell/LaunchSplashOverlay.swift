import Artwork
import Core
import Foundation
import SwiftUI

/// Cold-launch splash overlay ("Simple Fade", `Splash 2 · Wordmark.html`):
/// solid `Ground` (`#1c2223`), the mockup's centred elliptical cyan `(28%, 34%)`
/// and pink `(74%, 70%)` washes, and the centred `BrandWordmark` gently scaling
/// in (`0.96 -> 1.0`) while Home prewarms above-the-fold artwork into
/// Kingfisher's memory cache (bounded at `850 ms` so slow/offline launches
/// never stall), then fading cleanly into Home. Never re-triggers on warm
/// foreground resumes.
struct LaunchSplashOverlay: View {
    let onFinished: () -> Void

    @Environment(AppModel.self) private var model: AppModel?
    @Environment(\.displayScale) private var displayScale
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var glowOpacity: Double = 0
    @State private var wordmarkOpacity: Double = 0
    @State private var wordmarkScale: CGFloat = 0.96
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

            GeometryReader { proxy in
                ZStack {
                    ellipticalGlow(
                        color: .cyan,
                        center: UnitPoint(x: 0.28, y: 0.34),
                        radiusXFraction: 0.60,
                        radiusYFraction: 0.55,
                        in: proxy.size
                    )
                    ellipticalGlow(
                        color: .pink,
                        center: UnitPoint(x: 0.74, y: 0.70),
                        radiusXFraction: 0.55,
                        radiusYFraction: 0.55,
                        in: proxy.size
                    )
                }
                .opacity(glowOpacity)
            }

            Image("BrandWordmark")
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(height: pose == .wide ? 36 : 30)
                .foregroundStyle(.white)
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
        in size: CGSize
    ) -> some View {
        let rx = size.width * radiusXFraction
        let ry = size.height * radiusYFraction
        let base = max(rx, ry, 1)
        return Circle()
            .fill(
                RadialGradient(
                    stops: [
                        .init(color: color.opacity(0.11), location: 0),
                        .init(color: color.opacity(0), location: 0.70),
                    ],
                    center: .center,
                    startRadius: 0,
                    endRadius: base
                )
            )
            .frame(width: base * 2, height: base * 2)
            .scaleEffect(x: rx / base, y: ry / base)
            .position(x: size.width * center.x, y: size.height * center.y)
    }

    private func runSequence() async {
        let clock = ContinuousClock()
        let started = clock.now
        let minHold: Duration = reduceMotion ? .milliseconds(120) : .milliseconds(500)
        let maxHold: Duration = reduceMotion ? .milliseconds(400) : .milliseconds(850)

        if reduceMotion {
            glowOpacity = 1
            wordmarkOpacity = 1
            wordmarkScale = 1
        } else {
            withAnimation(.easeOut(duration: 0.18)) {
                glowOpacity = 1
            }
            withAnimation(.timingCurve(0.2, 0.8, 0.2, 1, duration: 0.34)) {
                wordmarkOpacity = 1
                wordmarkScale = 1
            }
        }

        await prewarm(until: started.advanced(by: maxHold), clock: clock)
        guard !Task.isCancelled else { return }

        let minRemaining = clock.now.duration(to: started.advanced(by: minHold))
        if minRemaining > .zero {
            try? await Task.sleep(for: minRemaining)
        }
        guard !Task.isCancelled else { return }

        isDismissing = true
        if reduceMotion {
            withAnimation(.easeOut(duration: 0.15)) {
                overlayOpacity = 0
            }
            try? await Task.sleep(for: .milliseconds(160))
        } else {
            withAnimation(.easeOut(duration: 0.24)) {
                overlayOpacity = 0
                wordmarkScale = 1.01
            }
            try? await Task.sleep(for: .milliseconds(250))
        }
        guard !Task.isCancelled else { return }
        onFinished()
    }

    private func prewarm(until deadline: ContinuousClock.Instant, clock: ContinuousClock) async {
        guard let model else { return }

        var home = model.stored(.home)
        var me = model.phase == .signedIn ? model.homeViewer.resolvedHomeMe(model: model) : nil

        if home == nil {
            let budget = clock.now.duration(to: deadline)
            if budget > .zero {
                await raceWithTimeout(budget) {
                    _ = try? await model.load(.home)
                    if model.phase == .signedIn {
                        await model.homeViewer.load(model: model)
                    }
                }
                home = model.stored(.home)
                if model.phase == .signedIn {
                    me = model.homeViewer.resolvedHomeMe(model: model)
                }
            }
        } else if model.phase == .signedIn, me == nil {
            let budget = clock.now.duration(to: deadline)
            if budget > .zero {
                await raceWithTimeout(budget) {
                    await model.homeViewer.load(model: model)
                }
                me = model.homeViewer.resolvedHomeMe(model: model)
            }
        }

        let critical = LaunchSplashPrewarm.criticalItems(home: home, me: me, displayScale: displayScale)
        let background = LaunchSplashPrewarm.backgroundItems(home: home, me: me, displayScale: displayScale)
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

    private func raceWithTimeout(_ budget: Duration, work: @escaping @MainActor () async -> Void) async {
        let task = Task { @MainActor in
            await work()
        }
        let timeout = Task {
            try? await Task.sleep(for: budget)
            task.cancel()
        }
        await task.value
        timeout.cancel()
    }
}

/// Selects above-the-fold Home hero artwork to warm during the cold-launch
/// splash so memory-hit rendering bypasses the 600 ms fade-in on reveal.
enum LaunchSplashPrewarm {
    static func criticalItems(home: Home?, me: HomeMe?, displayScale: CGFloat) -> [ArtworkWarmItem] {
        var items: [ArtworkWarmItem] = []

        if let slide = home?.sections.first(where: { $0.kind == .spotlight })?.items.first {
            appendSlideArtwork(slide, displayScale: displayScale, into: &items)
        }

        if let head = me?.continueWatching?.items.first {
            let backdropURL = !head.backdrop.isEmpty ? head.backdrop : head.poster
            append(backdropURL, slot: .card, displayScale: displayScale, into: &items)
            append(head.logo, slot: .logo, displayScale: displayScale, into: &items)
        }

        return items
    }

    static func backgroundItems(home: Home?, me: HomeMe?, displayScale: CGFloat) -> [ArtworkWarmItem] {
        var items: [ArtworkWarmItem] = []

        if let slide1 = home?.sections.first(where: { $0.kind == .spotlight })?.items.dropFirst().first {
            appendSlideArtwork(slide1, displayScale: displayScale, into: &items)
        }

        if let continueItems = me?.continueWatching?.items {
            for item in continueItems.dropFirst().prefix(3) {
                append(item.poster, slot: .poster, displayScale: displayScale, into: &items)
            }
        }

        if let topPicks = home?.sections.first(where: { $0.kind == .topPicks })?.items.prefix(6) {
            for tile in topPicks {
                append(tile.poster, slot: .poster, displayScale: displayScale, into: &items)
            }
        }

        return items
    }

    private static func appendSlideArtwork(
        _ slide: Home.Tile,
        displayScale: CGFloat,
        into items: inout [ArtworkWarmItem]
    ) {
        append(slide.backdrop, slot: .hero, displayScale: displayScale, into: &items)
        if !slide.backdrop.isEmpty {
            append(HeroShade.ambientSource(slide.backdrop), slot: .ambient, displayScale: displayScale, into: &items)
        }
        append(slide.logo, slot: .logo, displayScale: displayScale, into: &items)
    }

    private static func append(
        _ urlString: String,
        slot: DecodeSlot,
        displayScale: CGFloat,
        into items: inout [ArtworkWarmItem]
    ) {
        guard let url = Picture.address(urlString, slot: slot, displayScale: displayScale) else { return }
        items.append(ArtworkWarmItem(url: url, slot: slot))
    }
}
