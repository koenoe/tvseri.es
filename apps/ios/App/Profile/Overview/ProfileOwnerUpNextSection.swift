import Core
import SwiftUI

/// Web `UpNext` (`_components/overview/UpNext.tsx`): active `UpNextCardView`
/// when watching, borrowed-picks hero card (`PickHero`) cycling with close button
/// when empty, or the empty-state canvas.
struct ProfileOwnerUpNextSection: View {
    let upNext: ProfileOverview.UpNext
    /// An empty Watching shelf shows the pick alone, under its own card (the
    /// web's `UpNextPick`).
    var showsHead = true

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter: ProfilePresenter?
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var dismissedPickIDs: Set<Int> = []

    var body: some View {
        let activeItem = upNext.items.first
        let activePick = upNext.borrowedPicks.first { !dismissedPickIDs.contains($0.seriesId) }
        let isEmpty = activeItem == nil && activePick == nil

        VStack(alignment: .leading, spacing: Spacing.s24) {
            if showsHead {
                ProfileSectionHead(
                    title: "Up next",
                    dotColor: .cyan,
                    dotHollow: isEmpty
                )
                .recordsSnapshotFrame("overview-first-head")
            }

            if let item = activeItem {
                UpNextCardView(
                    item: item,
                    source: "profile-up-next",
                    onOpenRemote: { presenter?.openRemote(SeriesMenuTile($0), frame: $1, model: model) }
                )
            } else if let pick = activePick {
                pickCard(pick)
            } else {
                ProfileEmptyState(
                    glyph: .play16,
                    title: "Nothing in progress",
                    subtitle: "Start a series and it opens here."
                )
            }
        }
    }

    private func pickCard(_ pick: ProfileOverview.BorrowedPick) -> some View {
        let art = CardArt(backdrop: pick.backdrop, poster: pick.poster, color: pick.backdropColor, muted: true)
        // `UpNextCaption`: the lead at 500 /80, the count at /60.
        let lead = Text("Not started").fontWeight(.medium).foregroundStyle(.white.opacity(0.8))

        return ProfileHeroCard(
            route: SeriesRoute(
                id: pick.seriesId,
                source: "profile-pick-hero",
                color: pick.backdropColor,
                backdrop: pick.backdrop
            ),
            art: art,
            title: pick.title,
            logo: pick.logo,
            facts: pick.facts,
            code: pick.code,
            episodeTitle: pick.episodeTitle,
            caption: Text("\(lead) · \(pick.episodeCount) \(pick.episodeCount == 1 ? "episode" : "episodes")")
        ) { cardSize in
            nothingInProgress(art: art, cardSize: cardSize)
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
    }

    private func nothingInProgress(art: CardArt, cardSize: CGSize) -> some View {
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
        .background {
            WebBackdropGlass(
                shape: Capsule(),
                tintOpacity: WebGlass.pillTintOpacity,
                art: art,
                cardSize: cardSize,
                coordinateSpace: HeroCardSpace.top
            )
        }
    }
}
