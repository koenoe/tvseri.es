import SwiftUI

/// The web's failed profile block (`FailedBlock` card look, `BlockError.tsx`):
/// a part of the page whose answer this build couldn't read, in that part's
/// place. The warning, "{title} didn’t load.", "The rest of the page is fine."
/// and Try again, centred on the dark card with its 1 pt white/8 rim.
/// `minHeight` holds the space the part takes when it loads.
struct ProfileFailedBlock: View {
    let title: String
    var minHeight: CGFloat = 0
    let retry: () -> Void

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        VStack(spacing: Spacing.s8) {
            GlyphIcon(systemName: "exclamationmark.triangle", size: 20)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)
            Text("\(title) didn’t load.")
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
            Text("The rest of the page is fine.")
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
            Button(action: retry) {
                Text(.tryAgain)
            }
            .buttonStyle(.borderedCapsule(.xs, leadingIcon: false))
            .padding(.top, Spacing.s4)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, minHeight: minHeight)
        .padding(Spacing.s16)
        .background(Color(red: 0x23 / 255, green: 0x2a / 255, blue: 0x2b / 255), in: shape)
        .overlay { shape.strokeBorder(.white.opacity(0.08), lineWidth: 1) }
    }
}
