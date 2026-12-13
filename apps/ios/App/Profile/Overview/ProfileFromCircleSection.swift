import Artwork
import Core
import SwiftUI

/// Web `FromYourCircle` (`circle/PickCard.tsx` + `PersonChip.tsx` + `FindPeople.tsx`):
/// horizontal snap carousel of backdrop cards picked from the member's circle,
/// or empty states including a `"Find people"` Search `"@"` trigger.
struct ProfileFromCircleSection: View {
    let circle: ProfileOverview.Circle
    let isDayZero: Bool
    var onOpenRemote: (Int, String, String, String, String, CGRect) -> Void = { _, _, _, _, _, _ in }

    @Environment(\.windowSafeWidth) private var windowSafeWidth
    @Environment(\.redactionReasons) private var redaction
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.openSearchWithQuery) private var openSearchWithQuery
    @Environment(\.memberNavigator) private var members
    /// The row's own width, the page's room: what a wide card is sized from.
    /// Nothing until measured, so the first frame draws the fold's pane's card.
    @State private var rowWidth: CGFloat = 0

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                ProfileSectionHead(title: "From your circle")
                Text("Series you haven’t seen yet, picked from the people whose taste matches yours.")
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.6))
            }

            if circle.picks.isEmpty {
                emptyView
            } else if circle.picks.count == 1, let only = circle.picks.first {
                pickCard(only)
            } else {
                let cardWidth = carouselCardWidth
                EdgeRow(spacing: kitWide ? Spacing.s16 : 10) {
                    ForEach(circle.picks) { pick in
                        pickCard(pick)
                            .frame(width: cardWidth)
                            .recordsSnapshotFrame("overview-circle-pick-\(pick.seriesId)")
                    }
                }
                .padding(.horizontal, -Spacing.page)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width.rounded() } action: { rowWidth = $0 }
        .recordsSnapshotFrame("overview-circle")
    }

    @ViewBuilder
    private var emptyView: some View {
        if circle.followingCount == 0 {
            ProfileEmptyState(
                glyph: .users16,
                title: isDayZero ? "Nobody followed yet" : "Nobody in your circle yet",
                subtitle: isDayZero
                    ? "Picks start with the first person you follow."
                    : "Follow someone whose taste you trust.",
                action: {
                    Button("Find people") {
                        openSearchWithQuery?("@")
                    }
                    .buttonStyle(.borderedCapsule(.xs, leadingIcon: false, label: .bodySm))
                }
            )
        } else {
            ProfileEmptyState(
                glyph: .users16,
                title: "No picks right now",
                subtitle: "Series the people you follow like, and you haven’t seen, land here."
            )
        }
    }

    /// A card beside others. Open wide it is the width the row can show less
    /// a gap and the next card's peek (the web's `PICK_WIDTH`: one card in
    /// view and 64 of the next), measured on the row's own width as every
    /// row's tiles are: the page's room, or the Library's column beside its
    /// sidebar. A column narrower than the fold's leading pane (the Library's)
    /// keeps the pane's card, so the words keep theirs; that pane's width
    /// alone was every card's, whatever room the page had (13 Dec).
    /// Closed and held tall, the web's phone card: a 10 gap and 30 of the next.
    private var carouselCardWidth: CGFloat {
        if kitWide, let leadingPane {
            return max(260, max(leadingPane, rowWidth) - 80)
        }
        let contentWidth = max(280, windowSafeWidth - Spacing.page * 2)
        return max(260, contentWidth - 8)
    }

    private func pickCard(_ pick: ProfileOverview.CirclePick) -> some View {
        let shape = RoundedRectangle(cornerRadius: 14)
        let inkColor = Color(ink: pick.backdropColor)
        let route = SeriesRoute(
            id: pick.seriesId,
            source: "profile-circle-pick",
            color: pick.backdropColor,
            backdrop: pick.backdrop
        )

        return ZStack(alignment: .topTrailing) {
            NavigationLink(value: route) {
                GeometryReader { proxy in
                    let size = proxy.size
                    ZStack(alignment: .bottomLeading) {
                        ZStack {
                            if !pick.backdrop.isEmpty {
                                Picture(pick.backdrop, .hero, slot: .card)
                            } else {
                                inkColor
                            }
                        }
                        .frame(width: size.width, height: size.height)
                        .clipped()
                        .overlay {
                            LinearGradient(
                                stops: [
                                    .init(color: inkColor, location: 0),
                                    .init(color: .clear, location: 0.35),
                                ],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        }
                        .overlay { cardShade(inkColor: inkColor, size: size) }

                        VStack(alignment: .leading, spacing: 0) {
                            TitleArt(
                                logo: pick.logo,
                                title: pick.title,
                                variant: .card,
                                box: CGSize(width: kitWide ? 260 : 200, height: kitWide ? 64 : 48),
                                lines: 2
                            )

                            HStack(spacing: 14) {
                                if !pick.year.isEmpty {
                                    MetaItem(text: pick.year, glyph: .calendar13)
                                }
                                if !pick.seasonsEpisodes.isEmpty {
                                    MetaItem(text: pick.seasonsEpisodes, glyph: .season13)
                                }
                            }
                            .padding(.top, Spacing.s16)

                            Text(pick.reason)
                                .kitFont(.body)
                                .foregroundStyle(.white.opacity(0.8))
                                .padding(.top, 18)

                            if !pick.people.isEmpty {
                                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                                    ForEach(pick.people) { person in
                                        personChip(person)
                                    }
                                }
                                .padding(.top, 14)
                            }
                        }
                        .padding(kitWide ? Spacing.s32 : Spacing.s20)
                    }
                }
                .frame(height: 400)
                .background(inkColor)
                .clipShape(shape)
                .background {
                    shape
                        .fill(inkColor)
                        .shadow(color: .black.opacity(0.45), radius: 18, y: 10)
                        .allowsHitTesting(false)
                }
                .overlay {
                    shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
                }
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)

            MoreCircleButton(accessibilityLabel: "More actions for \(pick.title)") { frame in
                onOpenRemote(pick.seriesId, pick.title, "", pick.backdrop, pick.backdropColor, frame)
            }
            .padding(Spacing.s16)
        }
    }

    private func cardShade(inkColor: Color, size: CGSize) -> some View {
        ZStack(alignment: .bottom) {
            LinearGradient(
                stops: [
                    .init(color: Color(.sRGB, red: 10 / 255, green: 13 / 255, blue: 14 / 255, opacity: 0.3), location: 0),
                    .init(color: .clear, location: 1),
                ],
                startPoint: .bottom,
                endPoint: .top
            )
            .frame(height: 186)

            LinearGradient(
                stops: [
                    .init(color: inkColor.opacity(0.70), location: 0),
                    .init(color: inkColor.opacity(0.63), location: 0.40),
                    .init(color: .clear, location: 1),
                ],
                startPoint: .leading,
                endPoint: .trailing
            )

            RadialGradient(
                stops: [
                    .init(color: .clear, location: 0),
                    .init(color: inkColor.opacity(0.70), location: 1),
                ],
                center: .center,
                startRadius: 60,
                endRadius: max(size.width, size.height) * 0.72
            )
        }
    }

    private func personChip(_ person: ProfileOverview.CirclePickPerson) -> some View {
        let theme = TasteLevelTheme.resolve(person.level, redaction: redaction)

        return Button {
            members?.open(person.username)
        } label: {
            HStack(spacing: 7) {
                TasteLevelMeter(level: person.level, size: .chip)

                Text(person.username)
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white)
                    .lineLimit(1)

                if !theme.word.isEmpty {
                    HStack(spacing: 3) {
                        Text(theme.word)
                            .kitFont(.caption, weight: .medium)
                            .foregroundStyle(theme.color)
                        Text("match")
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
            }
            .padding(.leading, Spacing.s8)
            .padding(.trailing, Spacing.s12)
            .frame(height: 32)
            .background(
                Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.55),
                in: .capsule
            )
            .overlay {
                Capsule().strokeBorder(.white.opacity(0.14), lineWidth: 0.75)
            }
            .frame(minHeight: 44)
            .contentShape(.rect)
            .padding(.vertical, -Spacing.s6)
        }
        .buttonStyle(.plain)
    }
}
