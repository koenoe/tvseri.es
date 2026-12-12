import Core
import SwiftUI

/// The web's BigKey (`BigKey.tsx`) at sheet size: the still, then the label
/// over its meta line ("S03E05 · Children", or the reason it's off), plus an
/// optional return estimate + 3-bar confidence meter when caught up on a
/// renewed series with no air date.
struct BigKey: View {
    let title: LocalizedStringResource
    let glyph: Glyph
    /// The server's words under the label; nil keeps the empty line.
    var meta: String?
    /// Caught up on a renewed series with no air date: "S04 · probably 2027" + confidence meter.
    var estimate: SeriesMe.Remote.NextKey.Estimate? = nil
    /// The next episode's still, '' for none.
    var still = ""
    var state = RemoteKeyState.ready
    let action: () -> Void

    @Environment(\.remoteDensity) private var density
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Button(action: press) {
            HStack(spacing: Spacing.s12) {
                BigKeyStill(still: still, glyph: glyph, pending: state == .pending)
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    Text(title)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(state == .off ? Color.rkW40 : Color.rkText)
                        .lineLimit(lines)
                    if let meta, !meta.isEmpty {
                        Text(meta)
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(Color.rkMeta)
                            .lineLimit(state == .off ? nil : lines)
                    }
                    if let estimate {
                        HStack(spacing: Spacing.s6) {
                            Text(estimate.text)
                                .kitFont(.meta, weight: .medium)
                                .monospacedDigit()
                                .foregroundStyle(Color.rkText)
                                .lineLimit(lines)
                            estimateMeter(estimate.confidence)
                        }
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(estimate.spoken)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(density.bigKeyPadding)
            .frame(maxWidth: .infinity, minHeight: density.bigKeyHeight)
        }
        .buttonStyle(RemoteKeyStyle(isOff: state == .off))
        .disabled(state == .off)
    }

    private func estimateMeter(_ confidence: Series.NextSeason.Confidence) -> some View {
        let lit: Int = switch confidence {
        case .high: 3
        case .medium: 2
        case .low: 1
        case .unknown: 0
        }
        let heights: [CGFloat] = [5, 7, 9]
        return HStack(alignment: .bottom, spacing: 1.5) {
            ForEach(0..<3, id: \.self) { index in
                RoundedRectangle(cornerRadius: 1)
                    .fill(index < lit ? Color.rkText : Color.rkText.opacity(0.18))
                    .frame(width: 3, height: heights[index])
            }
        }
        .accessibilityHidden(true)
    }

    /// One line each, as the web; at accessibility sizes they wrap instead.
    private var lines: Int? {
        typeSize.isAccessibilitySize ? nil : 1
    }

    private func press() {
        guard state != .pending else { return }
        action()
    }
}
