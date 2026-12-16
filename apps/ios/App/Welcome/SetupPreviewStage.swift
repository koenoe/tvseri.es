import Core
import SwiftUI

/// Variant 2 Poster Colour Aura: deeply blurred copy of the center preview
/// poster blooming softly across the right half of the `BAR_GLASS` card, or a
/// restrained step-tinted radial aura on non-poster steps.
struct SetupAuraView: View {
    let next: SetupPart
    let heroPoster: String?

    var body: some View {
        GeometryReader { proxy in
            if (next == .watching || next == .watched), let heroPoster, !heroPoster.isEmpty {
                Picture(HeroShade.ambientSource(heroPoster), .ambient, radius: 0, title: "")
                    .frame(width: proxy.size.width * 0.72, height: proxy.size.height * 1.65)
                    .saturation(1.5)
                    .brightness(-0.18)
                    .opacity(0.72)
                    .position(x: proxy.size.width * 0.76, y: proxy.size.height * 0.5)
                    .mask {
                        RadialGradient(
                            stops: [
                                .init(color: .white, location: 0.12),
                                .init(color: .clear, location: 0.78),
                            ],
                            center: UnitPoint(x: 0.76, y: 0.5),
                            startRadius: 0,
                            endRadius: max(proxy.size.width * 0.55, 180)
                        )
                    }
            } else {
                RadialGradient(
                    stops: [
                        .init(color: primaryAuraColor, location: 0),
                        .init(color: .clear, location: 0.7),
                    ],
                    center: UnitPoint(x: 0.78, y: 0.48),
                    startRadius: 0,
                    endRadius: max(proxy.size.width * 0.5, 180)
                )
            }
        }
        .drawingGroup()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private var primaryAuraColor: Color {
        switch next {
        case .services: Color(red: 0.05, green: 0.48, blue: 0.95).opacity(0.24)
        case .watching: Color.cyan.opacity(0.22)
        case .watched: Color(.pink).opacity(0.2)
        case .username: Color.cyan.opacity(0.24)
        case .history, .unknown: Color(red: 0.0, green: 0.58, blue: 1.0).opacity(0.24)
        }
    }
}

/// Right-hand preview stage on wide layouts (no inner box border, Variant 2).
struct SetupPreviewStage: View {
    let next: SetupPart
    let posters: [String]
    let handle: String?
    /// The stage's words (`AppSetup.preview`).
    let preview: AppSetup.Preview
    let isGhost: Bool

    var body: some View {
        if isGhost {
            ghostStage
        } else {
            switch next {
            case .services:
                servicesGrid
            case .watching:
                posterFan(mode: .watching)
            case .watched:
                posterFan(mode: .watched)
            case .username:
                usernamePill
            case .history, .unknown:
                historySync
            }
        }
    }

    @ViewBuilder
    private var ghostStage: some View {
        switch next {
        case .services:
            LazyVGrid(
                columns: Array(repeating: GridItem(.fixed(54), spacing: 10), count: 3),
                spacing: 10
            ) {
                ForEach(0..<6, id: \.self) { _ in
                    RoundedRectangle(cornerRadius: 13)
                        .fill(.white.opacity(0.08))
                        .frame(width: 54, height: 54)
                }
            }
        case .watching, .watched:
            ZStack {
                RoundedRectangle(cornerRadius: 10)
                    .fill(.white.opacity(0.08))
                    .frame(width: 82, height: 123)
                    .rotationEffect(.degrees(-9))
                    .offset(x: -60, y: 8)
                RoundedRectangle(cornerRadius: 10)
                    .fill(.white.opacity(0.08))
                    .frame(width: 82, height: 123)
                    .rotationEffect(.degrees(9))
                    .offset(x: 60, y: 8)
                RoundedRectangle(cornerRadius: 10)
                    .fill(.white.opacity(0.11))
                    .frame(width: 94, height: 141)
            }
        case .username:
            VStack(spacing: Spacing.s12) {
                Capsule()
                    .fill(.white.opacity(0.1))
                    .frame(width: 196, height: 42)
                RoundedRectangle(cornerRadius: 4)
                    .fill(.white.opacity(0.06))
                    .frame(width: 140, height: 12)
            }
        case .history, .unknown:
            HStack(spacing: Spacing.s16) {
                HStack(spacing: -12) {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(.white.opacity(0.09))
                        .frame(width: 48, height: 48)
                    RoundedRectangle(cornerRadius: 12)
                        .fill(.white.opacity(0.07))
                        .frame(width: 48, height: 48)
                        .offset(y: 4)
                    RoundedRectangle(cornerRadius: 12)
                        .fill(.white.opacity(0.06))
                        .frame(width: 48, height: 48)
                        .offset(y: -4)
                }
                HStack(spacing: 5) {
                    Circle().fill(.white.opacity(0.08)).frame(width: 5, height: 5)
                    Circle().fill(.white.opacity(0.08)).frame(width: 5, height: 5)
                    Circle().fill(.white.opacity(0.08)).frame(width: 5, height: 5)
                    GlyphIcon(glyph: .arrowRight16, size: 13)
                        .foregroundStyle(.white.opacity(0.12))
                }
                RoundedRectangle(cornerRadius: 16)
                    .fill(.white.opacity(0.1))
                    .frame(width: 58, height: 58)
            }
        }
    }

