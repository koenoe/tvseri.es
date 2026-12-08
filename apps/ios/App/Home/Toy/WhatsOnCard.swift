import Core
import SwiftUI

/// What's on (Home · every other section, "10 · Toy · What's on"; the web's
/// `WhatsOn`, `WhatsOnRemote`): a TV and its remote. Open wide the board:
/// the 440 × 300 screen, 40 beside it the remote (its label and up/down
/// circles, then the channels filling the screen's height). Closed and held
/// tall the web's phone card: the screen, 16 under it the remote. Up, down
/// or a channel tunes in; the screen's picture crossfades.
struct WhatsOnCard: View {
    let whatsOn: Home.Toy.WhatsOn
    let label: String

    @Environment(\.kitWide) private var wide
    @Environment(\.leadingPane) private var leadingPane
    @State private var current = 0

    var body: some View {
        if whatsOn.channels.indices.contains(current) {
            let layout = wide
                ? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.foldGap))
                : AnyLayout(VStackLayout(spacing: Spacing.s16))
            let wideLeading = leadingPane.map { max(280, $0 - Spacing.cardPadLarge) } ?? 400
            ToyPanel {
                layout {
                    WhatsOnScreen(channel: whatsOn.channels[current])
                        .frame(maxWidth: wide ? wideLeading : .infinity)
                        .frame(height: 300)
                    remote
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
            .sensoryFeedback(.selection, trigger: current)
        }
    }

    private var remote: some View {
        VStack(spacing: Spacing.s8) {
            HStack(spacing: Spacing.s8) {
                ToyLabel(icon: .tv16, title: label)
                Spacer(minLength: 0)
                if whatsOn.channels.count > 1 {
                    arrow(up: true, title: whatsOn.up ?? ToyWords.channelUp, step: -1)
                    arrow(up: false, title: whatsOn.down ?? ToyWords.channelDown, step: 1)
                }
            }
            .frame(minHeight: 44)
            VStack(spacing: Spacing.s8) {
                ForEach(Array(whatsOn.channels.enumerated()), id: \.offset) { index, channel in
                    ChannelRow(channel: channel, on: index == current) { tune(index) }
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(verbatim: whatsOn.list ?? ToyWords.channels))
        }
        .frame(maxWidth: .infinity)
    }

    /// A 32 pt bordered circle (the board's `k-borderedbtn k-circle k-c32`), its target 44.
    private func arrow(up: Bool, title: String, step: Int) -> some View {
        Button { tune(current + step) } label: {
            // Chevron up has no drawing in the web's set: the symbol itself.
            Group {
                if up {
                    GlyphIcon(systemName: "chevron.up", size: 16)
                } else {
                    GlyphIcon(glyph: .chevronDown16)
                }
            }
                .foregroundStyle(.white.opacity(0.8))
                .frame(width: Spacing.s32, height: Spacing.s32)
                .background(.white.opacity(0.08), in: .circle)
                .overlay(Circle().strokeBorder(.white.opacity(0.16), lineWidth: 1))
                .frame(width: 44, height: 44)
                .contentShape(.circle)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(title))
    }

    /// Round the dial, as the web's remote.
    private func tune(_ index: Int) {
        let count = whatsOn.channels.count
        withAnimation(.easeOut(duration: 0.22)) {
            current = (index % count + count) % count
        }
    }
}
