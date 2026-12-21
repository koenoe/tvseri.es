import Core
import SwiftUI

/// What's on (web `WhatsOn` / `WhatsOnRemote`, `whats-on/layout.ts`): a TV and
/// its remote set directly on the Home ground (no enclosing black card). Open
/// wide places the screen up to the fold and the remote beside it at 380 pt so
/// tops and bottoms align; closed and held tall stack the remote beneath the
/// screen (300 pt closed, 380 pt tall).
struct WhatsOnCard: View {
    let whatsOn: Home.Toy.WhatsOn
    let label: String

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var wide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Namespace private var channelPill
    @State private var current = 0

    var body: some View {
        if !whatsOn.channels.isEmpty {
            let active = min(max(0, current), whatsOn.channels.count - 1)
            let alignedWide = wide && !typeSize.isAccessibilitySize && whatsOn.channels.count <= 6
            let screenHeight: CGFloat = pose == .closed ? 300 : 380

            FoldPanesLayout(split: wide ? leadingPane : nil, stackSpacing: Spacing.s16) {
                WhatsOnScreen(channel: whatsOn.channels[active])
                    .overlay { ChannelZap(channel: active).clipShape(.rect(cornerRadius: 16)) }
                    .frame(maxWidth: .infinity)
                    .frame(height: typeSize.isAccessibilitySize ? nil : screenHeight)
                    .frame(minHeight: screenHeight)
                remote(active: active, stretch: alignedWide)
                    .frame(maxWidth: .infinity, maxHeight: alignedWide ? .infinity : nil, alignment: .top)
            }
            .frame(height: alignedWide ? 380 : nil)
            .padding(.horizontal, Spacing.page)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
            .sensoryFeedback(.selection, trigger: current)
        }
    }

    private func remote(active: Int, stretch: Bool) -> some View {
        VStack(spacing: Spacing.s16) {
            HStack(spacing: 10) {
                ToyLabel(systemName: "dot.radiowaves.left.and.right", title: label)
                Spacer(minLength: 0)
                if whatsOn.channels.count > 1 {
                    arrow(up: true, title: whatsOn.up ?? ToyWords.channelUp, step: -1)
                    arrow(up: false, title: whatsOn.down ?? ToyWords.channelDown, step: 1)
                }
            }
            .frame(minHeight: 36)

            VStack(spacing: Spacing.s6) {
                ForEach(Array(whatsOn.channels.enumerated()), id: \.offset) { index, channel in
                    ChannelRow(
                        channel: channel,
                        on: index == active,
                        stretch: stretch,
                        pillNamespace: channelPill
                    ) {
                        tune(index)
                    }
                }
            }
            .frame(maxHeight: stretch ? .infinity : nil)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(verbatim: whatsOn.list ?? ToyWords.channels))
        }
    }

    /// 32 pt outlined circle with a 44 pt hit target (matches web `ChannelArrows`
    /// with rotated `chevronDownGlyph` and `10 pt` gap).
    private func arrow(up: Bool, title: String, step: Int) -> some View {
        Button { tune(current + step) } label: {
            GlyphIcon(glyph: .chevronDown16)
                .rotationEffect(.degrees(up ? 180 : 0))
        }
        .buttonStyle(RemoteArrowCircleStyle())
        .accessibilityLabel(Text(title))
    }

    /// Round the dial, matching the web's remote.
    private func tune(_ index: Int) {
        let count = whatsOn.channels.count
        guard count > 0 else { return }
        let animation: Animation? = reduceMotion ? nil : .easeOut(duration: 0.22)
        withAnimation(animation) {
            current = (index % count + count) % count
        }
    }
}

private struct RemoteArrowCircleStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundStyle(.white.opacity(configuration.isPressed ? 1 : 0.8))
            .frame(width: Spacing.s32, height: Spacing.s32)
            .background(.white.opacity(configuration.isPressed ? 0.14 : 0.05), in: .circle)
            .overlay(Circle().strokeBorder(.white.opacity(configuration.isPressed ? 0.45 : 0.2), lineWidth: 1))
            .padding(6)
            .contentShape(.circle)
            .padding(-6)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