    private struct PreviewTile: Identifiable {
        let id: String
        let color: Color
        let picked: Bool
        let opacity: Double
    }

    /// Balanced 3×2 grid of native streaming-app tiles (App Review safe).
    private var servicesGrid: some View {
        let tiles: [PreviewTile] = [
            PreviewTile(id: "play.tv.fill", color: Color(red: 0.85, green: 0.08, blue: 0.14), picked: true, opacity: 1),
            PreviewTile(id: "tv.fill", color: Color(red: 0.22, green: 0.23, blue: 0.25), picked: true, opacity: 1),
            PreviewTile(id: "sparkles.tv.fill", color: Color(red: 0.0, green: 0.42, blue: 0.98), picked: false, opacity: 1),
            PreviewTile(id: "film.fill", color: Color(red: 0.92, green: 0.64, blue: 0.12), picked: false, opacity: 0.58),
            PreviewTile(id: "play.rectangle.fill", color: Color(red: 0.95, green: 0.24, blue: 0.56), picked: false, opacity: 0.58),
            PreviewTile(id: "waveform.circle.fill", color: Color(red: 0.04, green: 0.62, blue: 0.72), picked: false, opacity: 0.58),
        ]
        return LazyVGrid(
            columns: Array(repeating: GridItem(.fixed(54), spacing: 10), count: 3),
            spacing: 10
        ) {
            ForEach(tiles) { item in
                ZStack(alignment: .topTrailing) {
                    RoundedRectangle(cornerRadius: 13)
                        .fill(item.color.gradient)
                        .frame(width: 54, height: 54)
                        .overlay {
                            Image(systemName: item.id)
                                .font(.system(size: 20, weight: .semibold))
                                .foregroundStyle(.white)
                        }
                        .overlay {
                            RoundedRectangle(cornerRadius: 13)
                                .strokeBorder(.white.opacity(0.14), lineWidth: 1)
                        }
                        .shadow(color: .black.opacity(0.55), radius: 10, y: 6)

                    if item.picked {
                        Circle()
                            .fill(.white)
                            .frame(width: 18, height: 18)
                            .overlay {
                                Image(systemName: "checkmark")
                                    .font(.system(size: 10, weight: .bold))
                                    .foregroundStyle(Color(.ink))
                            }
                            .offset(x: 4, y: -4)
                    }
                }
                .opacity(item.opacity)
            }
        }
    }

    private enum FanMode { case watching, watched }

