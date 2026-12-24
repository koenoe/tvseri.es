import Core
import SwiftUI

/// The hero's glass circles beside the ★: watched (eye), favourite (heart)
/// and watchlist (bookmark), matching web `ActionButtons.tsx` + `CircleButton.tsx`:
/// uniform 48 pt glass circles across Duo poses (matching the 48 pt iOS 27
/// top-left Back circle); 8 apart with 22 pt glyphs closed, 12 apart with 24 pt
/// glyphs open tall & wide. Signed out each opens sign-in; signed in each
/// reflects live state (`me`) with pure white ring + filled glyph when pressed,
/// and triggers immediate optimistic actions with Undo toasts. Until the
/// viewer's state is known they're three flat 48 pt ghosts (the web's
/// `ghostCircle`), never stateless buttons.
struct HeroCircles: View {
    /// `Series.hasAired`, as the hero reads it.
    var hasAired: Bool = true
    var me: SeriesMe? = nil
    var loading: Bool = false
    var locked: Bool = false
    /// A whole-series press is writing: the eye takes no second press until it lands.
    var wholeSeriesBusy: Bool = false
    var presses: SeriesPresses? = nil
    var onEditHistory: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose

    var body: some View {
        let gap = pose == .closed ? Spacing.s8 : Spacing.s12
        let glyphSize: CGFloat = pose == .closed ? 22 : 24
        let signedIn = model.phase == .signedIn
        let allWatched = signedIn && (me?.allWatched == true)
        let favourite = signedIn && (me?.lists.favourite == true)
        let watchlist = signedIn && (me?.lists.watchlist == true)

        if loading {
            HStack(spacing: gap) {
                ForEach(0..<3, id: \.self) { _ in
                    Ghost(shape: Circle()).frame(width: 48, height: 48)
                }
            }
            .ghostPulse()
            .accessibilityHidden(true)
        } else {
            GlassEffectContainer(spacing: gap) {
                HStack(spacing: gap) {
                    HeroCircle(
                        label: eyeLabel(allWatched: allWatched),
                        icon: GlyphIcon(systemName: allWatched ? "eye.fill" : "eye", fitting: Glyph.eye24.drawn(at: glyphSize)),
                        pressed: allWatched,
                        feedback: .success
                    ) {
                        presses?.toggleWholeSeries()
                    }
                    .disabled(locked || !hasAired || wholeSeriesBusy)
                    .modifier(WholeSeriesEyeContextMenu(
                        enabled: signedIn && hasAired && !locked,
                        onMarkUndated: { presses?.markWholeSeriesUndated() },
                        onEditHistory: { onEditHistory?() }
                    ))

                    HeroCircle(
                        label: listLabel(String(localized: .favourite)),
                        icon: icon(favourite ? .heartFilled24 : .heart24, size: glyphSize),
                        pressed: favourite,
                        feedback: .selection
                    ) {
                        presses?.toggleFavourite()
                    }
                    .disabled(locked)

                    HeroCircle(
                        label: listLabel(String(localized: .watchlist)),
                        icon: icon(watchlist ? .bookmarkFilled24 : .bookmark24, size: glyphSize),
                        pressed: watchlist,
                        feedback: .selection
                    ) {
                        presses?.toggleWatchlist()
                    }
                    .disabled(locked)
                }
            }
            .disabled(model.isSigningIn)
        }
    }

    /// The web's `ActionButtons`: an eye that can't be pressed is named by
    /// why (the progress didn't load, nothing aired yet).
    private func eyeLabel(allWatched: Bool) -> String {
        if locked { return Self.unavailableReason }
        if !hasAired { return "Not aired yet" }
        return allWatched ? "Unmark whole series" : String(localized: .markWholeSeries)
    }

    /// "Favourite: your progress didn’t load" while it can't be pressed.
    private func listLabel(_ name: String) -> String {
        locked ? "\(name): \(Self.unavailableReason.lowercased())" : name
    }

    /// The web's `UNAVAILABLE_REASON`.
    private static let unavailableReason = "Your progress didn’t load"

    private func icon(_ glyph: Glyph, size: CGFloat) -> GlyphIcon {
        GlyphIcon(glyph: glyph, fitting: glyph.drawn(at: size))
    }
}

/// One of the three: ringed while it's on. Signed out it asks to sign in,
/// without a tap to feel.
private struct HeroCircle: View {
    let label: String
    let icon: GlyphIcon
    let pressed: Bool
    let feedback: SensoryFeedback
    let action: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.signInActions) private var signInActions
    @State private var tapTick = 0

    var body: some View {
        Button {
            if model.phase == .signedIn {
                tapTick += 1
                action()
            } else {
                signInActions.ask()
            }
        } label: {
            icon.foregroundStyle(pressed ? .white : .white.opacity(0.75))
        }
        .buttonStyle(.glassCircle(48, roomy: true))
        .pressedRing(pressed, diameter: 48)
        .accessibilityLabel(label)
        .accessibilityAddTraits(pressed ? [.isToggle, .isSelected] : .isToggle)
        .sensoryFeedback(feedback, trigger: tapTick)
    }
}

extension View {
    /// The 2 pt white ring of a glass circle that is on (the hero's three,
    /// the record row's eye, a watched row's).
    func pressedRing(_ pressed: Bool, diameter: CGFloat) -> some View {
        overlay {
            if pressed {
                Circle()
                    .strokeBorder(.white, lineWidth: 2)
                    .frame(width: diameter, height: diameter)
                    .allowsHitTesting(false)
            }
        }
    }
}

private struct WholeSeriesEyeContextMenu: ViewModifier {
    let enabled: Bool
    let onMarkUndated: () -> Void
    let onEditHistory: () -> Void

    func body(content: Content) -> some View {
        if enabled {
            content.contextMenu {
                // One line at the default size: the when is the second.
                Button(action: onMarkUndated) {
                    Label("Mark whole series", systemImage: "eye.circle")
                    Text(verbatim: "I don’t remember when")
                }
                Button("Edit watch history", systemImage: "clock.arrow.circlepath", action: onEditHistory)
            }
        } else {
            content
        }
    }
}
