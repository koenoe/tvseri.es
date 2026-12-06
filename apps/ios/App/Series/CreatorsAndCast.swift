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

/// The overlapping faces with a 2 pt white ring, then "+N" in a same-size
/// circle (`groundDeep`, 13 pt semibold, tabular). Closed and held tall the
/// web phone's six slots at 48 pt, each over the last by 10; open wide 56 pt
/// over by 6, as many as fit the column, never wrapping.
private struct CastStack: View {
    let cast: Series.Cast

    @Environment(\.pose) private var pose

    var body: some View {
        let size: CGFloat = pose == .wide ? 56 : 48
        let overlap: CGFloat = pose == .wide ? Spacing.s6 : Spacing.s4 + Spacing.s6
        ViewThatFits(in: .horizontal) {
            ForEach((1...max(1, maxFaces)).reversed(), id: \.self) { shown in
                row(shown: shown, size: size, overlap: overlap)
            }
        }
        .accessibilityHidden(true)
    }

    /// Closed and held tall five faces and "+N" (six slots); open wide all
    /// the faces the answer has, as many as fit.
    private var maxFaces: Int {
        pose == .wide ? cast.faces.count : min(5, cast.faces.count)
    }

    private func row(shown: Int, size: CGFloat, overlap: CGFloat) -> some View {
        HStack(spacing: -overlap) {
            ForEach(cast.faces.prefix(shown)) { person in
                Picture(person.image, .face)
                    .frame(width: size, height: size)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
            }
            if let more = more(hidden: cast.faces.count - shown) {
                Text(more)
                    .kitFont(.meta, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .minimumScaleFactor(0.7)
                    .lineLimit(1)
                    .padding(.horizontal, Spacing.s4)
                    .frame(width: size, height: size)
                    .background(Color(.groundDeep), in: .circle)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
            }
        }
        .fixedSize()
    }

    /// The server's "+N", plus any faces this width leaves out.
    private func more(hidden: Int) -> String? {
        let server = cast.more.flatMap { Int($0.filter(\.isNumber)) } ?? 0
        let total = server + hidden
        return total > 0 ? "+\(total.formatted())" : nil
    }
}
