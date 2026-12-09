import Artwork
import Core
import SwiftUI

/// Web `UpNext` (`_components/overview/UpNext.tsx`): active `UpNextCardView`
/// when watching, borrowed-picks hero card (`PickHero`) cycling with close button
/// when empty, or the empty-state canvas.
struct ProfileOwnerUpNextSection: View {
    let upNext: ProfileOverview.UpNext
    var onOpenRemote: (Int, String, String, String, String, CGRect) -> Void = { _, _, _, _, _, _ in }
    var onOpenRemoteFromMenu: ((Int, String, String, String, String) -> Void)? = nil
    var onOpenHistory: (Int, String, String, String, String) -> Void = { _, _, _, _, _ in }

    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var dismissedPickIDs: Set<Int> = []

    var body: some View {
        let activeItem = upNext.items.first
        let activePick = upNext.borrowedPicks.first { !dismissedPickIDs.contains($0.seriesId) }
        let isEmpty = activeItem == nil && activePick == nil
        let heroHeight: CGFloat = kitWide ? 420 : 360

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(
                title: "Up next",
                dotColor: .cyan,
                dotHollow: isEmpty
            )

            if let item = activeItem {
                UpNextCardView(
                    item: item,
                    source: "profile-up-next",
                    onOpenRemote: { continueItem, frame in
                        onOpenRemote(
                            continueItem.seriesId,
                            continueItem.title,
                            continueItem.poster,
                            continueItem.backdrop,
                            continueItem.backdropColor,
                            frame
                        )
                    },
                    onOpenRemoteFromMenu: { continueItem in
                        if let onOpenRemoteFromMenu {
                            onOpenRemoteFromMenu(
                                continueItem.seriesId,
                                continueItem.title,
                                continueItem.poster,
                                continueItem.backdrop,
                                continueItem.backdropColor
                            )
                        } else {
                            onOpenRemote(
                                continueItem.seriesId,
                                continueItem.title,
                                continueItem.poster,
                                continueItem.backdrop,
                                continueItem.backdropColor,
                                .zero
                            )
                        }
                    },
                    onOpenHistory: { continueItem in
                        onOpenHistory(
                            continueItem.seriesId,
                            continueItem.title,
                            continueItem.poster,
                            continueItem.backdrop,
                            continueItem.backdropColor
                        )
                    }
                )
            } else if let pick = activePick {
                borrowedPickCard(pick, height: heroHeight)
            } else {
                ProfileEmptyState(
                    glyph: .play16,
                    title: "Nothing in progress",
                    subtitle: "Start a series and it opens here.",
                    minHeight: heroHeight
                )
            }
        }
    }

    private func borrowedPickCard(_ pick: ProfileOverview.BorrowedPick, height: CGFloat) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let route = SeriesRoute(
            id: pick.seriesId,
            source: "profile-pick-hero",
            color: pick.backdropColor,
            backdrop: pick.backdrop
        )

        return ZStack(alignment: .top) {
            NavigationLink(value: route) {
                GeometryReader { proxy in
                    let size = proxy.size
                    ZStack(alignment: .bottomLeading) {
                        ZStack {
                            if !pick.backdrop.isEmpty {
                                Picture(pick.backdrop, .hero, slot: .card)
                            } else if !pick.poster.isEmpty {
                                Picture(pick.poster, .hero, slot: .card)
                            } else {
                                Color(ink: pick.backdropColor)
                            }
                        }
                        .frame(width: size.width, height: size.height)
                        .overlay { Color.black.opacity(0.15) }
                        .saturation(0.7)
                        .clipped()
                        .overlay { heroShade(size: size) }

                        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s12) {
                            TitleArt(
                                logo: pick.logo,
                                title: pick.title,
                                variant: .hero,
                                box: CGSize(width: kitWide ? 280 : 220, height: kitWide ? 90 : 67),
                                lines: kitWide ? 3 : 2
                            )

                            if !pick.facts.isEmpty {
                                HStack(spacing: kitWide ? Spacing.s16 : Spacing.s12) {
                                    ForEach(Array(pick.facts.prefix(3).enumerated()), id: \.offset) { index, fact in
                                        MetaItem(text: fact, glyph: index == 0 ? .season13 : .flag13)
                                    }
                                }
                            }

                            pickGlassBar(pick)
                        }
                        .padding(kitWide ? Spacing.s32 + Spacing.s4 : Spacing.s16)
                    }
                }
                .frame(height: height)
                .background(Color(.groundDeep))
                .clipShape(shape)
                .overlay {
                    shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
                }
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)

            HStack(spacing: Spacing.s8) {
                HStack(spacing: Spacing.s6) {
                    GlyphIcon(glyph: .complete13, size: 13)
                        .foregroundStyle(.white.opacity(0.8))
                    Text("Nothing in progress")
                        .kitFont(.caption, weight: .medium)
                        .foregroundStyle(.white.opacity(0.8))
                        .lineLimit(1)
                }
                .padding(.leading, 10)
                .padding(.trailing, 12)
                .frame(height: kitWide ? 32 : 28)
                .background(
                    Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.65),
                    in: .capsule
                )
                .overlay { Capsule().strokeBorder(.white.opacity(0.14), lineWidth: 0.75) }

                Spacer(minLength: 0)

                CircleActionButton(
                    glyph: .close16,
                    size: 32,
                    accessibilityLabel: "Not now, show another pick"
                ) {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                        _ = dismissedPickIDs.insert(pick.seriesId)
                    }
                }
            }
            .padding(kitWide ? Spacing.s16 : Spacing.s12)
        }
        .background {
            if kitWide {
                shape
                    .fill(Color(.groundDeep))
                    .shadow(color: .black.opacity(0.16), radius: 14, y: 6)
                    .allowsHitTesting(false)
            }
        }
    }

    private func pickGlassBar(_ pick: ProfileOverview.BorrowedPick) -> some View {
        let epTitle = pick.episodeTitle.isEmpty ? pick.title : pick.episodeTitle
        let countText = "Not started · \(pick.episodeCount) \(pick.episodeCount == 1 ? "episode" : "episodes")"

        return Group {
            if kitWide {
                HStack(spacing: Spacing.s40) {
                    HStack(spacing: Spacing.s12) {
                        BadgePill(text: pick.code, variant: .code())
                        Text(epTitle)
                            .kitFont(.title3)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    Text(countText)
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.65))
                }
            } else {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    HStack(spacing: Spacing.s12 - Spacing.s2) {
                        BadgePill(text: pick.code, variant: .code())
                        Text(epTitle)
                            .kitFont(.title3)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }
                    Text(countText)
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.65))
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(kitWide ? Spacing.s24 : 14)
        .background(.white.opacity(0.06), in: .rect(cornerRadius: 12))
        .overlay {
            RoundedRectangle(cornerRadius: 12)
                .strokeBorder(.white.opacity(0.12), lineWidth: 0.75)
        }
    }

    @ViewBuilder
    private func heroShade(size: CGSize) -> some View {
        if kitWide {
            ZStack {
                LinearGradient(
                    stops: [
                        .init(color: Color.ink.opacity(0.7), location: 0),
                        .init(color: Color.ink.opacity(0.28), location: 0.5),
                        .init(color: .clear, location: 1),
                    ],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                RadialGradient(
                    stops: [
                        .init(color: .clear, location: 0),
                        .init(color: Color.ink.opacity(0.7), location: 1),
                    ],
                    center: .center,
                    startRadius: 80,
                    endRadius: max(size.width, size.height) * 0.65
                )
            }
        } else {
            LinearGradient(
                stops: [
                    .init(color: Color.ink, location: 0),
                    .init(color: Color.ink.opacity(0.5), location: 0.45),
                    .init(color: .clear, location: 1),
                ],
                startPoint: .bottom,
                endPoint: .top
            )
        }
    }
}
