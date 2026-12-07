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

    var body: some View {
        if !series.creators.isEmpty || series.cast != nil {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                if !series.creators.isEmpty {
                    createdBy
                }
                if let cast = series.cast, !cast.faces.isEmpty {
                    Button(action: onCast) {
                        CastStack(cast: cast)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(cast.label)
                }
            }
            .frame(maxWidth: leadingPane ?? .infinity, alignment: .leading)
        }
    }

    /// "Created by:" at white/60, the names semibold white, one wrapping
    /// line in `bodySm`.
    private var createdBy: some View {
        var label = AttributedString(localized: .seriesCreatedBy)
        label.foregroundColor = .white.opacity(0.6)
        var names = AttributedString(" " + series.creators.map(\.name).formatted(.list(type: .and)))
        names.foregroundColor = .white
        names.inlinePresentationIntent = .stronglyEmphasized
        return Text(label + names)
            .kitFont(.bodySm)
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

    @Environment(\.pose) private var pose
    @State private var width: CGFloat = 0

    var body: some View {
        let wide = pose == .wide
        let overlap: CGFloat = wide ? Spacing.s16 : Spacing.s4 + Spacing.s6
        let size: CGFloat = wide ? 96 : max(0, (width + overlap * 5) / 6)
        Color.clear
            .frame(height: size)
            .frame(maxWidth: .infinity)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
            .overlay(alignment: .leading) {
                if size > 0 {
                    row(shown: shown(size: size, overlap: overlap), size: size, overlap: overlap)
                }
            }
            .accessibilityHidden(true)
    }

    /// Five faces closed and held tall (the sixth slot is "+N"); open wide as
    /// many as leave room for "+N" in the column.
    private func shown(size: CGFloat, overlap: CGFloat) -> Int {
        guard pose == .wide else { return min(5, cast.faces.count) }
        let step = size - overlap
        let slots = max(1, Int((width - size) / step) + 1)
        let needsMore = (cast.more != nil) || cast.faces.count > slots
        return min(cast.faces.count, needsMore ? max(1, slots - 1) : slots)
    }

    private func row(shown: Int, size: CGFloat, overlap: CGFloat) -> some View {
        HStack(spacing: -overlap) {
            ForEach(cast.faces.prefix(shown)) { person in
                // The largest face file TMDB has (w276), not the 72 pt slot.
                Picture(person.image, .face, slot: .poster)
                    .frame(width: size, height: size)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
            }
            if let more = more(hidden: cast.faces.count - shown) {
                Text(more.text)
                    .font(.custom("Inter", size: more.long ? 13 : 17).weight(.semibold))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .padding(.horizontal, Spacing.s4)
                    .frame(width: size, height: size)
                    .background(.regularMaterial, in: .circle)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
            }
        }
    }

    /// The server's "+N", plus any faces this width leaves out.
    private func more(hidden: Int) -> (text: String, long: Bool)? {
        let server = cast.more.flatMap { Int($0.filter(\.isNumber)) } ?? 0
        let total = server + hidden
        return total > 0 ? ("+\(total.formatted())", total >= 1000) : nil
    }
}
