import Core
import SwiftUI

/// The services part's 3×2 grid: the server's services by their own logos
/// (the member's own ticked, else the region's most popular); none when the
/// answer names none. Its ghost is six blank tiles in the same grid.
struct SetupServicesGrid: View {
    let services: [AppSetup.Preview.Service]

    @Environment(\.redactionReasons) private var redactionReasons

    private static let tile: CGFloat = 54
    private static let corner: CGFloat = 13
    private static let columns = Array(repeating: GridItem(.fixed(tile), spacing: 10), count: 3)

    /// The grid's first row draws full; the second steps back, unless it
    /// holds the member's own.
    private static let subtleFrom = 3

    var body: some View {
        LazyVGrid(columns: Self.columns, spacing: 10) {
            if redactionReasons.isGhost {
                ForEach(0..<6, id: \.self) { _ in
                    RoundedRectangle(cornerRadius: Self.corner)
                        .fill(.white.opacity(0.08))
                        .frame(width: Self.tile, height: Self.tile)
                }
            } else {
                ForEach(Array(services.enumerated()), id: \.element.id) { index, service in
                    ZStack(alignment: .topTrailing) {
                        SetupServiceTile(service: service, size: Self.tile, cornerRadius: Self.corner, rimOpacity: 0.14)
                            .shadow(color: .black.opacity(0.55), radius: 10, y: 6)

                        if service.picked {
                            SetupCheckBadge(diameter: 18, glyphSize: 10, fill: .white, glyph: Color(.ink))
                                .offset(x: 4, y: -4)
                        }
                    }
                    .opacity(!service.picked && index >= Self.subtleFrom ? 0.58 : 1)
                    .recordsSnapshotFrame(SetupPreviewStage.frameName(service))
                }
            }
        }
    }
}
