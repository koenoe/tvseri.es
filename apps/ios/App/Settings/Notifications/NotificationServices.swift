import Core
import SwiftUI

/// Stopped syncs: the member's services flowing into tvseri.es
/// (`SetupHistorySync`, small and still: a settings row doesn't move).
/// Stopped: the ones that did, under a pass's red "!", nothing flowing.
/// None connected: ones that can be, set back.
struct NotificationServices: View {
    static let tile: CGFloat = 32
    private static let overlap: CGFloat = 12
    /// The dots brighten towards tvseri.es
    private static let steps = [0.45, 0.7, 1]

    /// The row's own first
    let services: [NotificationsPage.Row.Service]
    let state: NotificationsPage.Row.ServicesState

    static func width(of count: Int) -> CGFloat {
        tile + CGFloat(count - 1) * (tile - overlap)
    }

    var body: some View {
        HStack(spacing: 0) {
            logos
                .overlay(alignment: .topTrailing) {
                    if state == .stopped { StatusDot(kind: .need).offset(x: 3.5, y: -3.5) }
                }
                .compositingGroup()
                .opacity(state == .none ? NotificationPicture.standIn : 1)
            Spacer(minLength: 0)
            wire
            Spacer(minLength: 0)
            tvseries
        }
    }

    /// Back to front, the row's own in front and nearest the dots
    private var logos: some View {
        HStack(spacing: -Self.overlap) {
            ForEach(services.reversed(), id: \.name) { service in
                ServiceLogo(logo: service.image, name: service.name, size: Self.tile, cornerRadius: 8)
                    .overlay {
                        RoundedRectangle(cornerRadius: 8)
                            .strokeBorder(.white.opacity(0.16), lineWidth: 1)
                    }
                    .shadow(color: .black.opacity(0.55), radius: 6, y: 4)
            }
        }
    }

    private var wire: some View {
        HStack(spacing: 3) {
            ForEach(Self.steps, id: \.self) { step in
                Circle()
                    .fill(state == .running ? Color.cyan.opacity(step) : Color.white.opacity(0.24))
                    .frame(width: 3.5, height: 3.5)
            }
        }
    }

    private var tvseries: some View {
        let flows = state == .running
        let shape = RoundedRectangle(cornerRadius: 8)
        return shape
            .fill(.white.opacity(0.09))
            .overlay {
                GlyphIcon(glyph: .tv18, size: 17)
                    .foregroundStyle(.white.opacity(flows ? 1 : 0.6))
            }
            .overlay {
                shape.strokeBorder(flows ? Color.cyan.opacity(0.4) : Color.white.opacity(0.14), lineWidth: 1)
            }
            .frame(width: Self.tile, height: Self.tile)
    }
}
