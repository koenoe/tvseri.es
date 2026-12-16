import Core
import SwiftUI

/// Step-aware skeleton while `GET /api/app/welcome` loads so both post-login
/// opens (Intro) and deep-links from Finish setting up paint the exact
/// step's layout immediately instead of a generic spinner.
struct WelcomeLoadingSkeleton: View {
    let startPart: SetupPart?

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    /// The step dots before the words arrive: the part's place among the
    /// parts this build draws, in their order.
    static func stepIndex(for part: SetupPart?) -> (index: Int, total: Int)? {
        let parts = SetupPart.allCases.filter { $0 != .unknown }
        guard let part, let index = parts.firstIndex(of: part) else { return nil }
        return (index, parts.count)
    }

    private var horizontalInset: CGFloat {
        WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide)
    }

    var body: some View {
        switch startPart {
        case nil, .unknown:
            introSkeleton
        case .services:
            servicesSkeleton
        case .watching, .watched:
            gridSkeleton
        case .username:
            usernameSkeleton
        case .history:
            historySkeleton
        }
    }

    private var introSkeleton: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Spacer(minLength: 0)
            Ghost(shape: Capsule())
                .frame(width: 196, height: 24)
            GhostLine(.display, width: .points(220))
            VStack(alignment: .leading, spacing: Spacing.s6) {
                GhostLine(.bodySm, width: .fraction(0.92))
                GhostLine(.bodySm, width: .fraction(0.68))
            }
            .frame(maxWidth: 420, alignment: .leading)
            Ghost(shape: Capsule())
                .frame(width: pose == .closed ? nil : 156, height: CapsuleSize.lg.scaledHeight(at: typeSize))
                .frame(maxWidth: pose == .closed ? .infinity : 156)
                .padding(.top, Spacing.s8)
        }
        .padding(.horizontal, WelcomeLayout.introHorizontalInset(for: pose))
        .padding(.bottom, pose == .closed ? 36 : pose == .tall ? Spacing.s40 : Spacing.s48)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
        .ghostPulse()
        .accessibilityHidden(true)
    }

    private var servicesSkeleton: some View {
        let cols = WelcomeLayout.serviceColumnCount(for: pose, kitWide: kitWide)
        let gridColumns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s12), count: cols)
        return VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
            Spacer(minLength: 0)
            skeletonHead(withPill: true, bodyLines: 1)
            VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s20 : Spacing.s24) {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    HStack {
                        GhostLine(.body, width: .points(160))
                        Spacer()
                        GhostLine(.meta, width: .points(64))
                    }
                    GhostLine(.meta, width: .points(210))
                    Ghost(shape: Capsule())
                        .frame(height: 44)
                        .padding(.top, Spacing.s4)
                }
                LazyVGrid(columns: gridColumns, spacing: Spacing.s12) {
                    ForEach(0..<(cols * 2), id: \.self) { _ in
                        VStack(spacing: Spacing.s8) {
                            Ghost(shape: RoundedRectangle(cornerRadius: 12))
                                .frame(width: 56, height: 56)
                            GhostLine(.caption, width: .points(54))
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, Spacing.s16)
                        .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 16))
                    }
                }
                GhostLine(.bodySm, width: .points(92))
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.top, Spacing.s4)
            }
            .padding(WelcomeLayout.cardPadding(for: pose))
            .settingsCard()
            Spacer(minLength: 0)
        }
        .padding(.horizontal, horizontalInset)
        .padding(.top, WelcomeLayout.stepTopPadding)
        .padding(.bottom, Spacing.s24)
        .safeAreaBar(edge: .bottom) { skeletonBottomBar(withSearch: false) }
        .ghostPulse()
        .accessibilityHidden(true)
    }

    private var gridSkeleton: some View {
        let colCount = WelcomeLayout.posterColumnCount(for: pose, kitWide: kitWide)
        let cols = Array(repeating: GridItem(.flexible(), spacing: pose.gutter, alignment: .top), count: colCount)
        return ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                skeletonHead(withPill: false, bodyLines: startPart == .watched ? 2 : 1)
                if startPart == .watched {
                    Ghost(shape: Capsule())
                        .frame(width: 248, height: 36)
                        .frame(maxWidth: .infinity, alignment: .center)
                }
                LazyVGrid(columns: cols, spacing: max(pose.gutter, Spacing.s20)) {
                    ForEach(0..<12, id: \.self) { _ in
                        VStack(alignment: .leading, spacing: Spacing.s6) {
                            Ghost(shape: RoundedRectangle(cornerRadius: 10))
                                .aspectRatio(2 / 3, contentMode: .fit)
                            GhostLine(.caption, width: .fraction(0.75))
                            if startPart == .watching {
                                GhostLine(.meta, width: .fraction(0.5))
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, horizontalInset)
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
        }
        .scrollIndicators(.hidden)
        .safeAreaBar(edge: .bottom) { skeletonBottomBar(withSearch: true) }
        .ghostPulse()
        .accessibilityHidden(true)
    }

    private var usernameSkeleton: some View {
        VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
            Spacer(minLength: 0)
            skeletonHead(withPill: false, bodyLines: 1)
            VStack(alignment: .leading, spacing: Spacing.s20) {
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 12))
                        .frame(height: 48)
                    HStack(spacing: Spacing.s6) {
                        Ghost(shape: Circle()).frame(width: 13, height: 13)
                        GhostLine(.caption, width: .points(196))
                    }
                }
                HStack(spacing: Spacing.s12) {
                    Ghost(shape: Capsule()).frame(width: 112, height: 32)
                    GhostLine(.caption, width: .points(160))
                }
            }
            .padding(WelcomeLayout.cardPadding(for: pose))
            .settingsCard()
            VStack(alignment: .leading, spacing: Spacing.s16) {
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    GhostLine(.tileTitle, width: .points(116))
                    GhostLine(.meta, width: .points(164))
                }
                HStack(spacing: Spacing.s8) {
                    ForEach(0..<5, id: \.self) { _ in
                        Ghost(shape: RoundedRectangle(cornerRadius: 8))
                            .frame(width: 56, height: 84)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(WelcomeLayout.cardPadding(for: pose))
            .settingsCard()
            Spacer(minLength: 0)
        }
        .padding(.horizontal, horizontalInset)
        .padding(.top, WelcomeLayout.stepTopPadding)
        .padding(.bottom, Spacing.s24)
        .frame(maxWidth: 560)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .safeAreaBar(edge: .bottom) { skeletonBottomBar(withSearch: false) }
        .ghostPulse()
        .accessibilityHidden(true)
    }

    private var historySkeleton: some View {
        VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
            Spacer(minLength: 0)
            skeletonHead(withPill: false, bodyLines: 2)
            HStack(spacing: Spacing.s16) {
                Ghost(shape: RoundedRectangle(cornerRadius: 12))
                    .frame(width: 44, height: 44)
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    GhostLine(.body, width: .points(170))
                    GhostLine(.meta, width: .points(220))
                    GhostLine(.meta, width: .points(150))
                }
                Spacer(minLength: 0)
                Ghost(shape: RoundedRectangle(cornerRadius: 4))
                    .frame(width: 16, height: 16)
            }
            .padding(WelcomeLayout.cardPadding(for: pose))
            .settingsCard()
            Spacer(minLength: 0)
        }
        .padding(.horizontal, horizontalInset)
        .padding(.top, WelcomeLayout.stepTopPadding)
        .padding(.bottom, Spacing.s24)
        .frame(maxWidth: 560)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .safeAreaBar(edge: .bottom) { skeletonBottomBar(withSearch: false, withDismiss: true) }
        .ghostPulse()
        .accessibilityHidden(true)
    }

    private func skeletonHead(withPill: Bool, bodyLines: Int = 1) -> some View {
        VStack(spacing: Spacing.s12) {
            GhostLine(.display, width: .points(240))
            VStack(spacing: Spacing.s6) {
                GhostLine(.bodySm, width: .points(250))
                if bodyLines > 1 {
                    GhostLine(.bodySm, width: .points(180))
                }
            }
            if withPill {
                Ghost(shape: Capsule())
                    .frame(width: 196, height: 24)
                    .padding(.top, Spacing.s4)
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func skeletonBottomBar(withSearch: Bool, withDismiss: Bool = false) -> some View {
        let barHeight = CapsuleSize.lg.scaledHeight(at: typeSize)
        return HStack(spacing: Spacing.s8) {
            if withSearch {
                Ghost(shape: Capsule())
                    .frame(height: barHeight)
                    .frame(maxWidth: WelcomeLayout.searchMaxWidth(kitWide: kitWide))
            } else if withDismiss {
                HStack(spacing: Spacing.s6) {
                    Ghost(shape: Circle())
                        .frame(width: 14, height: 14)
                    GhostLine(.bodySm, width: .points(88))
                }
                .padding(.horizontal, Spacing.s6)
                .frame(height: 44)
                Spacer(minLength: 0)
            } else {
                Spacer(minLength: 0)
            }
            Ghost(shape: Capsule())
                .frame(width: withSearch ? 124 : 136, height: barHeight)
        }
        .padding(.horizontal, horizontalInset)
        .frame(maxWidth: .infinity)
        .padding(.top, Spacing.s8)
        .padding(.bottom, Spacing.s12)
    }
}
