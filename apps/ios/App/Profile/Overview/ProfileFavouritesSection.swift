import Artwork
import Core
import SwiftUI

/// Web `Favourites` (`favourites/FavouriteSlice.tsx` + `EmptySlices.tsx`):
/// the profile's one accordion (`SliceAccordion`) of up to 5 favourites, owner
/// finished suggestions when empty, and visitor `RelationPill`.
struct ProfileFavouritesSection: View {
    let favourites: ProfileOverview.Favourites
    let isOwner: Bool
    let isDayZero: Bool
    let username: String
    var onOpenFavourites: () -> Void = {}

    @Environment(\.toastCenter) private var toast
    @Environment(ProfilePresenter.self) private var presenter: ProfilePresenter?
    @Environment(AppModel.self) private var model

    @Environment(\.signInActions) private var signInActions

    var body: some View {
        let items = Array(favourites.items.prefix(5))
        let suggestions = Array(favourites.suggestions.prefix(4))

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(
                title: "Favourites",
                trailing: {
                    if !items.isEmpty && favourites.totalCount > 0 {
                        HeadLink(title: favourites.totalCount.formatted(), action: onOpenFavourites)
                    }
                }
            )

            if !items.isEmpty || isOwner {
                // One accordion for the favourites and the owner's intro and
                // suggestions, so its form and which place is open hold when
                // the first suggestion becomes a favourite.
                SliceAccordion(count: items.isEmpty ? 1 + suggestions.count : items.count) { accordion in
                    if !items.isEmpty {
                        ForEach(Array(items.enumerated()), id: \.element.id) { index, slice in
                            favouriteSlice(slice, index: index, accordion: accordion)
                        }
                    } else {
                        introSlice(accordion)
                        ForEach(Array(suggestions.enumerated()), id: \.element.id) { offset, slice in
                            suggestionSlice(slice, index: offset + 1, accordion: accordion)
                        }
                    }
                }
            } else {
                ProfileEmptyState(
                    glyph: .heart16,
                    title: "No favourites yet",
                    subtitle: "\(username) hasn’t picked any yet."
                )
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func introSlice(_ accordion: SliceAccordionState) -> some View {
        let isOpen = accordion.isOpen(0)
        let shape = RoundedRectangle(cornerRadius: 12)
        let copy: String = if isDayZero {
            "Your favourites will open your profile."
        } else if !favourites.suggestions.isEmpty {
            "Favourites lead your profile. Here are a few series you’ve finished."
        } else {
            "Favourites lead your profile."
        }

        return Button {
            accordion.select(0)
        } label: {
            ZStack(alignment: accordion.row ? .leading : .bottomLeading) {
                LinearGradient(
                    stops: [
                        .init(color: .white.opacity(0.07), location: 0),
                        .init(color: .white.opacity(0.02), location: 1),
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )

                if isOpen {
                    VStack(alignment: .leading, spacing: 10) {
                        ZStack {
                            Circle()
                                .fill(.white.opacity(0.08))
                                .overlay { Circle().strokeBorder(.white.opacity(0.1), lineWidth: 1) }
                            GlyphIcon(glyph: .heart16, size: 16)
                                .foregroundStyle(.white.opacity(0.85))
                        }
                        .frame(width: 44, height: 44)

                        Text("Nothing here yet")
                            .kitFont(.title2)
                            .foregroundStyle(.white)

                        Text(copy)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                    // The row's open slice: the web's fixed 300 at 32 in,
                    // centred, so the words never re-wrap as it opens.
                    .frame(width: accordion.row ? 300 : nil, alignment: .leading)
                    .padding(.horizontal, Spacing.s32)
                    .padding(.vertical, Spacing.s24)
                } else {
                    GlyphIcon(glyph: .heart16, size: 18)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: accordion.height(open: isOpen, openStacked: 220))
            .clipShape(shape)
            .contentShape(shape)
            .overlay { shape.strokeBorder(.white.opacity(0.1), lineWidth: 1).allowsHitTesting(false) }
        }
        .buttonStyle(.plain)
    }

    private func favouriteSlice(
        _ slice: ProfileOverview.FavouriteSlice,
        index: Int,
        accordion: SliceAccordionState
    ) -> some View {
        ShowSlice(
            accordion: accordion,
            index: index,
            title: slice.title,
            logo: slice.logo,
            backdrop: slice.backdrop,
            backdropColor: slice.backdropColor,
            facts: facts(slice),
            route: route(slice),
            frameName: "favourites-slice-\(index)",
            onMore: { frame in
                presenter?.openRemote(SeriesMenuTile(id: slice.seriesId, title: slice.title, backdrop: slice.backdrop, color: slice.backdropColor), frame: frame, model: model)
            },
            corner: {
                if let relation = slice.relation, !isOwner {
                    RelationPill(badge: relation, variant: .slice)
                }
            },
            foot: { EmptyView() }
        )
    }

    /// A finished series offered as a favourite: dimmed until opened, its
    /// Add to favourites along the bottom (web `suggestionSlice`).
    private func suggestionSlice(
        _ slice: ProfileOverview.FavouriteSlice,
        index: Int,
        accordion: SliceAccordionState
    ) -> some View {
        let favourite = model.listState(.favorites, seriesID: slice.seriesId, fallback: slice.inFavourites)
        let isFavourite = favourite.isOn ?? slice.inFavourites

        return ShowSlice(
            accordion: accordion,
            index: index,
            title: slice.title,
            logo: slice.logo,
            backdrop: slice.backdrop,
            backdropColor: slice.backdropColor,
            facts: facts(slice),
            route: route(slice),
            frameName: "favourites-slice-\(index)",
            dim: true,
            corner: { EmptyView() },
            foot: {
                Button {
                    model.press(
                        .favorites,
                        seriesID: slice.seriesId,
                        fallback: slice.inFavourites,
                        toast: toast,
                        signIn: signInActions
                    )
                } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: isFavourite ? .heartFilled16 : .heart16, size: 16)
                        Text(isFavourite ? "In your favourites" : "Add to favourites")
                            .lineLimit(1)
                    }
                }
                .buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: false))
                .disabled(favourite.isBusy)
            }
        )
    }

    private func route(_ slice: ProfileOverview.FavouriteSlice) -> SeriesRoute {
        SeriesRoute(
            id: slice.seriesId,
            source: "profile-favourites",
            color: slice.backdropColor,
            backdrop: slice.backdrop
        )
    }

    /// A visitor gets one fact fewer (no history fact, web `favouriteFacts`).
    private func facts(_ slice: ProfileOverview.FavouriteSlice) -> [SliceFact] {
        slice.facts.prefix(isOwner ? 4 : 3).map { SliceFact(text: $0, glyph: glyphForFact($0)) }
    }

    private func glyphForFact(_ fact: String) -> Glyph {
        let lower = fact.lowercased()
        if lower.contains("season") || lower.contains("miniseries") {
            return .season13
        } else if lower.contains("ongoing") || lower.contains("returning") {
            return .onAir13
        } else if lower.contains("ended") || lower.contains("canceled") || lower.contains("cancelled") {
            return .flag13
        } else if lower.contains("finished") || lower.contains("up to date") {
            return .complete13
        } else if lower.contains("watching") {
            return .eye13
        } else if lower.contains("h") || lower.contains("m") {
            return .clock13
        }
        return .info14
    }
}
