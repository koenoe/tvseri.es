import SwiftUI

/// The web's BigKey (`BigKey.tsx`) at sheet size: the still, then the label
/// over its meta line ("S03E05 · Children", or the reason it's off). An
/// empty meta line keeps its height, so the label never moves as it
/// arrives.
struct BigKey: View {
    let title: LocalizedStringResource
    let glyph: Glyph
    /// The server's words under the label; nil keeps the empty line.
    var meta: String?
    /// The next episode's still, '' for none.
    var still = ""
    var state = RemoteKeyState.ready
    let action: () -> Void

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
                    metaLine
                }
                Spacer(minLength: 0)
            }
            .padding(Spacing.s12)
            .frame(maxWidth: .infinity, minHeight: RemoteMetrics.bigKeyHeight)
        }
        .buttonStyle(RemoteKeyStyle(isOff: state == .off))
        .disabled(state == .off)
    }

    @ViewBuilder private var metaLine: some View {
        if let meta {
            Text(meta)
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(Color.rkMeta)
                // Off, the reason wraps rather than clips (the web's
                // whitespace-normal).
                .lineLimit(state == .off ? nil : lines)
        } else {
            Text(verbatim: "\u{00a0}")
                .kitFont(.meta)
                .accessibilityHidden(true)
        }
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
