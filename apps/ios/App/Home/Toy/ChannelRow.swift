import Artwork
import Core
import SwiftUI

/// One channel on the remote (web `ChannelButton`, `whats-on/layout.ts`):
/// `30 pt` tabular number (`meta` `white` on / `white/60` off), `28 pt` square
/// network mark (`r6`; blank `28 × 28` slot if none so rows align), then
/// network name (`bodySm` 500, `white` on / `white/80` off) over series title
/// (`caption` `white/60`), `14 pt` horizontal gap, `16 pt` side padding,
/// `48 pt` minimum row height, and a gliding `white/12` `r10` highlight.
struct ChannelRow: View {
    let channel: Home.Toy.WhatsOn.Channel
    let on: Bool
    var stretch = false
    let pillNamespace: Namespace.ID
    let tune: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Button(action: tune) {
            HStack(spacing: 14) {
                Text(verbatim: channel.number)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(on ? 1 : 0.6))
                    .frame(width: 30, alignment: .leading)
                LogoMark(url: channel.network.icon) { Color.clear }
                    .frame(width: 28, height: 28)
                    .clipShape(.rect(cornerRadius: 6))
                VStack(alignment: .leading, spacing: 1) {
                    Text(verbatim: channel.network.name)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(.white.opacity(on ? 1 : 0.8))
                    Text(verbatim: channel.show.title)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                }
                .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, Spacing.s16)
            .padding(.vertical, Spacing.s6)
            .frame(maxWidth: .infinity, minHeight: 48, maxHeight: stretch ? .infinity : nil, alignment: .leading)
            .background {
                if on {
                    RoundedRectangle(cornerRadius: 10)
                        .fill(.white.opacity(0.12))
                        .matchedGeometryEffect(id: "whats-on-pill", in: pillNamespace)
                }
            }
            .contentShape(.rect(cornerRadius: 10))
        }
        .buttonStyle(ChannelPressStyle(on: on))
        .accessibilityLabel(channel.label)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

private struct ChannelPressStyle: ButtonStyle {
    let on: Bool

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background {
                if !on && configuration.isPressed {
                    RoundedRectangle(cornerRadius: 10)
                        .fill(.white.opacity(0.06))
                }
            }
    }
}