    private func posterFan(mode: FanMode) -> some View {
        let center = posters.first
        let left = posters.count > 1 ? posters[1] : nil
        let right = posters.count > 2 ? posters[2] : nil

        return ZStack {
            if let left {
                Picture(left, .poster, radius: 10, title: "")
                    .frame(width: 82, height: 123)
                    .rotationEffect(.degrees(-9))
                    .offset(x: -60, y: 8)
                    .opacity(0.9)
                    .shadow(color: .black.opacity(0.75), radius: 14, y: 10)
            }
            if let right {
                Picture(right, .poster, radius: 10, title: "")
                    .frame(width: 82, height: 123)
                    .rotationEffect(.degrees(9))
                    .offset(x: 60, y: 8)
                    .opacity(0.9)
                    .shadow(color: .black.opacity(0.75), radius: 14, y: 10)
            }
            if let center {
                ZStack {
                    Picture(center, .poster, radius: 10, title: "")
                        .frame(width: 94, height: 141)

                    if mode == .watching {
                        VStack {
                            HStack {
                                Text(verbatim: preview.code)
                                    .font(.system(size: 9.5, weight: .bold))
                                    .foregroundStyle(Color.cyan)
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 3)
                                    .background(Color(.groundDeep).opacity(0.82), in: RoundedRectangle(cornerRadius: 6))
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 6)
                                            .strokeBorder(Color.cyan.opacity(0.35), lineWidth: 1)
                                    }
                                Spacer(minLength: 0)
                            }
                            Spacer(minLength: 0)
                            Capsule()
                                .fill(.white.opacity(0.22))
                                .frame(height: 3)
                                .overlay(alignment: .leading) {
                                    Capsule()
                                        .fill(Color.cyan)
                                        .frame(width: 48)
                                }
                        }
                        .padding(7)
                    } else {
                        VStack {
                            HStack {
                                Spacer(minLength: 0)
                                Circle()
                                    .fill(.white)
                                    .frame(width: 22, height: 22)
                                    .overlay {
                                        Image(systemName: "checkmark")
                                            .font(.system(size: 11, weight: .bold))
                                            .foregroundStyle(Color(.ink))
                                    }
                            }
                            Spacer(minLength: 0)
                        }
                        .padding(7)
                    }
                }
                .frame(width: 94, height: 141)
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .overlay {
                    RoundedRectangle(cornerRadius: 10)
                        .strokeBorder(
                            mode == .watching ? Color.cyan.opacity(0.42) : .white.opacity(0.22),
                            lineWidth: 1
                        )
                }
                .shadow(color: .black.opacity(0.85), radius: 18, y: 12)
            }
        }
    }

    private var usernamePill: some View {
        let shown = (handle?.isEmpty == false ? handle : nil) ?? preview.you
        return VStack(spacing: Spacing.s12) {
            HStack(spacing: 0) {
                Text(verbatim: preview.address)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.5))
                Text(verbatim: shown)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Circle()
                    .fill(Color.cyan.opacity(0.18))
                    .frame(width: 20, height: 20)
                    .overlay {
                        Image(systemName: "checkmark")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(Color.cyan)
                    }
                    .padding(.leading, 8)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .background(.white.opacity(0.08), in: .capsule)
            .overlay {
                Capsule()
                    .strokeBorder(Color.cyan.opacity(0.35), lineWidth: 1)
            }

            Text(verbatim: preview.available)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.56))
        }
    }

    private struct SyncSourceTile: Identifiable {
        let id: String
        let color: Color
        let yOffset: CGFloat
        let zIndex: Double
    }

    /// High-contrast stacked source tiles flowing into tvseri.es (App Review safe).
    private var historySync: some View {
        let sources: [SyncSourceTile] = [
            SyncSourceTile(id: "play.rectangle.fill", color: Color(red: 0.85, green: 0.08, blue: 0.14), yOffset: 0, zIndex: 3),
            SyncSourceTile(id: "tv.fill", color: Color(red: 0.0, green: 0.42, blue: 0.98), yOffset: 4, zIndex: 2),
            SyncSourceTile(id: "bolt.fill", color: Color(red: 0.92, green: 0.64, blue: 0.12), yOffset: -4, zIndex: 1),
        ]
        return HStack(spacing: Spacing.s16) {
            HStack(spacing: -12) {
                ForEach(sources) { item in
                    RoundedRectangle(cornerRadius: 12)
                        .fill(item.color.gradient)
                        .frame(width: 48, height: 48)
                        .overlay {
                            Image(systemName: item.id)
                                .font(.system(size: 18, weight: .semibold))
                                .foregroundStyle(.white)
                        }
                        .overlay {
                            RoundedRectangle(cornerRadius: 12)
                                .strokeBorder(.white.opacity(0.16), lineWidth: 1)
                        }
                        .offset(y: item.yOffset)
                        .zIndex(item.zIndex)
                        .shadow(color: .black.opacity(0.6), radius: 10, y: 6)
                }
            }

            SetupSyncWire()

            ZStack(alignment: .topTrailing) {
                RoundedRectangle(cornerRadius: 16)
                    .fill(.white.opacity(0.09))
                    .frame(width: 58, height: 58)
                    .overlay {
                        Image(systemName: "tv")
                            .font(.system(size: 24, weight: .semibold))
                            .foregroundStyle(.white)
                    }
                    .overlay {
                        RoundedRectangle(cornerRadius: 16)
                            .strokeBorder(Color.cyan.opacity(0.4), lineWidth: 1)
                    }
                    .shadow(color: .black.opacity(0.65), radius: 12, y: 8)

                Circle()
                    .fill(Color.cyan)
                    .frame(width: 19, height: 19)
                    .overlay {
                        Image(systemName: "checkmark")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(Color(.ink))
                    }
                    .offset(x: 4, y: -4)
            }
        }
    }
}

/// Pulsing cyan sync dots flowing left → right into tvseri.es (pure GPU
/// repeatForever animation paused off-screen and under Reduce Motion).
private struct SetupSyncWire: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var visible = false
    @State private var pulsing = false

    var body: some View {
        HStack(spacing: 5) {
            ForEach(0..<3, id: \.self) { index in
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 5, height: 5)
                    .opacity(reduceMotion ? 0.7 : (pulsing ? 1 : 0.25))
                    .scaleEffect(reduceMotion ? 1 : (pulsing ? 1.15 : 0.9))
                    .animation(
                        reduceMotion || !pulsing
                            ? nil
                            : .easeInOut(duration: 0.72)
                                .repeatForever(autoreverses: true)
                                .delay(Double(index) * 0.22),
                        value: pulsing
                    )
            }
            GlyphIcon(glyph: .arrowRight16, size: 13)
                .foregroundStyle(Color.cyan)
        }
        .onAppear {
            visible = true
            pulsing = !reduceMotion
        }
        .onScrollVisibilityChange(threshold: 0.1) { isVisible in
            visible = isVisible
            pulsing = isVisible && !reduceMotion
        }
        .onDisappear {
            visible = false
            pulsing = false
        }
        .onChange(of: reduceMotion) { _, reduced in
            pulsing = visible && !reduced
        }
    }
}
