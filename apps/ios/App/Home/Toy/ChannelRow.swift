import Core
import Artwork
import SwiftUI

/// One channel on the remote (the board's 52 pt capsule row, the web's
/// `ChannelButton`): the number (bodySm tabular, white/60), the network's
/// 28 pt square mark (r6; an empty slot without one, so rows line up), then
/// the network in tile-title and the series in caption white/60, 12 apart,
/// 12 in. The channel on is filled white/12.
struct ChannelRow: View {
    let channel: Home.Toy.WhatsOn.Channel
    let on: Bool
    let tune: () -> Void

    var body: some View {
        Button(action: tune) {
            HStack(spacing: Spacing.s12) {
                Text(verbatim: channel.number)
                    .kitFont(.bodySm)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(on ? 1 : 0.6))
                LogoMark(url: channel.network.icon) { Color.clear }
                    .frame(width: 28, height: 28)
                    .clipShape(.rect(cornerRadius: 6))
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: channel.network.name)
                        .kitFont(.tileTitle)
                        .foregroundStyle(.white)
                    Text(verbatim: channel.show.title)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                }
                .lineLimit(1)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, Spacing.s12)
            .frame(height: 52)
            .background(.white.opacity(on ? 0.12 : 0), in: .capsule)
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(channel.label)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
