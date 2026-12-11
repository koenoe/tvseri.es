import Artwork
import AuthenticationServices
import Core
import SwiftUI

/// Web `Favourites` (`favourites/FavouriteSlice.tsx` + `EmptySlices.tsx` +
/// `SliceAccordion.tsx`): a 5-item accordion with clipped backdrops, owner
/// finished suggestions when empty, and visitor `RelationPill`. Two forms of
/// the one accordion (`FavouritesForm`): stacked strips (`300 pt` open /
/// `56 pt` collapsed) in a narrow column, and the web's desktop row
/// (`sliceLayout.ts` at `xl`: slices side by side, 340 high, the open one
/// growing 7) where the accordion gets 768 pt or more.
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
    @Environment(\.librarySidebarBeside) private var sidebarBeside
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    @State private var openIndex = 0
    /// The width the accordion gets (the page's column less its margins):
    /// it picks the form, and the row's pictures are this wide. Changes only
    /// with the pose or the sidebar, never per frame.
    @State private var width: CGFloat?

    /// The web's desktop row (`FavouritesForm`).
    private var row: Bool {
        FavouritesForm.isRow(width: width, windowWide: kitWide, sidebarBeside: sidebarBeside)
    }

    /// The slices' container: one tree in both forms, so a pose change or the
    /// sidebar moves the same slices.
    private var accordion: AnyLayout {
        row ? AnyLayout(SliceRowLayout(open: openIndex)) : AnyLayout(VStackLayout(spacing: Spacing.s8))
    }

    private func sliceHeight(open: Bool, intro: Bool = false) -> CGFloat {
        if row { return SliceRowLayout.height }
        return open ? (intro ? 220 : 300) : 56
    }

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

            if !items.isEmpty {
                accordion {
                    ForEach(Array(items.enumerated()), id: \.element.id) { index, slice in
                        favouriteSlice(slice, index: index, isSuggestion: false)
                    }
                }
                .sensoryFeedback(.selection, trigger: openIndex)
            } else if isOwner {
                accordion {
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
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width.rounded() } action: { width = $0 }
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
            ZStack(alignment: row ? .leading : .bottomLeading) {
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
                    .frame(width: row ? 300 : nil, alignment: .leading)
                    .padding(.horizontal, Spacing.s32)
                    .padding(.vertical, Spacing.s24)
                } else {
                    GlyphIcon(glyph: .heart16, size: 18)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: sliceHeight(open: isOpen, intro: true))
            .clipShape(shape)
            .contentShape(shape)
            .overlay { shape.strokeBorder(.white.opacity(0.1), lineWidth: 1).allowsHitTesting(false) }
        }
        .buttonStyle(.plain)
    }

    private func favouriteSlice(_ slice: ProfileOverview.FavouriteSlice, index: Int, isSuggestion: Bool) -> some View {
        let isOpen = openIndex == index
        let favourite = model.listState(.favorites, seriesID: slice.seriesId, fallback: slice.inFavourites)
        let isFavourite = favourite.isOn ?? slice.inFavourites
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
                            model.press(
                                .favorites,
                                seriesID: slice.seriesId,
                                fallback: slice.inFavourites,
                                toast: toast,
                                signIn: webAuthenticationSession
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
                        Spacer(minLength: 0)
                    }
                }
                .padding(Spacing.s16)
                .padding(.top, 44)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: sliceHeight(open: isOpen))
        .clipShape(shape)
        .contentShape(shape)
        .recordsSnapshotFrame("favourites-slice-\(index)")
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
                // The row's picture is the accordion's size whatever the
                // slice's (the web's `SLICE_PICTURE`, `100cqw`): the slice
                // only clips it, centred, so it never stretches as it opens.
                .modifier(RowPicture(size: row ? width.map { CGSize(width: $0, height: SliceRowLayout.height) } : nil))
                .modifier(SuggestionDesaturate(active: isSuggestion))
                .overlay {
                    Color.black.opacity(isSuggestion ? (isOpen ? 0.28 : 0.68) : (isOpen ? 0.2 : 0.5))
                }
                .overlay { featureShade }
                .allowsHitTesting(false)
            }
            .frame(maxWidth: .infinity)
            .frame(height: sliceHeight(open: isOpen))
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
                    // The row's open slice: the web's fixed 440 at 24 in and
                    // 26 up, so the facts never re-wrap as the slice opens.
                    .frame(width: row ? 440 : nil, alignment: .leading)
                    .padding(.horizontal, row ? Spacing.s24 : Spacing.s16)
                    .padding(.bottom, isSuggestion ? 64 : (row ? 26 : Spacing.s16))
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

}

/// Which form the Favourites accordion takes. The web turns its stacked
/// strips into the desktop row at `xl` (1280 px window); the Duo is never
/// that wide, so the app takes the row at its one wide step, 768, measured
/// on the width the accordion actually gets (owner, 11 Dec: open wide with
/// the sidebar closed, "vertical like desktop web"). Beside the sidebar the
/// column is about 390 and stays stacked.
enum FavouritesForm {
    static let rowWidth: CGFloat = 768

    /// Before the width is measured, the environment's answer: the window is
    /// wide and the page has all of it (no sidebar beside), so the first
    /// frame is already in its form.
    static func isRow(width: CGFloat?, windowWide: Bool, sidebarBeside: Bool) -> Bool {
        if let width { return width >= rowWidth }
        return windowWide && !sidebarBeside
    }
}

/// The web's desktop accordion row (`sliceLayout.ts` at `xl`): slices side
/// by side 8 apart, each `flex: 1 1 0` and the open one growing 7, all 340
/// high. Changing `open` inside an animation moves only the slices' frames.
struct SliceRowLayout: Layout {
    var open: Int
    var spacing: CGFloat = Spacing.s8

    static let height: CGFloat = 340
    static let grow: CGFloat = 7

    static func widths(total: CGFloat, count: Int, open: Int, spacing: CGFloat = Spacing.s8) -> [CGFloat] {
        guard count > 0 else { return [] }
        let free = max(0, total - spacing * CGFloat(count - 1))
        let unit = free / (CGFloat(count - 1) + grow)
        return (0..<count).map { $0 == open ? unit * grow : unit }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        CGSize(width: proposal.width ?? 0, height: Self.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let widths = Self.widths(total: bounds.width, count: subviews.count, open: open, spacing: spacing)
        var x = bounds.minX
        for (subview, width) in zip(subviews, widths) {
            subview.place(at: CGPoint(x: x, y: bounds.minY), proposal: ProposedViewSize(width: width, height: Self.height))
            x += width + spacing
        }
    }
}

private struct RowPicture: ViewModifier {
    let size: CGSize?

    func body(content: Content) -> some View {
        if let size {
            content.frame(width: size.width, height: size.height)
        } else {
            content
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
