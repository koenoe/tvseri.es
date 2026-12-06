import Core
import SwiftUI

/// One node of a chain (the board's: a series 96 wide, its 84 pt poster and
/// title 8 under it; a person 128 wide, the 84 pt face in the poster's
/// height, name and roles 4 apart). On a phone each takes the web's 112 and
/// its name's (and roles') two lines, so every chain is as tall. A series
/// opens its page; a person has no page in the app yet.
struct ConnectedNode: View {
    let node: Home.Toy.ConnectedBy.Node

    @Environment(\.pose) private var pose

    /// A poster's height at 84 wide: faces sit in the middle of it.
    static let imageBox: CGFloat = 126

    var body: some View {
        switch node.kind {
        case .show: show
        case .person, .unknown: person
        }
    }

    private var show: some View {
        let route = SeriesRoute(id: node.id, source: "connected-by")
        return NavigationLink(value: route) {
            VStack(spacing: Spacing.s8) {
                Picture(node.image, .poster, radius: 10, title: node.name)
                    .frame(width: 84, height: Self.imageBox)
                name
            }
            .frame(width: pose == .wide ? 96 : 112)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(in: .rect(cornerRadius: 10))
        .accessibilityLabel(node.label)
    }

    private var person: some View {
        VStack(spacing: Spacing.s4) {
            Picture(node.image, .face)
                .frame(width: 84, height: 84)
                .frame(height: Self.imageBox)
            name
            Text(verbatim: node.roles)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
                .multilineTextAlignment(.center)
                .lineLimit(pose == .wide ? 1 : 2, reservesSpace: true)
        }
        .frame(width: pose == .wide ? 128 : 112)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(node.label)
    }

    private var name: some View {
        Text(verbatim: node.name)
            .kitFont(.tileTitle)
            .foregroundStyle(.white)
            .multilineTextAlignment(.center)
            .lineLimit(pose == .wide ? 1 : 2, reservesSpace: pose != .wide)
    }
}
