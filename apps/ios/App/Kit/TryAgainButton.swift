import SwiftUI

/// The one Try again (ACTION-AUDIT KT5): the refresh glyph and "Try again",
/// as `RetryLine` draws it, wherever something failed to load (a page, a
/// section, a grid's next page, the hero's progress, Search). Two looks:
/// - `.capsule(size)`: the bordered capsule, its size the place's.
/// - `.word`: the glyph and the word, 44 tall at the least, in the caller's
///   font and colour (Search's white surface); `.wordFilling` takes its
///   place's whole height to the finger (a one-line failed card).
///
/// Busy while a retry runs (the web's `TryAgain`): a spinner in the icon
/// slot, "Loading…", dimmed and deaf to taps, as wide as its wider label so
/// nothing moves. An async retry is busy until it returns; a place that
/// runs the retry itself says so with `pending`.
struct TryAgainButton: View {
    enum Look: Equatable {
        case capsule(CapsuleSize)
        case word
        case wordFilling
    }

    var look: Look = .capsule(.compact)
    private let retry: Retry
    @State private var running = false

    private enum Retry {
        case now(() -> Void)
        case running(() async -> Void)
        case pending(Bool, () -> Void)
    }

    init(_ look: Look = .capsule(.compact), retry: @escaping () -> Void) {
        self.look = look
        self.retry = .now(retry)
    }

    /// Busy until `retry` returns.
    init(_ look: Look = .capsule(.compact), retry: @escaping () async -> Void) {
        self.look = look
        self.retry = .running(retry)
    }

    /// Busy while the place's own `pending` says so.
    init(_ look: Look = .capsule(.compact), pending: Bool, retry: @escaping () -> Void) {
        self.look = look
        self.retry = .pending(pending, retry)
    }

    private var busy: Bool {
        if case let .pending(pending, _) = retry { return pending }
        return running
    }

    var body: some View {
        switch look {
        case let .capsule(size):
            Button(action: press) {
                label(iconSize: size.iconSize, gap: size.iconGap) {
                    CapsuleLabel(title: .tryAgain, glyph: .refresh18, size: size)
                }
            }
            .buttonStyle(.borderedCapsule(size))
            .modifier(BusyPress(busy: busy))
        case .word, .wordFilling:
            Button(action: press) {
                label(iconSize: 12, gap: Spacing.s4) {
                    HStack(spacing: Spacing.s4) {
                        GlyphIcon(glyph: .refresh18, size: 12)
                        Text(.tryAgain)
                    }
                }
                // 44 at the least; filling, the place's height to the finger.
                .frame(maxHeight: look == .wordFilling ? .infinity : nil)
                .frame(minHeight: 44)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .modifier(BusyPress(busy: busy))
        }
    }

    /// Both labels laid out, one shown, so the width holds while busy.
    private func label(iconSize: CGFloat, gap: CGFloat, @ViewBuilder idle: () -> some View) -> some View {
        ZStack {
            idle()
                .opacity(busy ? 0 : 1)
                .accessibilityHidden(busy)
            HStack(spacing: gap) {
                // The words say it (the web's button reads "Loading…"), not
                // the spinner's own "In progress" before them.
                ProgressView()
                    .controlSize(.mini)
                    .tint(look == .word || look == .wordFilling ? nil : Color.white)
                    .frame(width: iconSize, height: iconSize)
                    .accessibilityHidden(true)
                Text(.loading)
            }
            .lineLimit(1)
            .opacity(busy ? 1 : 0)
            .accessibilityHidden(!busy)
        }
    }

    private func press() {
        switch retry {
        case let .now(retry), let .pending(_, retry):
            retry()
        case let .running(retry):
            guard !running else { return }
            running = true
            Task {
                await retry()
                running = false
            }
        }
    }
}

/// A retry in flight, the same in every look (the web's `PENDING`): dimmed
/// and deaf to taps.
private struct BusyPress: ViewModifier {
    let busy: Bool

    func body(content: Content) -> some View {
        content
            .opacity(busy ? 0.5 : 1)
            .allowsHitTesting(!busy)
            .accessibilityAddTraits(busy ? .updatesFrequently : [])
    }
}
