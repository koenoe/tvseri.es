import SwiftUI

/// The one failed state: the web's failed block (`BlockError.tsx`
/// `FailedBlock` on `FailedCard`, copy from `unavailableCopy.ts`). The
/// warning, "{part} didn’t load.", "The rest of the page is fine." and Try
/// again with its refresh glyph (`PROFILE_TRY_AGAIN`: 32 pt, caption), centred
/// on the #232a2b card with its white/8 rim, never a bare line (owner, 9 Dec).
/// `minHeight` holds the space the part takes when it loads, as the web's card
/// lies over the part's own placeholder, so nothing moves when it comes back.
struct RetryLine: View {
    /// "{part} didn’t load." (`didNotLoad`).
    let message: LocalizedStringResource
    /// The second line (`REST_IS_FINE`); nil for a one-line card.
    var detail: LocalizedStringResource? = "The rest of the page is fine."
    var minHeight: CGFloat = 0
    let retry: () -> Void

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        VStack(spacing: Spacing.s8) {
            GlyphIcon(systemName: "exclamationmark.triangle", size: 20)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)
            Text(message)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
            if let detail {
                Text(detail)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
            }
            Button(action: retry) {
                CapsuleLabel(title: .tryAgain, glyph: .refresh18, size: .xs)
            }
            .buttonStyle(.borderedCapsule(.xs))
            .padding(.top, Spacing.s4)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, minHeight: minHeight)
        .padding(Spacing.s16)
        .background(Self.card, in: shape)
        .overlay { shape.strokeBorder(.white.opacity(0.08), lineWidth: 1) }
        .accessibilityElement(children: .contain)
    }

    /// The web's `bg-[#232a2b]`.
    static let card = Color(red: 0x23 / 255, green: 0x2a / 255, blue: 0x2b / 255)
}
