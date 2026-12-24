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
///
/// Try again is the shared `TryAgainButton`: given an async retry it's busy
/// while it runs, in every look.
struct RetryLine: View {
    enum Look { case block, row, line }

    /// "{part} didn’t load." (`didNotLoad`).
    let message: LocalizedStringResource
    /// The second line (`REST_IS_FINE`); nil for a one-line card.
    var detail: LocalizedStringResource? = "The rest of the page is fine."
    var minHeight: CGFloat = 0
    var look: Look = .block
    /// The card's Try again in a look (`TryAgainButton`, the one there is).
    private let tryAgain: (TryAgainButton.Look) -> TryAgainButton

    init(
        message: LocalizedStringResource,
        detail: LocalizedStringResource? = "The rest of the page is fine.",
        minHeight: CGFloat = 0,
        look: Look = .block,
        retry: @escaping () -> Void
    ) {
        self.message = message
        self.detail = detail
        self.minHeight = minHeight
        self.look = look
        self.tryAgain = { TryAgainButton($0, retry: retry) }
    }

    /// Busy until `retry` returns.
    init(
        message: LocalizedStringResource,
        detail: LocalizedStringResource? = "The rest of the page is fine.",
        minHeight: CGFloat = 0,
        look: Look = .block,
        retry: @escaping () async -> Void
    ) {
        self.message = message
        self.detail = detail
        self.minHeight = minHeight
        self.look = look
        self.tryAgain = { TryAgainButton($0, retry: retry) }
    }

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
            tryAgain(.capsule(.xs))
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
            tryAgain(.capsule(.compact))
        }
        .padding(Spacing.s24)
        .modifier(FailedCardSurface(raised: true))
    }

    private var rowStack: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            rowText
            tryAgain(.capsule(.compact))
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
            IconLine(.warning20, size: 14, font: .caption, gap: Spacing.s8, iconStyle: AnyShapeStyle(.white.opacity(0.6))) {
                Text(message)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            tryAgain(.wordFilling)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
        }
        .padding(.horizontal, Spacing.s12)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .modifier(FailedCardSurface(radius: 10))
    }

    /// The room from which a row's card lies in a line (`@min-[560px]`).
    static let lineRoom: CGFloat = 560
    /// Lifts the current page's ground 4% toward white, matching the web's
    /// `bg-[color-mix(in_srgb,var(--color-page)_96%,white)]`.
    static func cardColor(for ground: Color) -> Color {
        ground.mix(with: .white, by: 0.04, in: .device)
    }
}

/// Dynamic page ground colour for failed cards (`RetryLine`). Stored as a
/// comparable value so `@Entry` never invalidates dependents on re-render, and
/// read inside the leaf `FailedCardFill` so 120 Hz Spotlight drags never re-run
/// parent bodies.
struct PageGroundSource: Equatable {
    private enum Storage {
        case fixed(Color)
        case live(id: ObjectIdentifier, signature: Int, read: @MainActor () -> Color)
    }

    private let storage: Storage

    static let `default` = PageGroundSource(Color(.ground))

    init(_ color: Color) {
        storage = .fixed(color)
    }

    init(owner: AnyObject, signature: Int, read: @escaping @MainActor () -> Color) {
        storage = .live(id: ObjectIdentifier(owner), signature: signature, read: read)
    }

    @MainActor func color() -> Color {
        switch storage {
        case let .fixed(color): color
        case let .live(_, _, read): read()
        }
    }

    static func == (lhs: Self, rhs: Self) -> Bool {
        switch (lhs.storage, rhs.storage) {
        case let (.fixed(a), .fixed(b)): a == b
        case let (.live(aID, aSig, _), .live(bID, bSig, _)): aID == bID && aSig == bSig
        default: false
        }
    }
}

extension EnvironmentValues {
    @Entry var pageGroundSource = PageGroundSource.default
}

/// The card every look draws on: the active page ground lifted 4% toward white
/// (`RetryLine.cardColor`), 16 corners (a line 10), the white/8 rim; a row's
/// card lies over its ghost with the web's `0 16px 32px -12px` black/50 drop.
private struct FailedCardSurface: ViewModifier {
    var raised = false
    var radius: CGFloat = 16

    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius)
        let card = content
            .background { FailedCardFill(shape: shape) }
            .overlay { shape.strokeBorder(.white.opacity(0.08), lineWidth: 1) }
        // A look is raised or it isn't, and a clear shadow is still drawn offscreen.
        if raised {
            card.shadow(color: .black.opacity(0.35), radius: 10, y: 12)
        } else {
            card
        }
    }
}

/// Leaf fill observing `pageGroundSource` without re-evaluating parent views.
private struct FailedCardFill: View {
    let shape: RoundedRectangle

    @Environment(\.pageGroundSource) private var pageGroundSource
    /// Among an opened pass's blocks, one of them
    @Environment(\.passBlock) private var passBlock

    var body: some View {
        shape.fill(passBlock?.fill ?? RetryLine.cardColor(for: pageGroundSource.color()))
    }
}
