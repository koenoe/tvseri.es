import Artwork
import Core
import SwiftUI

/// Just below the first screen: "Created by" and, 12 under it, the cast's
/// faces, which open Cast & crew (the web's `CreatedBy` and `CastStack`;
/// Guide · Components, Cast faces). Open wide they keep the hero's column.
struct CreatorsAndCast: View {
    let series: Series
    let onCast: () -> Void

    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.kitWide) private var kitWide
    @Environment(AppModel.self) private var model: AppModel?

    var body: some View {
        if !series.creators.isEmpty || series.cast != nil {
            // Matches web's `CAST_SPACE` (`mt-8 md:mt-9`: 32 pt phone / 36 pt wide)
            // between "Created by:" and the cast avatars.
            VStack(alignment: .leading, spacing: kitWide ? Spacing.s32 + Spacing.s4 : Spacing.s32) {
                if !series.creators.isEmpty {
                    createdBy
                }
                if let cast = series.cast, !cast.faces.isEmpty {
                    CastStack(cast: cast, onCast: onCast)
                }
            }
            .frame(maxWidth: leadingPane ?? .infinity, alignment: .leading)
            // Cast & crew's kept copy, read in while the faces show: a tap
            // gives no press to warm it on, and the sheet's first frame
            // reads it (`CreditsPanelBody`).
            .task(id: series.id) {
                guard series.id > 0 else { return }
                _ = await model?.restore(.credits(of: series.id))
            }
        }
    }

    /// "Created by:" at white/60, the names semibold white, one wrapping
    /// line in `bodySm`.
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility

    private var createdBy: some View {
        var label = AttributedString(localized: .seriesCreatedBy)
        label.foregroundColor = .white.opacity(0.6)
        var names = AttributedString(" " + series.creators.map(\.name).joined(separator: ", "))
        names.foregroundColor = .white
        names.font = Font(
            KitFont.uiFont(
                face: .inter,
                size: 14,
                weight: .medium,
                textStyle: .subheadline,
                typeSize: typeSize,
                legibility: legibility
            )
        )
        // `CreatedBy`: the whole line `text-body-sm font-medium`.
        return Text(label + names)
            .kitFont(.bodySm, weight: .medium)
    }
}

/// The cast's faces at web production's sizes (owner, 6 Dec, over the
/// guide's 48/56; the web's `CastStack` and `Cast`). Closed and held tall the
/// phone's six slots across the whole column, each a sixth of the width
/// plus its share of the 10 pt overlaps ((width + 50) / 6: about 75 closed,
/// about 109 held tall), five faces and "+N". Open wide the desktop's 96 pt
/// faces, each over the last by 16, as many as fit the hero column, then
/// "+N". A 2 pt white ring; "+N" on the web's panel glass in the same circle
/// (17 pt semibold, 13 from four digits).
private struct CastStack: View {
    let cast: Series.Cast
    let onCast: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let wide = pose == .wide
        let overlap: CGFloat = wide ? Spacing.s16 : Spacing.s4 + Spacing.s6
        let count = shown(wide: wide, overlap: overlap)

        CastStackLayout(wide: wide, overlap: overlap) {
            ForEach(cast.faces.prefix(count)) { person in
                // The largest face file TMDB has (w276), not the 72 pt slot.
                Picture(person.image, .face, slot: .poster)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
                    .contentShape(.circle)
                    .onTapGesture(perform: onCast)
                    .castFacePreview(person, onOpenCredits: onCast)
            }
            if let more = more(hidden: cast.faces.count - count) {
                Text(more.text)
                    .font(Font(KitFont.uiFont(face: .inter, size: more.long ? 13 : 17, weight: .semibold, textStyle: nil, typeSize: typeSize, legibility: legibility)))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .padding(.horizontal, Spacing.s4)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .panelGlass(in: .circle)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
                    .contentShape(.circle)
                    .onTapGesture(perform: onCast)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(cast.label)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction(.default, onCast)
        .accessibilityAction(named: Text("Open cast and crew"), onCast)
    }

    /// Five faces closed and held tall (the sixth slot is "+N"); open wide as
    /// many 96 pt faces as leave room for "+N" in the hero column (`leadingPane`).
    private func shown(wide: Bool, overlap: CGFloat) -> Int {
        guard wide else { return min(5, cast.faces.count) }
        let width = leadingPane ?? 420
        let size: CGFloat = 96
        let step = size - overlap
        let slots = max(1, Int((width - size) / step) + 1)
        let needsMore = (cast.more != nil) || cast.faces.count > slots
        return min(cast.faces.count, needsMore ? max(1, slots - 1) : slots)
    }

    /// The server's "+N", plus any faces this width leaves out.
    private func more(hidden: Int) -> (text: String, long: Bool)? {
        let server = cast.more.flatMap { Int($0.filter(\.isNumber)) } ?? 0
        let total = server + hidden
        return total > 0 ? ("+\(total.formatted())", total >= 1000) : nil
    }
}

/// Synchronous layout for `CastStack`: computes circle diameter directly from
/// `proposal.width` on layout pass 0 (avoiding the `@State width` 1-frame jump
/// from 8 pt to 75/109 pt on closed and held tall).
private struct CastStackLayout: Layout {
    let wide: Bool
    let overlap: CGFloat

    private func circleSize(for width: CGFloat) -> CGFloat {
        wide ? 96 : max(0, (width + overlap * 5) / 6)
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 0
        return CGSize(width: width, height: circleSize(for: width))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let size = circleSize(for: bounds.width)
        guard size > 0 else { return }
        let step = size - overlap
        let childProposal = ProposedViewSize(width: size, height: size)
        for (index, subview) in subviews.enumerated() {
            subview.place(
                at: CGPoint(x: bounds.minX + CGFloat(index) * step, y: bounds.minY),
                anchor: .topLeading,
                proposal: childProposal
            )
        }
    }
}
