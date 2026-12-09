import Artwork
import Core
import SwiftUI

/// Web `Favourites` (`favourites/FavouriteSlice.tsx` + `EmptySlices.tsx` +
/// `SliceAccordion.tsx`): vertical 5-item accordion (`300 pt` open / `56 pt`
/// collapsed) with clipped backdrops, owner finished suggestions when empty, and
/// visitor `RelationPill`.
struct ProfileFavouritesSection: View {
    @Bindable var session: ProfileSession
    let favourites: ProfileOverview.Favourites
    let isOwner: Bool
    let isDayZero: Bool
    let username: String
    let toast: ToastCenter
    var onOpenFavourites: () -> Void = {}
    var onOpenRemote: (Int, String, String, String, String, CGRect) -> Void = { _, _, _, _, _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var openIndex = 0
    @State private var addedIDs: Set<Int> = []
    @State private var busyIDs: Set<Int> = []

    var body: some View {
        let items = Array(favourites.items.prefix(5))
        let suggestions = Array(favourites.suggestions.prefix(4))

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(
                title: "Favourites",
                trailing: {
                    if !items.isEmpty && favourites.totalCount > 0 {
                        ProfileHeadLink(title: favourites.totalCount.formatted(), action: onOpenFavourites)
                    }
                }
            )

            if !items.isEmpty {
                VStack(spacing: Spacing.s8) {
                    ForEach(Array(items.enumerated()), id: \.element.id) { index, slice in
                        favouriteSlice(slice, index: index, isSuggestion: false)
                    }
                }
                .sensoryFeedback(.selection, trigger: openIndex)
            } else if isOwner {
                VStack(spacing: Spacing.s8) {
                    introSlice
                    ForEach(Array(suggestions.enumerated()), id: \.element.id) { offset, slice in
                        favouriteSlice(slice, index: offset + 1, isSuggestion: true)
                    }
                }
                .sensoryFeedback(.selection, trigger: openIndex)
            } else {
                ProfileEmptyState(
                    glyph: .heart16,
                    title: "No favourites yet",
                    subtitle: "\(username) hasn’t picked any yet."
                )
            }
        }
    }

    private var introSlice: some View {
        let isOpen = openIndex == 0
        let shape = RoundedRectangle(cornerRadius: 12)
        let copy: String = if isDayZero {
            "Your favourites will open your profile."
        } else if !favourites.suggestions.isEmpty {
            "Favourites lead your profile. Here are a few series you’ve finished."
        } else {
            "Favourites lead your profile."
        }

        return Button {
            withAnimation(reduceMotion ? nil : .spring(duration: 0.3, bounce: 0.08)) {
                openIndex = 0
            }
        } label: {
            ZStack(alignment: .bottomLeading) {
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
                    .padding(.horizontal, Spacing.s32)
                    .padding(.vertical, Spacing.s24)
                } else {
                    GlyphIcon(glyph: .heart16, size: 18)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: isOpen ? 220 : 56)
            .clipShape(shape)
            .contentShape(shape)
            .overlay { shape.strokeBorder(.white.opacity(0.1), lineWidth: 1).allowsHitTesting(false) }
        }
        .buttonStyle(.plain)
    }

    private func favouriteSlice(_ slice: ProfileOverview.FavouriteSlice, index: Int, isSuggestion: Bool) -> some View {
        let isOpen = openIndex == index
        let isFavourite = slice.inFavourites || addedIDs.contains(slice.seriesId)
        let shape = RoundedRectangle(cornerRadius: 12)
        let route = SeriesRoute(
            id: slice.seriesId,
            source: "profile-favourites",
            color: slice.backdropColor,
            backdrop: slice.backdrop
        )

        return ZStack(alignment: .top) {
            Group {
                if isOpen {
                    NavigationLink(value: route) {
                        sliceVisual(slice, isOpen: true, isSuggestion: isSuggestion)
                    }
                    .buttonStyle(TileButton())
                    .seriesZoomSource(route)
                } else {
                    Button {
                        withAnimation(reduceMotion ? nil : .spring(duration: 0.3, bounce: 0.08)) {
                            openIndex = index
                        }
                    } label: {
                        sliceVisual(slice, isOpen: false, isSuggestion: isSuggestion)
                            .contentShape(shape)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Show \(slice.title)")
                }
            }

            if isOpen {
                HStack {
                    if let relation = slice.relation, !isOwner {
                        RelationPill(badge: relation, variant: .slice)
                    }
                    Spacer(minLength: 0)
                    if !isSuggestion {
                        MoreCircleButton(accessibilityLabel: "More actions for \(slice.title)") { frame in
                            onOpenRemote(
                                slice.seriesId,
                                slice.title,
                                "",
                                slice.backdrop,
                                slice.backdropColor,
                                frame
                            )
                        }
                    }
                }
                .padding(Spacing.s16)
            }

            if isOpen && isSuggestion {
                VStack {
                    Spacer(minLength: 0)
                    HStack {
                        Button {
                            toggleSuggestionFavourite(slice, currentlyOn: isFavourite)
                        } label: {
                            HStack(spacing: Spacing.s6) {
                                GlyphIcon(glyph: isFavourite ? .heartFilled16 : .heart16, size: 16)
                                Text(isFavourite ? "In your favourites" : "Add to favourites")
                                    .lineLimit(1)
                            }
                        }
                        .buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: false))
                        .disabled(busyIDs.contains(slice.seriesId))
                        Spacer(minLength: 0)
                    }
                }
                .padding(Spacing.s16)
                .padding(.top, 44)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: isOpen ? 300 : 56)
        .clipShape(shape)
        .contentShape(shape)
        .overlay {
            shape.strokeBorder(.white.opacity(isSuggestion ? 0.06 : 0.1), lineWidth: 1)
                .allowsHitTesting(false)
        }
    }

