import SwiftUI

/// The one failed state, in the look of its place, as the web's `FailedCard`
/// takes one (`failedLooks.ts`), copy from `unavailableCopy.ts`: "{part}
/// didn’t load.", "The rest of the page is fine." and Try again with its
/// refresh glyph on the #232a2b card with its white/8 rim, never a bare line
/// (owner, 9 Dec).
/// - `.block` (a profile block, a settings page; `BlockError.tsx`
///   `FailedBlock`): the warning, centred, Try again 32 pt with a caption
///   label (`PROFILE_TRY_AGAIN`). `minHeight` holds the space the part takes
///   when it loads, as the web's card lies over the part's own placeholder.
/// - `.row` (a row or a section over its ghost, a sheet; `ROW_FAILED`): left
///   aligned, the title in title-3 and the line in body-sm white/80, Try
///   again 36 pt with a 16 pt glyph (`ROW_TRY_AGAIN`). Where the card has
///   560 pt or more it lies in a line (the series mark, the text, Try again;
///   24 padding) and hugs it; narrower, it stacks across the room without
///   the mark. The place keeps the ghost under it and the room around it.
/// - `.line` (a block of one or two lines: the menu's identity; the web's
///   `FailedBlock` `line`): the warning, the title cut short, Try again as
///   a word, on a 10-corner card that fills the placeholder it lies over.
struct RetryLine: View {
    enum Look { case block, row, line }

    /// "{part} didn’t load." (`didNotLoad`).
    let message: LocalizedStringResource
    /// The second line (`REST_IS_FINE`); nil for a one-line card.
    var detail: LocalizedStringResource? = "The rest of the page is fine."
    var minHeight: CGFloat = 0
    var look: Look = .block
    let retry: () -> Void

    var body: some View {
        Group {
            switch look {
            case .block: block
            case .row: row
            case .line: line
            }
        }
        .accessibilityElement(children: .contain)
    }

    private var block: some View {
        VStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .warning20, size: 20)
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
            tryAgain(.xs)
                .padding(.top, Spacing.s4)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, minHeight: minHeight)
        .padding(Spacing.s16)
        .modifier(FailedCardSurface())
    }

    /// The web's container rule (`@min-[560px]`): the line where the room is
    /// 560 or more and its content fits, the stack otherwise.
    private var row: some View {
        ViewThatFits(in: .horizontal) {
            rowLine
                .frame(minWidth: Self.lineRoom, maxWidth: .infinity, alignment: .leading)
            rowStack
        }
        .frame(minHeight: minHeight)
    }

    private var rowLine: some View {
        HStack(spacing: Spacing.s24) {
            GlyphIcon(glyph: .show24, size: 24)
                .foregroundStyle(.white.opacity(0.8))
                .frame(width: 48, height: 48)
                .background(.white.opacity(0.06), in: .circle)
                .accessibilityHidden(true)
            rowText
                .fixedSize()
            tryAgain(.compact)
        }
        .padding(Spacing.s24)
        .modifier(FailedCardSurface(raised: true))
    }

    private var rowStack: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            rowText
            tryAgain(.compact)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.s16)
        .modifier(FailedCardSurface(raised: true))
    }

    private var rowText: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(message)
                .kitFont(.title3)
                .foregroundStyle(.white)
            if let detail {
                Text(detail)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
            }
        }
        .multilineTextAlignment(.leading)
    }

    private var line: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .warning20, size: 14)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)
            Text(message)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: retry) {
                HStack(spacing: Spacing.s4) {
                    GlyphIcon(glyph: .refresh18, size: 12)
                    Text(.tryAgain)
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
                // The card's height to the finger (44 at the least).
                .frame(maxHeight: .infinity)
                .frame(minHeight: 44)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, Spacing.s12)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .modifier(FailedCardSurface(radius: 10))
    }

    private func tryAgain(_ size: CapsuleSize) -> some View {
        Button(action: retry) {
            CapsuleLabel(title: .tryAgain, glyph: .refresh18, size: size)
        }
        .buttonStyle(.borderedCapsule(size))
    }

    /// The room from which a row's card lies in a line (`@min-[560px]`).
    static let lineRoom: CGFloat = 560
    /// The web's `bg-[#232a2b]`.
    static let card = Color(red: 0x23 / 255, green: 0x2a / 255, blue: 0x2b / 255)
}

/// The card both looks draw on: #232a2b, 16 corners, the white/8 rim; a row's
/// card lies over its ghost with the web's `0 16px 32px -12px` black/50 drop.
private struct FailedCardSurface: ViewModifier {
    var raised = false
    var radius: CGFloat = 16

    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius)
        content
            .background(RetryLine.card, in: shape)
            .overlay { shape.strokeBorder(.white.opacity(0.08), lineWidth: 1) }
            .shadow(color: .black.opacity(raised ? 0.35 : 0), radius: 10, y: 12)
    }
}
