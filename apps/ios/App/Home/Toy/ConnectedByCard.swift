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

    @Environment(\.pose) private var pose
    @State private var current = 0

    var body: some View {
        if !connected.paths.isEmpty {
            let path = connected.paths[current % connected.paths.count]
            ToyPanel {
                VStack(alignment: pose == .wide ? .leading : .center, spacing: Spacing.s24) {
                    if pose == .wide {
                        HStack(alignment: .bottom, spacing: Spacing.s16) {
                            heading(path, font: .title2, lines: 1)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            another
                        }
                    } else {
                        VStack(spacing: Spacing.s16) {
                            heading(path, font: .title3, lines: 2)
                            another
                        }
                    }
                    ConnectedChain(path: path)
                        .id(current)
                        .transition(.opacity)
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
        }
    }

    /// The label, then the path's title (its two lines' box on a phone, so
    /// the head is as tall whatever the day's series are called).
    private func heading(_ path: Home.Toy.ConnectedBy.Path, font: KitFont, lines: Int) -> some View {
        VStack(alignment: pose == .wide ? .leading : .center, spacing: 0) {
            ToyLabel(icon: .link16, title: label)
            Text(verbatim: path.title)
                .kitFont(font)
                .foregroundStyle(.white)
                .multilineTextAlignment(pose == .wide ? .leading : .center)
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