    private func sliceVisual(_ slice: ProfileOverview.FavouriteSlice, isOpen: Bool, isSuggestion: Bool) -> some View {
        Color(.groundDeep)
            .overlay {
                Group {
                    if !slice.backdrop.isEmpty {
                        Picture(slice.backdrop, .hero, slot: .card)
                            .scaledToFill()
                    } else {
                        Color(ink: slice.backdropColor)
                    }
                }
                .modifier(SuggestionDesaturate(active: isSuggestion))
                .overlay {
                    Color.black.opacity(isSuggestion ? (isOpen ? 0.28 : 0.68) : (isOpen ? 0.2 : 0.5))
                }
                .overlay { featureShade }
                .allowsHitTesting(false)
            }
            .frame(maxWidth: .infinity)
            .frame(height: isOpen ? 300 : 56)
            .clipped()
            .overlay(alignment: .bottomLeading) {
                if isOpen {
                    VStack(alignment: .leading, spacing: 18) {
                        TitleArt(
                            logo: slice.logo,
                            title: slice.title,
                            variant: .card,
                            box: CGSize(width: kitWide ? 260 : 200, height: kitWide ? 64 : 48),
                            lines: 2
                        )

                        if !slice.facts.isEmpty {
                            let shownFacts = Array(slice.facts.prefix(isOwner ? 4 : 3))
                            FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
                                ForEach(shownFacts, id: \.self) { fact in
                                    MetaItem(text: fact, glyph: glyphForFact(fact))
                                }
                            }
                        }
                    }
                    .padding(.horizontal, Spacing.s16)
                    .padding(.bottom, isSuggestion ? 64 : Spacing.s16)
                }
            }
    }

    private var featureShade: some View {
        let artShade = Color(.sRGB, red: 12 / 255, green: 15 / 255, blue: 16 / 255)
        return ZStack {
            LinearGradient(
                stops: [
                    .init(color: artShade.opacity(0.96), location: 0),
                    .init(color: artShade.opacity(kitWide ? 0.72 : 0.60), location: kitWide ? 0.42 : 0.45),
                    .init(color: .clear, location: kitWide ? 0.78 : 0.80),
                ],
                startPoint: .bottom,
                endPoint: .top
            )

            if kitWide {
                LinearGradient(
                    stops: [
                        .init(color: artShade.opacity(0.96), location: 0),
                        .init(color: artShade.opacity(0.70), location: 0.45),
                        .init(color: artShade.opacity(0.10), location: 0.85),
                    ],
                    startPoint: .leading,
                    endPoint: .trailing
                )
            }
        }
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

    private func toggleSuggestionFavourite(_ slice: ProfileOverview.FavouriteSlice, currentlyOn: Bool) {
        guard !busyIDs.contains(slice.seriesId) else { return }
        busyIDs.insert(slice.seriesId)
        if currentlyOn {
            addedIDs.remove(slice.seriesId)
        } else {
            addedIDs.insert(slice.seriesId)
        }
        Task {
            defer { busyIDs.remove(slice.seriesId) }
            do {
                _ = try await model.applyMutation(
                    slice.seriesId,
                    region: session.region,
                    command: .setInList(list: .favorites, value: !currentlyOn)
                )
            } catch {
                if currentlyOn {
                    addedIDs.insert(slice.seriesId)
                } else {
                    addedIDs.remove(slice.seriesId)
                }
                toast.show("Couldn’t update favourites.", isError: true)
            }
        }
    }
}

private struct SuggestionDesaturate: ViewModifier {
    let active: Bool

    func body(content: Content) -> some View {
        if active {
            content.saturation(0.5)
        } else {
            content
        }
    }
}
