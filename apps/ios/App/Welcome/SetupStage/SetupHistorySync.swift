import Core
import SwiftUI

/// The history part: the server's services that bring history in (the ones
/// that sync, then Plex), stacked by their own logos and flowing into
/// tvseri.es; the wire and tvseri.es alone when the answer names none. Its
/// ghost is the same row in blank tiles.
struct SetupHistorySync: View {
    let services: [AppSetup.Preview.Service]
    let isGhost: Bool

    /// The stack's stagger, front to back.
    private static let stackOffsets: [CGFloat] = [0, 4, -4]

    var body: some View {
        if isGhost {
            ghost
        } else {
            let sources = Array(services.prefix(Self.stackOffsets.count).enumerated())
            HStack(spacing: Spacing.s16) {
                if !sources.isEmpty {
                    HStack(spacing: -12) {
                        ForEach(sources, id: \.element.id) { index, service in
                            SetupServiceTile(service: service, size: 48, cornerRadius: 12, rimOpacity: 0.16)
                                .offset(y: Self.stackOffsets[index])
                                .zIndex(Double(sources.count - index))
                                .shadow(color: .black.opacity(0.6), radius: 10, y: 6)
                                .recordsSnapshotFrame(SetupPreviewStage.frameName(service))
                        }
                    }
                }

                SetupSyncWire()

                ZStack(alignment: .topTrailing) {
                    RoundedRectangle(cornerRadius: 16)
                        .fill(.white.opacity(0.09))
                        .frame(width: 58, height: 58)
                        .overlay {
                            Image(systemName: "tv")
                                .font(.system(size: 24, weight: .semibold))
                                .foregroundStyle(.white)
                        }
                        .overlay {
                            RoundedRectangle(cornerRadius: 16)
                                .strokeBorder(Color.cyan.opacity(0.4), lineWidth: 1)
                        }
                        .shadow(color: .black.opacity(0.65), radius: 12, y: 8)

                    SetupCheckBadge(diameter: 19, glyphSize: 10, fill: Color.cyan, glyph: Color(.ink))
                        .offset(x: 4, y: -4)
                }
            }
        }
    }

    private var ghost: some View {
        HStack(spacing: Spacing.s16) {
            HStack(spacing: -12) {
                RoundedRectangle(cornerRadius: 12)
                    .fill(.white.opacity(0.09))
                    .frame(width: 48, height: 48)
                RoundedRectangle(cornerRadius: 12)
                    .fill(.white.opacity(0.07))
                    .frame(width: 48, height: 48)
                    .offset(y: 4)
                RoundedRectangle(cornerRadius: 12)
                    .fill(.white.opacity(0.06))
                    .frame(width: 48, height: 48)
                    .offset(y: -4)
            }
            HStack(spacing: 5) {
                Circle().fill(.white.opacity(0.08)).frame(width: 5, height: 5)
                Circle().fill(.white.opacity(0.08)).frame(width: 5, height: 5)
                Circle().fill(.white.opacity(0.08)).frame(width: 5, height: 5)
                GlyphIcon(glyph: .arrowRight16, size: 13)
                    .foregroundStyle(.white.opacity(0.12))
            }
            RoundedRectangle(cornerRadius: 16)
                .fill(.white.opacity(0.1))
                .frame(width: 58, height: 58)
        }
    }
}
