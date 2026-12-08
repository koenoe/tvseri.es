import Core
import SwiftUI

/// Connected by (Home · every other section, "10 · Toy · Connected by"; the
/// web's `ConnectedBy`, `PathSwitcher`): how two series link through the
/// people in both. Open wide the board: the label over the path's title,
/// Another path beside them, 24 above the chain, which fits the card. Closed
/// and held tall the web's phone card: the head centred (title in its two
/// lines' box, the switch under it), the chain scrolling sideways. Another
/// path steps round the day's paths; one path has none.
struct ConnectedByCard: View {
    let connected: Home.Toy.ConnectedBy
    let label: String

    @Environment(\.kitWide) private var wide
    @State private var current = 0

    var body: some View {
        if !connected.paths.isEmpty {
            let path = connected.paths[current % connected.paths.count]
            let headLayout = wide
                ? AnyLayout(HStackLayout(alignment: .bottom, spacing: Spacing.s16))
                : AnyLayout(VStackLayout(spacing: Spacing.s16))
            ToyPanel {
                VStack(alignment: wide ? .leading : .center, spacing: Spacing.s24) {
                    headLayout {
                        heading(path, font: wide ? .title2 : .title3, lines: wide ? 1 : 2)
                            .frame(maxWidth: wide ? .infinity : nil, alignment: wide ? .leading : .center)
                        another
                    }
                    ConnectedChain(path: path)
                        .id(current)
                        .transition(.opacity)
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
            .sensoryFeedback(.selection, trigger: current)
        }
    }

    /// The label, then the path's title (its two lines' box on a phone, so
    /// the head is as tall whatever the day's series are called).
    private func heading(_ path: Home.Toy.ConnectedBy.Path, font: KitFont, lines: Int) -> some View {
        VStack(alignment: wide ? .leading : .center, spacing: 0) {
            ToyLabel(icon: .link16, title: label)
            Text(verbatim: path.title)
                .kitFont(font)
                .foregroundStyle(.white)
                .multilineTextAlignment(wide ? .leading : .center)
                .lineLimit(lines, reservesSpace: true)
                .id(current)
                .transition(.opacity)
        }
    }

    @ViewBuilder private var another: some View {
        if connected.paths.count > 1 {
            ToyCapsule(title: connected.another ?? ToyWords.anotherPath, icon: .shuffle16) {
                withAnimation(.easeOut(duration: 0.3)) {
                    current = (current + 1) % connected.paths.count
                }
            }
        }
    }
}
