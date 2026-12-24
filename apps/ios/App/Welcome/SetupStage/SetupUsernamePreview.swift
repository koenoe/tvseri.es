import Core
import SwiftUI

/// The username part: the member's address in a capsule, their handle (or
/// the server's stand-in) ticked, and the server's line under it. Its ghost
/// is a blank capsule over a blank line.
struct SetupUsernamePreview: View {
    let handle: String?
    let preview: AppSetup.Preview

    @Environment(\.redactionReasons) private var redactionReasons

    var body: some View {
        if redactionReasons.isGhost {
            VStack(spacing: Spacing.s12) {
                Capsule()
                    .fill(.white.opacity(0.1))
                    .frame(width: 196, height: 42)
                RoundedRectangle(cornerRadius: 4)
                    .fill(.white.opacity(0.06))
                    .frame(width: 140, height: 12)
            }
        } else {
            VStack(spacing: Spacing.s12) {
                address
                Text(verbatim: preview.available)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.56))
            }
        }
    }

    private var address: some View {
        let shown = (handle?.isEmpty == false ? handle : nil) ?? preview.you
        return HStack(spacing: 0) {
            Text(verbatim: preview.address)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white.opacity(0.5))
            Text(verbatim: shown)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
            SetupCheckBadge(diameter: 20, glyphSize: 10, fill: Color.cyan.opacity(0.18), glyph: Color.cyan)
                .padding(.leading, 8)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(.white.opacity(0.08), in: .capsule)
        .overlay {
            Capsule()
                .strokeBorder(Color.cyan.opacity(0.35), lineWidth: 1)
        }
    }
}
