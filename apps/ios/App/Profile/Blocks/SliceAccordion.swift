import Artwork
import SwiftUI

/// Web `SliceAccordion` (`components/ui/accordion/SliceAccordion.tsx` +
/// `sliceLayout.ts`): the backdrop accordion, one component for the
/// landing's Favourites and Stats' Finished in the year. Two forms
/// (`SliceAccordionForm`): stacked strips (`300 pt` open / `56 pt` closed,
/// 8 apart) in a narrow column, and the web's desktop row (slices side by
/// side, 340 high, the open one growing 7) where the accordion gets 768 pt
/// or more. It owns which slice is open and its form; each section gives
/// only its slices (`ShowSlice`, or a slice of its own).
struct SliceAccordion<Slices: View>: View {
    /// How many slices it has, so one is open whatever answer comes in.
    let count: Int
    @ViewBuilder let slices: (SliceAccordionState) -> Slices

    @Environment(\.kitWide) private var kitWide
    @Environment(\.librarySidebarBeside) private var sidebarBeside
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var open = 0
    /// The width the accordion gets: it picks the form, and the row's
    /// pictures are this wide. Changes only with the pose or the sidebar,
    /// never per frame.
    @State private var width: CGFloat?

    var body: some View {
        let open = min(open, max(0, count - 1))
        let row = SliceAccordionForm.isRow(width: width, windowWide: kitWide, sidebarBeside: sidebarBeside)
        let state = SliceAccordionState(open: open, row: row, width: width, select: select)
        // One container in both forms, so a pose change or the sidebar moves
        // the same slices.
        let layout = row ? AnyLayout(SliceRowLayout(open: open)) : AnyLayout(VStackLayout(spacing: Spacing.s8))

        layout {
            slices(state)
        }
        .sensoryFeedback(.selection, trigger: open)
        .onGeometryChange(for: CGFloat.self) { $0.size.width.rounded() } action: { width = $0 }
    }

    private func select(_ index: Int) {
        withAnimation(reduceMotion ? nil : .spring(duration: 0.3, bounce: 0.08)) {
            open = index
        }
    }
}

/// What a slice reads from its accordion.
struct SliceAccordionState {
    let open: Int
    /// The web's desktop row, not the stacked strips.
    let row: Bool
    let width: CGFloat?
    let select: (Int) -> Void

    func isOpen(_ index: Int) -> Bool { open == index }

    /// A slice's height. `openStacked`: an open strip's own height, where a
    /// slice has less to show than a series (Favourites' intro, 220).
    func height(open: Bool, openStacked: CGFloat = 300) -> CGFloat {
        if row { return SliceRowLayout.height }
        return open ? openStacked : 56
    }

    /// The row's picture is the accordion's size whatever the slice's (the
    /// web's `SLICE_PICTURE`, `100cqw`): the slice only clips it, centred, so
    /// it never stretches as it opens. Nil when stacked.
    var pictureSize: CGSize? {
        row ? width.map { CGSize(width: $0, height: SliceRowLayout.height) } : nil
    }
}

/// A fact under a slice's title and its icon (the web's `Fact`).
struct SliceFact {
    let text: String
    let glyph: Glyph
}

/// Web `showSlice` (`accordion/showSlice.tsx` + `slice.tsx`): a series as a
/// slice of the accordion. Closed, the picture under a black veil; open, the
/// Feature title art and its facts, the ⋯ top right. A place with something
/// more passes it: `corner` top left (the visitor's relation pill), `foot`
/// along the bottom (a suggestion's Add to favourites), `dim` for a slice
/// offered rather than chosen (the web's `SliceBackdrop dim`).
struct ShowSlice<Corner: View, Foot: View>: View {
    let accordion: SliceAccordionState
    let index: Int
    let title: String
    let logo: String
    let backdrop: String
    let backdropColor: String
    let facts: [SliceFact]
    let route: SeriesRoute
    /// The name the snapshot suites find the slice's frame by.
    let frameName: String
    var dim = false
    var onMore: ((CGRect) -> Void)?
    @ViewBuilder var corner: Corner
    @ViewBuilder var foot: Foot

    @Environment(\.kitWide) private var kitWide

