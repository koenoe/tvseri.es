import Core
import SwiftUI

/// Just below the first screen: "Created by" and the cast's faces, which
/// open Cast and crew. Open wide they keep the hero's column.
struct CreatorsAndCast: View {
    let series: Series
    let onCast: () -> Void

    var body: some View {
        if !series.creators.isEmpty || series.cast != nil {
            FoldPanes {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    if !series.creators.isEmpty {
                        createdBy
                    }
                    if let cast = series.cast, !cast.faces.isEmpty {
                        Button(action: onCast) {
                            CastFaces(cast: cast)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(cast.label)
                    }
                }
            } trailing: {
                EmptyView()
            }
        }
    }

    /// "Created by:" quiet, the names in white, as one wrapping line.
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

/// Overlapping faces with a white ring, then "+N" in a same-size circle: as
/// many as fit the column, never wrapping.
private struct CastFaces: View {
    let cast: Series.Cast

    @Environment(\.pose) private var pose
    @ScaledMetric(relativeTo: .body) private var scale: CGFloat = 1

    var body: some View {
        let size = (pose == .wide ? 56 : 48) * min(scale, 1.4)
        ViewThatFits(in: .horizontal) {
            ForEach((1...max(1, cast.faces.count)).reversed(), id: \.self) { shown in
                row(shown: shown, size: size)
            }
        }
        .accessibilityHidden(true)
    }

    private func row(shown: Int, size: CGFloat) -> some View {
        HStack(spacing: -6) {
            ForEach(cast.faces.prefix(shown)) { person in
                Picture(person.image, .face)
                    .frame(width: size, height: size)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
            }
            if let more = more(hidden: cast.faces.count - shown) {
                Text(more)
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(.white)
                    .frame(width: size, height: size)
                    .background(Color(.groundDeep), in: .circle)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
            }
        }
        .fixedSize()
    }

    /// The server's "+N", plus any faces this width leaves out.
    private func more(hidden: Int) -> String? {
        let server = cast.more.flatMap { Int($0.drop { !$0.isNumber }) } ?? 0
        let total = server + hidden
        return total > 0 ? "+\(total)" : nil
    }
}