    private var isOpen: Bool { accordion.isOpen(index) }
    private var hasFoot: Bool { Foot.self != EmptyView.self }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)

        ZStack(alignment: .top) {
            Group {
                if isOpen {
                    NavigationLink(value: route) {
                        visual
                    }
                    .buttonStyle(TileButton())
                    .seriesZoomSource(route)
                } else {
                    Button {
                        accordion.select(index)
                    } label: {
                        visual
                            .contentShape(shape)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Show \(title)")
                }
            }

            if isOpen {
                HStack {
                    corner
                    Spacer(minLength: 0)
                    if let onMore {
                        MoreCircleButton(accessibilityLabel: "More actions for \(title)", action: onMore)
                    }
                }
                .padding(Spacing.s16)
            }

            if isOpen && hasFoot {
                VStack {
                    Spacer(minLength: 0)
                    HStack {
                        foot
                        Spacer(minLength: 0)
                    }
                }
                .padding(Spacing.s16)
                .padding(.top, 44)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: accordion.height(open: isOpen))
        .clipShape(shape)
        .contentShape(shape)
        .recordsSnapshotFrame(frameName)
        .overlay {
            shape.strokeBorder(.white.opacity(dim ? 0.06 : 0.1), lineWidth: 1)
                .allowsHitTesting(false)
        }
    }

    private var visual: some View {
        Color(.groundDeep)
            .overlay {
                Group {
                    if !backdrop.isEmpty {
                        Picture(backdrop, .hero, slot: .card)
                            .scaledToFill()
                    } else {
                        Color(ink: backdropColor)
                    }
                }
                .modifier(RowPicture(size: accordion.pictureSize))
                .modifier(SliceDesaturate(active: dim))
                .overlay {
                    Color.black.opacity(dim ? (isOpen ? 0.28 : 0.68) : (isOpen ? 0.2 : 0.5))
                }
                .overlay { featureShade }
                .allowsHitTesting(false)
            }
            .frame(maxWidth: .infinity)
            .frame(height: accordion.height(open: isOpen))
            .clipped()
            .overlay(alignment: .bottomLeading) {
                if isOpen {
                    VStack(alignment: .leading, spacing: 18) {
                        TitleArt(
                            logo: logo,
                            title: title,
                            variant: .card,
                            box: CGSize(width: kitWide ? 260 : 200, height: kitWide ? 64 : 48),
                            lines: 2
                        )

                        if !facts.isEmpty {
                            FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
                                ForEach(facts, id: \.text) { fact in
                                    MetaItem(text: fact.text, glyph: fact.glyph)
                                }
                            }
                        }
                    }
                    // The row's open slice: the web's fixed 440 at 24 in and
                    // 26 up, so the facts never re-wrap as the slice opens.
                    .frame(width: accordion.row ? 440 : nil, alignment: .leading)
                    .padding(.horizontal, accordion.row ? Spacing.s24 : Spacing.s16)
                    .padding(.bottom, hasFoot ? 64 : (accordion.row ? 26 : Spacing.s16))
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
}

extension ShowSlice where Corner == EmptyView, Foot == EmptyView {
    init(
        accordion: SliceAccordionState,
        index: Int,
        title: String,
        logo: String,
        backdrop: String,
        backdropColor: String,
        facts: [SliceFact],
        route: SeriesRoute,
        frameName: String,
        onMore: ((CGRect) -> Void)? = nil
    ) {
        self.init(
            accordion: accordion,
            index: index,
            title: title,
            logo: logo,
            backdrop: backdrop,
            backdropColor: backdropColor,
            facts: facts,
            route: route,
            frameName: frameName,
            onMore: onMore,
            corner: { EmptyView() },
            foot: { EmptyView() }
        )
    }
}

/// Which form the accordion takes. The web turns its stacked strips into the
/// desktop row at `xl` (1280 px window); the Duo is never that wide, so the
/// app takes the row at its one wide step, 768, measured on the width the
/// accordion actually gets (owner, 11 Dec: open wide with the sidebar
/// closed, "vertical like desktop web"). Beside the sidebar the column is
/// about 390 and stays stacked.
enum SliceAccordionForm {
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

private struct SliceDesaturate: ViewModifier {
    let active: Bool

    func body(content: Content) -> some View {
        if active {
            content.saturation(0.5)
        } else {
            content
        }
    }
}
